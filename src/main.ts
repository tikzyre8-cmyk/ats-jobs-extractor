import { Actor, log } from 'apify';
import { extractJobs } from './core/extractor.js';
import type { ExtractInput } from './core/types.js';
import { InputValidationError, validateInput } from './utils/validate.js';

const CHARGE_EVENT_NAME = 'job-extracted';
const CHARGE_BATCH_SIZE = 25;

await Actor.init();

try {
  const rawInput = await Actor.getInput<ExtractInput>();

  let options;
  try {
    options = validateInput(rawInput);
  } catch (error) {
    const message = error instanceof InputValidationError ? error.message : String(error);
    await Actor.fail(message);
    process.exit(1);
  }

  if (options.sources.length === 0) {
    log.warning(
      'No ATS sources were provided in "sources". Returning 0 jobs. Add at least one URL such as "https://boards.greenhouse.io/figma".',
    );
    await Actor.setValue('RUN_SUMMARY', {
      status: 'EMPTY_INPUT',
      sourcesProvided: 0,
      jobsExtracted: 0,
      errors: [],
      finishedAt: new Date().toISOString(),
    });
    await Actor.exit();
  }

  log.info('Starting ATS job extraction', {
    sourceCount: options.sources.length,
    maxItems: options.maxItems,
    remoteOnly: options.remoteOnly,
    postedAfterDays: options.postedAfterDays,
  });

  const result = await extractJobs(options);

  for (const err of result.errors) {
    log.warning(`Source failed (${err.source}): ${err.message}`);
  }

  if (result.resolvedTargets.length === 0 && result.errors.length > 0) {
    const firstError = result.errors[0].message;
    await Actor.fail(
      `All ${result.errors.length} source(s) failed to resolve. First error: ${firstError}`,
    );
    process.exit(1);
  }

  const pricingInfo = Actor.getChargingManager().getPricingInfo();
  let pushedCount = 0;
  let chargeLimitReached = false;

  for (let i = 0; i < result.jobs.length; i += CHARGE_BATCH_SIZE) {
    const batch = result.jobs.slice(i, i + CHARGE_BATCH_SIZE);
    const chargeResult = await Actor.pushData(batch, CHARGE_EVENT_NAME);

    if (pricingInfo.isPayPerEvent) {
      pushedCount += chargeResult.chargedCount;
      if (chargeResult.eventChargeLimitReached) {
        chargeLimitReached = true;
        log.info(
          `User spending limit reached after pushing ${pushedCount} jobs. Stopping cleanly while preserving partial results.`,
        );
        break;
      }
    } else {
      pushedCount += batch.length;
    }
  }

  const summary = {
    status: chargeLimitReached ? 'CHARGE_LIMIT_REACHED' : 'SUCCEEDED',
    sourcesRequested: options.sources.length,
    boardsResolved: result.resolvedTargets.map((t) => ({
      provider: t.provider,
      slug: t.slug,
      boardUrl: t.boardUrl,
      discoveredFrom: t.discoveredFrom ?? null,
    })),
    totalMatchedBeforeCap: result.totalMatchedBeforeCap,
    jobsPushed: pushedCount,
    errors: result.errors,
    finishedAt: new Date().toISOString(),
  };

  await Actor.setValue('RUN_SUMMARY', summary);
  log.info('Extraction complete', {
    boardsResolved: result.resolvedTargets.length,
    totalMatchedBeforeCap: result.totalMatchedBeforeCap,
    jobsPushed: pushedCount,
    errorCount: result.errors.length,
  });
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  log.error(`Unexpected Actor error: ${message}`);
  await Actor.fail(message);
}

await Actor.exit();
