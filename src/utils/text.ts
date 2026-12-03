import type { WorkplaceType } from '../core/types.js';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '-',
  mdash: '-',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  bull: '*',
};

/**
 * Decodes common HTML entities (including double-encoded Greenhouse payloads).
 */
export function decodeHtmlEntities(input: string): string {
  const decodeOnce = (str: string): string =>
    str
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = Number.parseInt(dec, 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : _;
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        const code = Number.parseInt(hex, 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : _;
      })
      .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_ENTITIES[name.toLowerCase()] ?? full);

  // Decode twice to handle APIs like Greenhouse that double-escape HTML tags
  return decodeOnce(decodeOnce(input));
}

/**
 * Strips HTML tags into clean, token-efficient plain text and optionally truncates cleanly.
 */
export function htmlToCleanText(raw: string | null | undefined, maxChars?: number): string | null {
  if (!raw || !raw.trim()) return null;

  const decoded = decodeHtmlEntities(raw);
  const withBreaks = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<[^>]+>/g, ' ');

  const normalized = withBreaks
    .replace(/\r/g, '')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!normalized) return null;
  if (maxChars && normalized.length > maxChars) {
    return `${normalized.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
  }
  return normalized;
}

export function normalizeIsoDate(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  const date = typeof value === 'number' ? new Date(value) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function formatCompanyName(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function inferWorkplaceType(
  explicit: string | boolean | null | undefined,
  location: string | null,
  title: string,
  description: string | null,
): WorkplaceType {
  if (explicit === true) return 'remote';
  if (typeof explicit === 'string') {
    const lower = explicit.toLowerCase();
    if (lower.includes('remote')) return 'remote';
    if (lower.includes('hybrid')) return 'hybrid';
    if (lower.includes('on-site') || lower.includes('onsite') || lower.includes('in-office')) {
      return 'onsite';
    }
  }

  const combined = `${location ?? ''} ${title}`.toLowerCase();
  if (/\bhybrid\b/.test(combined)) return 'hybrid';
  if (/\bremote\b|\banywhere\b|\bwork from home\b/.test(combined)) return 'remote';
  if (/\bon-?site\b|\bin-?office\b|\bin-?person\b/.test(combined)) return 'onsite';

  if (description) {
    const sample = description.slice(0, 800).toLowerCase();
    if (/\bhybrid\b/.test(sample)) return 'hybrid';
    if (/\bfully remote\b|\b100% remote\b|\bremote-first\b/.test(sample)) return 'remote';
  }

  return 'unknown';
}

export interface ParsedSalary {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryInterval: string | null;
}

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  '$': 'USD',
  'US$': 'USD',
  'USD': 'USD',
  '€': 'EUR',
  'EUR': 'EUR',
  '£': 'GBP',
  'GBP': 'GBP',
  'CAD': 'CAD',
  'CA$': 'CAD',
  'AUD': 'AUD',
  'A$': 'AUD',
  'CHF': 'CHF',
};

/**
 * Extracts structured salary ranges from plain-text compensation disclosures when ATS fields omit them.
 */
export function parseSalaryFromText(text: string | null): ParsedSalary {
  const empty: ParsedSalary = {
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryInterval: null,
  };
  if (!text) return empty;

  const rangeRegex =
    /(US\$|CA\$|A\$|\$|€|£|\bUSD\b|\bEUR\b|\bGBP\b|\bCAD\b|\bAUD\b|\bCHF\b)\s*(\d{2,3}(?:,\d{3})+|\d{2,3}k)\s*(?:-|–|—|to)\s*(?:US\$|CA\$|A\$|\$|€|£|\bUSD\b|\bEUR\b|\bGBP\b|\bCAD\b|\bAUD\b|\bCHF\b)?\s*(\d{2,3}(?:,\d{3})+|\d{2,3}k)(?:\s*(?:\/|per)\s*(year|yr|annum|annual|month|mo|hour|hr))?/i;

  const match = text.match(rangeRegex);
  if (!match) return empty;

  const parseAmount = (token: string): number | null => {
    const cleaned = token.toLowerCase().replace(/,/g, '');
    if (cleaned.endsWith('k')) {
      const n = Number.parseFloat(cleaned.slice(0, -1));
      return Number.isFinite(n) ? Math.round(n * 1000) : null;
    }
    const n = Number.parseFloat(cleaned);
    return Number.isFinite(n) ? Math.round(n) : null;
  };

  const minVal = parseAmount(match[2]);
  const maxVal = parseAmount(match[3]);
  if (!minVal || !maxVal || minVal > maxVal) return empty;

  const rawCurrency = match[1].toUpperCase();
  const salaryCurrency = CURRENCY_SYMBOL_MAP[rawCurrency] ?? 'USD';

  const rawInterval = match[4]?.toLowerCase() ?? '';
  let salaryInterval: string | null = null;
  if (rawInterval.startsWith('h')) salaryInterval = 'hour';
  else if (rawInterval.startsWith('m')) salaryInterval = 'month';
  else if (rawInterval.startsWith('y') || rawInterval.startsWith('a') || minVal >= 20000) {
    salaryInterval = 'year';
  }

  return {
    salaryMin: minVal,
    salaryMax: maxVal,
    salaryCurrency,
    salaryInterval,
  };
}
