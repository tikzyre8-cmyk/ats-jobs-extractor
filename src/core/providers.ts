import type { AtsProvider, NormalizedJob, ResolvedTarget } from './types.js';
import { fetchJson } from '../utils/http.js';
import {
  formatCompanyName,
  htmlToCleanText,
  inferWorkplaceType,
  normalizeIsoDate,
  parseSalaryFromText,
} from '../utils/text.js';

export interface FetchJobsContext {
  includeDescription: boolean;
  maxDescriptionChars: number;
  limitHint: number;
  fetchImpl: typeof fetch;
}

type ProviderFetcher = (target: ResolvedTarget, ctx: FetchJobsContext) => Promise<NormalizedJob[]>;

function applyDescriptionAndSalary(
  rawDescription: string | null | undefined,
  explicitSalary: {
    min?: number | null;
    max?: number | null;
    currency?: string | null;
    interval?: string | null;
  },
  ctx: FetchJobsContext,
) {
  const fullCleanText = htmlToCleanText(rawDescription);
  const parsed = parseSalaryFromText(fullCleanText);

  const salaryMin = explicitSalary.min ?? parsed.salaryMin;
  const salaryMax = explicitSalary.max ?? parsed.salaryMax;
  const salaryCurrency = explicitSalary.currency ?? parsed.salaryCurrency;
  const salaryInterval = explicitSalary.interval ?? parsed.salaryInterval;

  let descriptionText: string | null = null;
  if (ctx.includeDescription && fullCleanText) {
    descriptionText =
      fullCleanText.length > ctx.maxDescriptionChars
        ? `${fullCleanText.slice(0, Math.max(0, ctx.maxDescriptionChars - 3)).trimEnd()}...`
        : fullCleanText;
  }

  return {
    fullCleanText,
    descriptionText,
    salaryMin,
    salaryMax,
    salaryCurrency,
    salaryInterval,
  };
}

// --- Greenhouse ---
interface GreenhouseJob {
  id: number | string;
  title?: string;
  absolute_url?: string;
  updated_at?: string;
  first_published?: string;
  location?: { name?: string };
  departments?: Array<{ name?: string }>;
  content?: string;
}

const fetchGreenhouse: ProviderFetcher = async (target, ctx) => {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(target.slug)}/jobs?content=true`;
  const data = await fetchJson<{ jobs?: GreenhouseJob[] }>(url, {}, ctx.fetchImpl);
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  const scrapedAt = new Date().toISOString();

  return jobs.map((j) => {
    const title = (j.title ?? '').trim() || 'Untitled Role';
    const location = j.location?.name?.trim() || null;
    const department = j.departments?.[0]?.name?.trim() || null;
    const enriched = applyDescriptionAndSalary(j.content, {}, ctx);

    return {
      jobId: `gh:${target.slug}:${j.id}`,
      atsProvider: 'greenhouse',
      companySlug: target.slug,
      companyName: formatCompanyName(target.slug),
      title,
      department,
      team: null,
      location,
      workplaceType: inferWorkplaceType(null, location, title, enriched.fullCleanText),
      employmentType: null,
      salaryMin: enriched.salaryMin,
      salaryMax: enriched.salaryMax,
      salaryCurrency: enriched.salaryCurrency,
      salaryInterval: enriched.salaryInterval,
      postedAt: normalizeIsoDate(j.first_published ?? j.updated_at),
      updatedAt: normalizeIsoDate(j.updated_at),
      applyUrl: j.absolute_url || `${target.boardUrl}/jobs/${j.id}`,
      sourceBoardUrl: target.boardUrl,
      descriptionText: enriched.descriptionText,
      scrapedAt,
    };
  });
};

// --- Lever ---
interface LeverJob {
  id: string;
  text?: string;
  hostedUrl?: string;
  applyUrl?: string;
  createdAt?: number;
  workplaceType?: string;
  categories?: {
    team?: string;
    department?: string;
    location?: string;
    commitment?: string;
  };
  descriptionPlain?: string;
  description?: string;
  salaryRange?: {
    min?: number;
    max?: number;
    currency?: string;
    interval?: string;
  };
}

const fetchLever: ProviderFetcher = async (target, ctx) => {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(target.slug)}?mode=json`;
  const data = await fetchJson<LeverJob[]>(url, {}, ctx.fetchImpl);
  const jobs = Array.isArray(data) ? data : [];
  const scrapedAt = new Date().toISOString();

  return jobs.map((j) => {
    const title = (j.text ?? '').trim() || 'Untitled Role';
    const location = j.categories?.location?.trim() || null;
    const enriched = applyDescriptionAndSalary(
      j.descriptionPlain ?? j.description,
      {
        min: j.salaryRange?.min ?? null,
        max: j.salaryRange?.max ?? null,
        currency: j.salaryRange?.currency ?? null,
        interval: j.salaryRange?.interval ?? null,
      },
      ctx,
    );

    return {
      jobId: `lv:${target.slug}:${j.id}`,
      atsProvider: 'lever',
      companySlug: target.slug,
      companyName: formatCompanyName(target.slug),
      title,
      department: j.categories?.department?.trim() || null,
      team: j.categories?.team?.trim() || null,
      location,
      workplaceType: inferWorkplaceType(j.workplaceType, location, title, enriched.fullCleanText),
      employmentType: j.categories?.commitment?.trim() || null,
      salaryMin: enriched.salaryMin,
      salaryMax: enriched.salaryMax,
      salaryCurrency: enriched.salaryCurrency,
      salaryInterval: enriched.salaryInterval,
      postedAt: normalizeIsoDate(j.createdAt),
      updatedAt: null,
      applyUrl: j.applyUrl || j.hostedUrl || `${target.boardUrl}/${j.id}`,
      sourceBoardUrl: target.boardUrl,
      descriptionText: enriched.descriptionText,
      scrapedAt,
    };
  });
};

// --- Ashby ---
interface AshbyJob {
  id: string;
  title?: string;
  jobUrl?: string;
  applyUrl?: string;
  publishedAt?: string;
  updatedAt?: string;
  department?: string;
  team?: string;
  location?: string;
  isRemote?: boolean;
  workplaceType?: string;
  employmentType?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
  compensation?: {
    summaryComponents?: Array<{
      minValue?: number;
      maxValue?: number;
      currencyCode?: string;
      interval?: string;
    }>;
  };
}

const fetchAshby: ProviderFetcher = async (target, ctx) => {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(target.slug)}?includeCompensation=true`;
  const data = await fetchJson<{ jobs?: AshbyJob[] }>(url, {}, ctx.fetchImpl);
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  const scrapedAt = new Date().toISOString();

  return jobs.map((j) => {
    const title = (j.title ?? '').trim() || 'Untitled Role';
    const location = j.location?.trim() || null;
    const comp = j.compensation?.summaryComponents?.[0];
    const enriched = applyDescriptionAndSalary(
      j.descriptionPlain ?? j.descriptionHtml,
      {
        min: comp?.minValue ?? null,
        max: comp?.maxValue ?? null,
        currency: comp?.currencyCode ?? null,
        interval: comp?.interval ? comp.interval.toLowerCase() : null,
      },
      ctx,
    );

    return {
      jobId: `as:${target.slug}:${j.id}`,
      atsProvider: 'ashby',
      companySlug: target.slug,
      companyName: formatCompanyName(target.slug),
      title,
      department: j.department?.trim() || null,
      team: j.team?.trim() || null,
      location,
      workplaceType: inferWorkplaceType(j.workplaceType ?? j.isRemote, location, title, enriched.fullCleanText),
      employmentType: j.employmentType?.trim() || null,
      salaryMin: enriched.salaryMin,
      salaryMax: enriched.salaryMax,
      salaryCurrency: enriched.salaryCurrency,
      salaryInterval: enriched.salaryInterval,
      postedAt: normalizeIsoDate(j.publishedAt),
      updatedAt: normalizeIsoDate(j.updatedAt),
      applyUrl: j.applyUrl || j.jobUrl || `${target.boardUrl}/${j.id}`,
      sourceBoardUrl: target.boardUrl,
      descriptionText: enriched.descriptionText,
      scrapedAt,
    };
  });
};

// --- Workable ---
interface WorkableJob {
  id: number | string;
  shortcode?: string;
  title?: string;
  remote?: boolean;
  workplace?: string;
  location?: { city?: string; region?: string; country?: string };
  department?: string[];
  type?: string;
  published?: string;
}

const fetchWorkable: ProviderFetcher = async (target, ctx) => {
  const url = `https://apply.workable.com/api/v3/accounts/${encodeURIComponent(target.slug)}/jobs`;
  const all: WorkableJob[] = [];
  let token: string | undefined;

  for (let page = 0; page < 10; page++) {
    const data = await fetchJson<{ results?: WorkableJob[]; nextPage?: string }>(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '', location: [], department: [], worktype: [], remote: [], token }),
      },
      ctx.fetchImpl,
    );
    const batch = Array.isArray(data.results) ? data.results : [];
    all.push(...batch);
    if (!data.nextPage || all.length >= ctx.limitHint) break;
    token = data.nextPage;
  }

  const scrapedAt = new Date().toISOString();
  return all.map((j) => {
    const title = (j.title ?? '').trim() || 'Untitled Role';
    const locParts = [j.location?.city, j.location?.region, j.location?.country].filter(Boolean);
    const location = locParts.length ? locParts.join(', ') : null;
    const shortcode = j.shortcode ?? String(j.id);

    return {
      jobId: `wk:${target.slug}:${shortcode}`,
      atsProvider: 'workable',
      companySlug: target.slug,
      companyName: formatCompanyName(target.slug),
      title,
      department: j.department?.[0]?.trim() || null,
      team: null,
      location,
      workplaceType: inferWorkplaceType(j.workplace ?? j.remote, location, title, null),
      employmentType: j.type?.trim() || null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      salaryInterval: null,
      postedAt: normalizeIsoDate(j.published),
      updatedAt: null,
      applyUrl: `${target.boardUrl}/j/${shortcode}/`,
      sourceBoardUrl: target.boardUrl,
      descriptionText: null,
      scrapedAt,
    };
  });
};

// --- SmartRecruiters ---
interface SmartRecruitersJob {
  id: string;
  name?: string;
  releasedDate?: string;
  location?: { city?: string; region?: string; country?: string; remote?: boolean };
  department?: { label?: string };
  typeOfEmployment?: { label?: string };
  company?: { identifier?: string; name?: string };
}

const fetchSmartRecruiters: ProviderFetcher = async (target, ctx) => {
  const limit = Math.min(100, Math.max(20, ctx.limitHint));
  const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(target.slug)}/postings?limit=${limit}`;
  const data = await fetchJson<{ content?: SmartRecruitersJob[] }>(url, {}, ctx.fetchImpl);
  const jobs = Array.isArray(data.content) ? data.content : [];
  const scrapedAt = new Date().toISOString();

  return jobs.map((j) => {
    const title = (j.name ?? '').trim() || 'Untitled Role';
    const locParts = [j.location?.city, j.location?.region, j.location?.country?.toUpperCase()].filter(Boolean);
    const location = locParts.length ? locParts.join(', ') : null;

    return {
      jobId: `sr:${target.slug}:${j.id}`,
      atsProvider: 'smartrecruiters',
      companySlug: target.slug,
      companyName: j.company?.name?.trim() || formatCompanyName(target.slug),
      title,
      department: j.department?.label?.trim() || null,
      team: null,
      location,
      workplaceType: inferWorkplaceType(j.location?.remote, location, title, null),
      employmentType: j.typeOfEmployment?.label?.trim() || null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      salaryInterval: null,
      postedAt: normalizeIsoDate(j.releasedDate),
      updatedAt: null,
      applyUrl: `${target.boardUrl}/${j.id}`,
      sourceBoardUrl: target.boardUrl,
      descriptionText: null,
      scrapedAt,
    };
  });
};

// --- Recruitee ---
interface RecruiteeOffer {
  id: number | string;
  title?: string;
  careers_url?: string;
  careers_apply_url?: string;
  created_at?: string;
  published_at?: string;
  department?: string;
  location?: string;
  remote?: boolean;
  hybrid?: boolean;
  on_site?: boolean;
  employment_type_code?: string;
  min_salary?: number | null;
  max_salary?: number | null;
  currency?: string | null;
  salary_period?: string | null;
  description?: string;
  company_name?: string;
}

const fetchRecruitee: ProviderFetcher = async (target, ctx) => {
  const url = `https://${encodeURIComponent(target.slug)}.recruitee.com/api/offers/`;
  const data = await fetchJson<{ offers?: RecruiteeOffer[] }>(url, {}, ctx.fetchImpl);
  const offers = Array.isArray(data.offers) ? data.offers : [];
  const scrapedAt = new Date().toISOString();

  return offers.map((j) => {
    const title = (j.title ?? '').trim() || 'Untitled Role';
    const location = j.location?.trim() || null;
    const explicitWorkplace = j.remote ? 'remote' : j.hybrid ? 'hybrid' : j.on_site ? 'onsite' : null;
    const enriched = applyDescriptionAndSalary(
      j.description,
      {
        min: j.min_salary ?? null,
        max: j.max_salary ?? null,
        currency: j.currency ?? null,
        interval: j.salary_period ?? null,
      },
      ctx,
    );

    return {
      jobId: `rt:${target.slug}:${j.id}`,
      atsProvider: 'recruitee',
      companySlug: target.slug,
      companyName: j.company_name?.trim() || formatCompanyName(target.slug),
      title,
      department: j.department?.trim() || null,
      team: null,
      location,
      workplaceType: inferWorkplaceType(explicitWorkplace, location, title, enriched.fullCleanText),
      employmentType: j.employment_type_code?.trim() || null,
      salaryMin: enriched.salaryMin,
      salaryMax: enriched.salaryMax,
      salaryCurrency: enriched.salaryCurrency,
      salaryInterval: enriched.salaryInterval,
      postedAt: normalizeIsoDate(j.published_at ?? j.created_at),
      updatedAt: null,
      applyUrl: j.careers_apply_url || j.careers_url || `${target.boardUrl}/o/${j.id}`,
      sourceBoardUrl: target.boardUrl,
      descriptionText: enriched.descriptionText,
      scrapedAt,
    };
  });
};

export const PROVIDER_FETCHERS: Record<AtsProvider, ProviderFetcher> = {
  greenhouse: fetchGreenhouse,
  lever: fetchLever,
  ashby: fetchAshby,
  workable: fetchWorkable,
  smartrecruiters: fetchSmartRecruiters,
  recruitee: fetchRecruitee,
};
