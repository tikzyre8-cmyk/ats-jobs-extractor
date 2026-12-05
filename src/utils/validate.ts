import type { ExtractInput, ValidatedExtractOptions } from '../core/types.js';

export class InputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputValidationError';
  }
}

function parseOptionalInt(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new InputValidationError(
      `Invalid "${field}": expected an integer between ${min} and ${max}. Received: ${JSON.stringify(value)}.`,
    );
  }
  return value;
}

export const DEFAULT_SOURCES: readonly string[] = [
  'https://boards.greenhouse.io/figma',
  'https://jobs.lever.co/palantir',
  'https://jobs.ashbyhq.com/linear',
];

/**
 * Validates and normalizes Actor input with clear, actionable fix hints on malformed values.
 */
export function validateInput(raw: ExtractInput | null | undefined): ValidatedExtractOptions {
  if (raw !== undefined && raw !== null && typeof raw !== 'object') {
    throw new InputValidationError(
      'Invalid input: expected a JSON object, e.g. {"sources": ["https://boards.greenhouse.io/figma"], "maxItems": 20}.',
    );
  }

  const input = raw ?? {};

  let sources: string[] = [...DEFAULT_SOURCES];
  if (input.sources !== undefined) {
    if (!Array.isArray(input.sources)) {
      throw new InputValidationError(
        'Invalid "sources": expected an array of ATS URLs, "provider:slug" tokens, or company career URLs.',
      );
    }
    sources = input.sources.map((entry, idx) => {
      if (typeof entry !== 'string') {
        throw new InputValidationError(
          `Invalid "sources[${idx}]": expected a string URL or "provider:slug" token, got ${typeof entry}.`,
        );
      }
      return entry.trim();
    }).filter((s) => s.length > 0);
  }

  let searchKeywords: string[] = [];
  if (input.searchKeywords !== undefined) {
    if (!Array.isArray(input.searchKeywords) || input.searchKeywords.some((k) => typeof k !== 'string')) {
      throw new InputValidationError(
        'Invalid "searchKeywords": expected an array of strings, e.g. ["Engineer", "TypeScript"].',
      );
    }
    searchKeywords = input.searchKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
  }

  let locationFilter: string | null = null;
  if (input.locationFilter !== undefined && input.locationFilter !== null) {
    if (typeof input.locationFilter !== 'string') {
      throw new InputValidationError('Invalid "locationFilter": expected a string such as "San Francisco" or "Remote".');
    }
    const trimmed = input.locationFilter.trim().toLowerCase();
    locationFilter = trimmed.length > 0 ? trimmed : null;
  }

  const remoteOnly = Boolean(input.remoteOnly ?? false);
  const postedAfterDays = parseOptionalInt(input.postedAfterDays, 'postedAfterDays', 1, 365);
  const includeDescription = input.includeDescription === undefined ? true : Boolean(input.includeDescription);
  const maxDescriptionChars = parseOptionalInt(input.maxDescriptionChars, 'maxDescriptionChars', 100, 10000) ?? 1500;
  const maxItems = parseOptionalInt(input.maxItems, 'maxItems', 1, 10000) ?? 20;
  const concurrency = parseOptionalInt(input.concurrency, 'concurrency', 1, 15) ?? 5;

  return {
    sources,
    searchKeywords,
    locationFilter,
    remoteOnly,
    postedAfterDays,
    includeDescription,
    maxDescriptionChars,
    maxItems,
    concurrency,
  };
}
