import type {
  ExtractResult,
  NormalizedJob,
  ResolvedTarget,
  SourceError,
  ValidatedExtractOptions,
} from './types.js';
import { resolveAtsSource } from './discover.js';
import { PROVIDER_FETCHERS } from './providers.js';

function matchesFilters(job: NormalizedJob, options: ValidatedExtractOptions, cutoffMs: number | null): boolean {
  if (options.remoteOnly && job.workplaceType !== 'remote') {
    return false;
  }

  if (options.locationFilter) {
    const loc = (job.location ?? '').toLowerCase();
    const fallback = job.workplaceType === 'remote' ? 'remote' : '';
    if (!loc.includes(options.locationFilter) && !fallback.includes(options.locationFilter)) {
      return false;
    }
  }

  if (cutoffMs !== null) {
    const ts = job.postedAt ?? job.updatedAt;
    if (!ts) return false;
    const parsed = Date.parse(ts);
    if (Number.isNaN(parsed) || parsed < cutoffMs) {
      return false;
    }
  }

  if (options.searchKeywords.length > 0) {
    const haystack = [
      job.title,
      job.department ?? '',
      job.team ?? '',
      job.descriptionText ?? '',
    ]
      .join(' ')
      .toLowerCase();
    const matched = options.searchKeywords.some((kw) => haystack.includes(kw));
    if (!matched) return false;
  }

  return true;
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  });

  await Promise.all(runners);
  return results;
}

/**
 * Pure platform-agnostic ATS job extraction pipeline (reusable by Apify Actor & Cloudflare Worker).
 */
export async function extractJobs(
  options: ValidatedExtractOptions,
  fetchImpl: typeof fetch = fetch,
): Promise<ExtractResult> {
  if (options.sources.length === 0) {
    return {
      jobs: [],
      resolvedTargets: [],
      errors: [],
      totalMatchedBeforeCap: 0,
    };
  }

  const resolvedTargets: ResolvedTarget[] = [];
  const errors: SourceError[] = [];
  const seenTargets = new Set<string>();

  await runWithConcurrency(options.sources, options.concurrency, async (source) => {
    try {
      const target = await resolveAtsSource(source, fetchImpl);
      const key = `${target.provider}:${target.slug.toLowerCase()}`;
      if (!seenTargets.has(key)) {
        seenTargets.add(key);
        resolvedTargets.push(target);
      }
    } catch (error) {
      errors.push({
        source,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  const cutoffMs = options.postedAfterDays
    ? Date.now() - options.postedAfterDays * 86_400_000
    : null;

  const allMatched: NormalizedJob[] = [];
  const seenJobIds = new Set<string>();

  await runWithConcurrency(resolvedTargets, options.concurrency, async (target) => {
    try {
      const fetcher = PROVIDER_FETCHERS[target.provider];
      const jobs = await fetcher(target, {
        includeDescription: options.includeDescription,
        maxDescriptionChars: options.maxDescriptionChars,
        limitHint: options.maxItems,
        fetchImpl,
      });

      for (const job of jobs) {
        if (!seenJobIds.has(job.jobId) && matchesFilters(job, options, cutoffMs)) {
          seenJobIds.add(job.jobId);
          allMatched.push(job);
        }
      }
    } catch (error) {
      errors.push({
        source: target.rawInput,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Sort newest first when timestamps exist
  allMatched.sort((a, b) => {
    const ta = a.postedAt ? Date.parse(a.postedAt) : 0;
    const tb = b.postedAt ? Date.parse(b.postedAt) : 0;
    return tb - ta;
  });

  const capped = allMatched.slice(0, options.maxItems);

  return {
    jobs: capped,
    resolvedTargets,
    errors,
    totalMatchedBeforeCap: allMatched.length,
  };
}
