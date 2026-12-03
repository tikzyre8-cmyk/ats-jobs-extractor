export type AtsProvider =
  | 'greenhouse'
  | 'lever'
  | 'ashby'
  | 'workable'
  | 'smartrecruiters'
  | 'recruitee';

export type WorkplaceType = 'remote' | 'hybrid' | 'onsite' | 'unknown';

export interface ResolvedTarget {
  rawInput: string;
  provider: AtsProvider;
  slug: string;
  boardUrl: string;
  discoveredFrom?: string;
}

export interface NormalizedJob {
  jobId: string;
  atsProvider: AtsProvider;
  companySlug: string;
  companyName: string;
  title: string;
  department: string | null;
  team: string | null;
  location: string | null;
  workplaceType: WorkplaceType;
  employmentType: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryInterval: string | null;
  postedAt: string | null;
  updatedAt: string | null;
  applyUrl: string;
  sourceBoardUrl: string;
  descriptionText: string | null;
  scrapedAt: string;
}

export interface ExtractInput {
  sources?: unknown;
  searchKeywords?: unknown;
  locationFilter?: unknown;
  remoteOnly?: unknown;
  postedAfterDays?: unknown;
  includeDescription?: unknown;
  maxDescriptionChars?: unknown;
  maxItems?: unknown;
  concurrency?: unknown;
}

export interface ValidatedExtractOptions {
  sources: string[];
  searchKeywords: string[];
  locationFilter: string | null;
  remoteOnly: boolean;
  postedAfterDays: number | null;
  includeDescription: boolean;
  maxDescriptionChars: number;
  maxItems: number;
  concurrency: number;
}

export interface SourceError {
  source: string;
  message: string;
}

export interface ExtractResult {
  jobs: NormalizedJob[];
  resolvedTargets: ResolvedTarget[];
  errors: SourceError[];
  totalMatchedBeforeCap: number;
}
