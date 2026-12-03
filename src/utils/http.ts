export interface HttpRequestOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

export class HttpError extends Error {
  readonly status: number;
  readonly url: string;

  constructor(status: number, url: string, message?: string) {
    super(message ?? `HTTP ${status} for ${url}`);
    this.name = 'HttpError';
    this.status = status;
    this.url = url;
  }
}

const DEFAULT_HEADERS: Record<string, string> = {
  'User-Agent': 'ATS-Jobs-Extractor/1.0 (+https://apify.com)',
  Accept: 'application/json, text/html;q=0.9, */*;q=0.8',
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 408 || (status >= 500 && status <= 599);
}

/**
 * Performs an HTTP request with timeout and exponential backoff + jitter on transient 429/5xx errors.
 */
export async function fetchWithRetry(
  url: string,
  options: HttpRequestOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const {
    method = 'GET',
    headers = {},
    body,
    timeoutMs = 15000,
    maxRetries = 3,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(url, {
        method,
        headers: { ...DEFAULT_HEADERS, ...headers },
        body,
        signal: controller.signal,
        redirect: 'follow',
      });

      if (response.ok) {
        return response;
      }

      if (!isRetryableStatus(response.status) || attempt === maxRetries) {
        throw new HttpError(response.status, url);
      }

      const retryAfterSec = Number(response.headers.get('retry-after'));
      const baseDelay = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, 10000)
        : 400 * 2 ** attempt;
      const jitter = Math.floor(Math.random() * 200);
      await sleep(baseDelay + jitter);
    } catch (error) {
      lastError = error;
      if (error instanceof HttpError && !isRetryableStatus(error.status)) {
        throw error;
      }
      if (attempt === maxRetries) {
        throw error;
      }
      const jitter = Math.floor(Math.random() * 200);
      await sleep(400 * 2 ** attempt + jitter);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error(`Failed to fetch ${url}`);
}

export async function fetchJson<T>(
  url: string,
  options: HttpRequestOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const response = await fetchWithRetry(url, options, fetchImpl);
  return (await response.json()) as T;
}

export async function fetchText(
  url: string,
  options: HttpRequestOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<{ text: string; finalUrl: string }> {
  const response = await fetchWithRetry(url, options, fetchImpl);
  return {
    text: await response.text(),
    finalUrl: response.url || url,
  };
}
