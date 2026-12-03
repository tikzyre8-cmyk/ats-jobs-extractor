import { extractJobs } from '../src/core/extractor.js';
import type { ExtractInput } from '../src/core/types.js';
import { InputValidationError, validateInput } from '../src/utils/validate.js';

export interface Env {
  RAPIDAPI_PROXY_SECRET?: string;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'Content-Type, X-RapidAPI-Proxy-Secret',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204 });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return jsonResponse({ status: 'ok', service: 'ats-jobs-extractor' });
    }

    if (env.RAPIDAPI_PROXY_SECRET) {
      const provided = request.headers.get('X-RapidAPI-Proxy-Secret');
      if (provided !== env.RAPIDAPI_PROXY_SECRET) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }
    }

    if (url.pathname !== '/v1/jobs' && url.pathname !== '/') {
      return jsonResponse({ error: 'Not found. POST /v1/jobs or GET /v1/jobs?source=greenhouse:figma' }, 404);
    }

    try {
      let rawInput: ExtractInput;
      if (request.method === 'POST') {
        rawInput = (await request.json()) as ExtractInput;
      } else {
        const sourceParam = url.searchParams.get('source');
        const maxItemsParam = url.searchParams.get('maxItems');
        rawInput = {
          sources: sourceParam ? sourceParam.split(',').map((s) => s.trim()) : [],
          locationFilter: url.searchParams.get('location') ?? undefined,
          remoteOnly: url.searchParams.get('remoteOnly') === 'true',
          maxItems: maxItemsParam ? Number.parseInt(maxItemsParam, 10) : 20,
        };
      }

      const options = validateInput(rawInput);
      const result = await extractJobs(options);
      return jsonResponse({
        count: result.jobs.length,
        totalMatchedBeforeCap: result.totalMatchedBeforeCap,
        boardsResolved: result.resolvedTargets,
        errors: result.errors,
        jobs: result.jobs,
      });
    } catch (error) {
      if (error instanceof InputValidationError) {
        return jsonResponse({ error: error.message }, 400);
      }
      return jsonResponse({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  },
};
