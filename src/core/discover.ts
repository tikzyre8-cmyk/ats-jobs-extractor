import type { AtsProvider, ResolvedTarget } from './types.js';
import { fetchText } from '../utils/http.js';

const SUPPORTED_PROVIDERS: ReadonlySet<AtsProvider> = new Set([
  'greenhouse',
  'lever',
  'ashby',
  'workable',
  'smartrecruiters',
  'recruitee',
]);

export class SourceResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SourceResolutionError';
  }
}

function buildCanonicalBoardUrl(provider: AtsProvider, slug: string): string {
  switch (provider) {
    case 'greenhouse':
      return `https://boards.greenhouse.io/${slug}`;
    case 'lever':
      return `https://jobs.lever.co/${slug}`;
    case 'ashby':
      return `https://jobs.ashbyhq.com/${slug}`;
    case 'workable':
      return `https://apply.workable.com/${slug}`;
    case 'smartrecruiters':
      return `https://jobs.smartrecruiters.com/${slug}`;
    case 'recruitee':
      return `https://${slug}.recruitee.com`;
  }
}

const RESERVED_SLUGS = new Set([
  'embed',
  'v1',
  'v0',
  'v3',
  'api',
  'jobs',
  'job-board',
  'posting-api',
  'accounts',
]);

function firstCleanSegment(pathname: string): string | null {
  const parts = pathname.split('/').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (!RESERVED_SLUGS.has(part.toLowerCase())) {
      return part;
    }
  }
  return null;
}

/**
 * Attempts synchronous parsing of direct ATS URLs or "provider:slug" shorthand.
 */
export function parseDirectAtsSource(rawInput: string): ResolvedTarget | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // 1. Shorthand "provider:slug" e.g. greenhouse:figma
  const shorthandMatch = trimmed.match(/^([a-z]+):([a-zA-Z0-9._-]+)$/);
  if (shorthandMatch) {
    const provider = shorthandMatch[1].toLowerCase() as AtsProvider;
    const slug = shorthandMatch[2];
    if (SUPPORTED_PROVIDERS.has(provider)) {
      return {
        rawInput,
        provider,
        slug,
        boardUrl: buildCanonicalBoardUrl(provider, slug),
      };
    }
    throw new SourceResolutionError(
      `Unsupported ATS provider "${shorthandMatch[1]}" in "${rawInput}". Supported: greenhouse, lever, ashby, workable, smartrecruiters, recruitee.`,
    );
  }

  // 2. Must be a valid http(s) URL
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new SourceResolutionError(
      `Invalid source "${rawInput}". Provide a full URL (e.g. https://boards.greenhouse.io/figma or https://company.com/careers) or "provider:slug" (e.g. greenhouse:figma).`,
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SourceResolutionError(
      `Unsupported URL protocol in "${rawInput}". Use http:// or https://.`,
    );
  }

  const host = parsed.hostname.toLowerCase();

  // Greenhouse direct or embed
  if (host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io') {
    const forParam = parsed.searchParams.get('for');
    const slug = forParam || firstCleanSegment(parsed.pathname);
    if (slug) {
      return { rawInput, provider: 'greenhouse', slug, boardUrl: buildCanonicalBoardUrl('greenhouse', slug) };
    }
  }
  if (host === 'boards-api.greenhouse.io') {
    const m = parsed.pathname.match(/\/boards\/([^/]+)/i);
    if (m?.[1]) {
      return { rawInput, provider: 'greenhouse', slug: m[1], boardUrl: buildCanonicalBoardUrl('greenhouse', m[1]) };
    }
  }

  // Lever
  if (host === 'jobs.lever.co' || host === 'jobs.eu.lever.co') {
    const slug = firstCleanSegment(parsed.pathname);
    if (slug) {
      return { rawInput, provider: 'lever', slug, boardUrl: buildCanonicalBoardUrl('lever', slug) };
    }
  }
  if (host === 'api.lever.co') {
    const m = parsed.pathname.match(/\/postings\/([^/]+)/i);
    if (m?.[1]) {
      return { rawInput, provider: 'lever', slug: m[1], boardUrl: buildCanonicalBoardUrl('lever', m[1]) };
    }
  }

  // Ashby
  if (host === 'jobs.ashbyhq.com') {
    const slug = firstCleanSegment(parsed.pathname);
    if (slug) {
      return { rawInput, provider: 'ashby', slug, boardUrl: buildCanonicalBoardUrl('ashby', slug) };
    }
  }
  if (host === 'api.ashbyhq.com') {
    const m = parsed.pathname.match(/\/job-board\/([^/]+)/i);
    if (m?.[1]) {
      return { rawInput, provider: 'ashby', slug: m[1], boardUrl: buildCanonicalBoardUrl('ashby', m[1]) };
    }
  }

  // Workable
  if (host === 'apply.workable.com') {
    const slug = firstCleanSegment(parsed.pathname);
    if (slug) {
      return { rawInput, provider: 'workable', slug, boardUrl: buildCanonicalBoardUrl('workable', slug) };
    }
  }

  // SmartRecruiters
  if (host === 'jobs.smartrecruiters.com') {
    const slug = firstCleanSegment(parsed.pathname);
    if (slug) {
      return { rawInput, provider: 'smartrecruiters', slug, boardUrl: buildCanonicalBoardUrl('smartrecruiters', slug) };
    }
  }

  // Recruitee
  if (host.endsWith('.recruitee.com')) {
    const slug = host.replace(/\.recruitee\.com$/, '');
    if (slug && slug !== 'www' && slug !== 'app') {
      return { rawInput, provider: 'recruitee', slug, boardUrl: buildCanonicalBoardUrl('recruitee', slug) };
    }
  }

  return null;
}

const ATS_HTML_PATTERNS: Array<{ provider: AtsProvider; regex: RegExp }> = [
  { provider: 'greenhouse', regex: /https?:\/\/(?:boards|job-boards)\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-zA-Z0-9_-]+)/i },
  { provider: 'greenhouse', regex: /https?:\/\/boards-api\.greenhouse\.io\/v1\/boards\/([a-zA-Z0-9_-]+)/i },
  { provider: 'lever', regex: /https?:\/\/jobs\.(?:eu\.)?lever\.co\/([a-zA-Z0-9._-]+)/i },
  { provider: 'ashby', regex: /https?:\/\/jobs\.ashbyhq\.com\/([a-zA-Z0-9._-]+)/i },
  { provider: 'workable', regex: /https?:\/\/apply\.workable\.com\/([a-zA-Z0-9._-]+)/i },
  { provider: 'smartrecruiters', regex: /https?:\/\/jobs\.smartrecruiters\.com\/([a-zA-Z0-9._-]+)/i },
  { provider: 'recruitee', regex: /https?:\/\/([a-zA-Z0-9-]+)\.recruitee\.com/i },
];

/**
 * Resolves a source string into a concrete ATS target, auto-discovering from HTML career pages if needed.
 */
export async function resolveAtsSource(
  rawInput: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ResolvedTarget> {
  const direct = parseDirectAtsSource(rawInput);
  if (direct) return direct;

  const { text, finalUrl } = await fetchText(rawInput, { timeoutMs: 12000, maxRetries: 2 }, fetchImpl);

  // Check if HTTP redirects already landed on an ATS host
  const redirected = parseDirectAtsSource(finalUrl);
  if (redirected) {
    return { ...redirected, rawInput, discoveredFrom: finalUrl };
  }

  for (const { provider, regex } of ATS_HTML_PATTERNS) {
    const match = text.match(regex);
    const slug = match?.[1]?.trim();
    if (slug && !RESERVED_SLUGS.has(slug.toLowerCase())) {
      return {
        rawInput,
        provider,
        slug,
        boardUrl: buildCanonicalBoardUrl(provider, slug),
        discoveredFrom: finalUrl,
      };
    }
  }

  throw new SourceResolutionError(
    `No supported ATS board found at "${rawInput}". Supported ATS providers: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee. Pass a direct ATS URL or "provider:slug" token.`,
  );
}
