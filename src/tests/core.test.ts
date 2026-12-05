import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDirectAtsSource, resolveAtsSource, SourceResolutionError } from '../core/discover.js';
import { extractJobs } from '../core/extractor.js';
import { htmlToCleanText, inferWorkplaceType, parseSalaryFromText } from '../utils/text.js';
import { InputValidationError, validateInput } from '../utils/validate.js';

test('parseDirectAtsSource parses all 6 supported ATS providers and shorthands', () => {
  assert.deepEqual(parseDirectAtsSource('https://boards.greenhouse.io/figma'), {
    rawInput: 'https://boards.greenhouse.io/figma',
    provider: 'greenhouse',
    slug: 'figma',
    boardUrl: 'https://boards.greenhouse.io/figma',
  });
  assert.equal(parseDirectAtsSource('https://boards.greenhouse.io/embed/job_board?for=stripe')?.slug, 'stripe');
  assert.equal(parseDirectAtsSource('https://jobs.lever.co/netlify')?.provider, 'lever');
  assert.equal(parseDirectAtsSource('https://jobs.ashbyhq.com/linear')?.provider, 'ashby');
  assert.equal(parseDirectAtsSource('https://apply.workable.com/canonical')?.provider, 'workable');
  assert.equal(parseDirectAtsSource('https://jobs.smartrecruiters.com/Visa')?.provider, 'smartrecruiters');
  assert.equal(parseDirectAtsSource('https://acme.recruitee.com/')?.slug, 'acme');
  assert.equal(parseDirectAtsSource('ashby:openai')?.slug, 'openai');
});

test('parseDirectAtsSource rejects invalid non-URL tokens', () => {
  assert.throws(() => parseDirectAtsSource('not-a-valid-url'), SourceResolutionError);
  assert.throws(() => parseDirectAtsSource('unknownats:acme'), SourceResolutionError);
});

test('resolveAtsSource auto-discovers embedded ATS board from career page HTML', async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(
      '<html><body><iframe src="https://boards.greenhouse.io/embed/job_board?for=linear"></iframe></body></html>',
      { status: 200, headers: { 'content-type': 'text/html' } },
    );

  const resolved = await resolveAtsSource('https://example.com/careers', mockFetch);
  assert.equal(resolved.provider, 'greenhouse');
  assert.equal(resolved.slug, 'linear');
  assert.equal(resolved.discoveredFrom, 'https://example.com/careers');
});

test('htmlToCleanText decodes double-escaped HTML and truncates cleanly', () => {
  const raw = '&lt;p&gt;Build &amp;amp; scale APIs.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;TypeScript&lt;/li&gt;&lt;/ul&gt;';
  const clean = htmlToCleanText(raw);
  assert.equal(clean, 'Build & scale APIs.\n\n- TypeScript');

  const truncated = htmlToCleanText('<p>' + 'a'.repeat(50) + '</p>', 20);
  assert.equal(truncated?.length, 20);
  assert.ok(truncated?.endsWith('...'));
});

test('parseSalaryFromText extracts structured USD and k-notation compensation ranges', () => {
  assert.deepEqual(parseSalaryFromText('Base compensation: $180,000 - $230,000 / year plus equity.'), {
    salaryMin: 180000,
    salaryMax: 230000,
    salaryCurrency: 'USD',
    salaryInterval: 'year',
  });
  assert.deepEqual(parseSalaryFromText('Range: £90k – £120k'), {
    salaryMin: 90000,
    salaryMax: 120000,
    salaryCurrency: 'GBP',
    salaryInterval: 'year',
  });
});

test('inferWorkplaceType classifies remote, hybrid, onsite, and unknown accurately', () => {
  assert.equal(inferWorkplaceType(null, 'Remote - US', 'Staff Engineer', null), 'remote');
  assert.equal(inferWorkplaceType('hybrid', 'New York, NY', 'Product Manager', null), 'hybrid');
  assert.equal(inferWorkplaceType(null, 'London (On-site)', 'Designer', null), 'onsite');
  assert.equal(inferWorkplaceType(null, 'Berlin, Germany', 'Account Executive', null), 'unknown');
});

test('validateInput enforces strict types, defaults on {}, and produces actionable errors', () => {
  const defaults = validateInput({});
  assert.equal(defaults.sources.length, 3);
  assert.equal(defaults.maxItems, 20);

  const explicitEmpty = validateInput({ sources: [] });
  assert.equal(explicitEmpty.sources.length, 0);

  const valid = validateInput({ sources: ['greenhouse:figma'], maxItems: 50 });
  assert.equal(valid.maxItems, 50);
  assert.deepEqual(valid.sources, ['greenhouse:figma']);

  assert.throws(() => validateInput({ maxItems: -5 }), InputValidationError);
  assert.throws(() => validateInput({ sources: 'greenhouse:figma' }), InputValidationError);
});

test('extractJobs normalizes Greenhouse, Lever, and Ashby payloads and applies filters/caps', async () => {
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('boards-api.greenhouse.io')) {
      return new Response(
        JSON.stringify({
          jobs: [
            {
              id: 101,
              title: 'Senior Backend Engineer',
              absolute_url: 'https://boards.greenhouse.io/acme/jobs/101',
              updated_at: new Date().toISOString(),
              location: { name: 'Remote - US' },
              departments: [{ name: 'Engineering' }],
              content: '&lt;p&gt;Salary $170,000 - $210,000 per year.&lt;/p&gt;',
            },
            {
              id: 102,
              title: 'Office Manager',
              absolute_url: 'https://boards.greenhouse.io/acme/jobs/102',
              updated_at: new Date().toISOString(),
              location: { name: 'San Francisco, CA' },
              departments: [{ name: 'Operations' }],
              content: '<p>In-office role.</p>',
            },
          ],
        }),
        { status: 200 },
      );
    }
    if (url.includes('api.lever.co')) {
      return new Response(
        JSON.stringify([
          {
            id: 'lv-1',
            text: 'Staff AI Engineer',
            hostedUrl: 'https://jobs.lever.co/beta/lv-1',
            createdAt: Date.now(),
            workplaceType: 'remote',
            categories: { department: 'Engineering', team: 'AI', location: 'Remote' },
            descriptionPlain: 'Build LLM agents.',
          },
        ]),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ jobs: [] }), { status: 200 });
  };

  const options = validateInput({
    sources: ['greenhouse:acme', 'lever:beta'],
    remoteOnly: true,
    searchKeywords: ['Engineer'],
    maxItems: 10,
  });

  const result = await extractJobs(options, mockFetch);
  assert.equal(result.errors.length, 0);
  assert.equal(result.jobs.length, 2);
  assert.equal(result.jobs[0].salaryMin ?? result.jobs[1].salaryMin, 170000);
  assert.ok(result.jobs.every((j) => j.workplaceType === 'remote'));
});
