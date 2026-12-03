# Problem-First Launch Posts (`ats-jobs-extractor`)

---

## 1. Dev.to / Hashnode Technical Engineering Article

**Title:** Stop Scraping LinkedIn: How to Query 6 Major ATS Public Job APIs Over Pure HTTP in 3 Seconds

**Tags:** `typescript`, `n8n`, `mcp`, `automation`

If you've ever built a hiring-intent pipeline, recruiting digest, or AI career agent, you've probably watched a Playwright scraper break on CAPTCHAs or burn half your monthly compute budget loading React bundles.

Here is the shortcut: **companies don't hide their open jobs**. Almost every modern tech company publishes structured, unauthenticated JSON feeds directly through its Applicant Tracking System (ATS):

- **Greenhouse:** `https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true`
- **Lever:** `https://api.lever.co/v0/postings/{slug}?mode=json`
- **Ashby:** `https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true`
- **Workable:** `POST https://apply.workable.com/api/v3/accounts/{slug}/jobs`
- **SmartRecruiters:** `https://api.smartrecruiters.com/v1/companies/{slug}/postings`
- **Recruitee:** `https://{slug}.recruitee.com/api/offers/`

### The 3 Gotchas When Normalizing ATS APIs
1. **Double-escaped HTML:** Greenhouse returns HTML-encoded entities inside JSON (`&lt;p&gt;...&amp;amp;...&lt;/p&gt;`). You have to decode twice and strip tags cleanly before feeding LLM/MCP context windows.
2. **Hidden Compensation Fields:** Ashby often includes structured `compensation.summaryComponents`, while Greenhouse hides salary ranges inside free-text disclosures at the bottom of the description.
3. **Career Page Discovery:** Prospects usually give you `https://company.com/careers`, not `boards.greenhouse.io/company`. Fetching the HTML once and scanning `<iframe src>` / links resolves the underlying ATS automatically.

I packaged all 6 adapters + auto-discovery + salary parsing into an open-source TypeScript codebase ([GitHub](https://github.com/tikzyre8-cmyk/ats-jobs-extractor)) and deployed it as an MCP-ready, 128 MB RAM endpoint on Apify ([ATS Career Site Jobs API](https://apify.com/deliberate_gratitude_shj/ats-jobs-extractor)). In production benchmarks, fetching 3 live boards (470 total jobs matched, 20 pushed) ran in **3.39 seconds** using **0.000118 Compute Units**.

---

## 2. Reddit `r/n8n` Post

**Title:** Built a zero-proxy n8n workflow to track B2B hiring signals directly from Greenhouse, Lever & Ashby

Sharing a clean pattern if you're building sales-intent alerts or job-board aggregators in n8n without touching LinkedIn or Playwright:

Greenhouse, Lever, Ashby, Workable, SmartRecruiters, and Recruitee all serve public JSON endpoints. I wired them into a single HTTP-first Apify Actor ([ATS Career Site Jobs API](https://apify.com/deliberate_gratitude_shj/ats-jobs-extractor)) + open-source TypeScript core ([GitHub](https://github.com/tikzyre8-cmyk/ats-jobs-extractor)) that:
- Accepts either direct ATS links (`greenhouse:figma`) or regular `/careers` URLs (auto-discovers embedded boards)
- Filters by `searchKeywords`, `remoteOnly`, and `postedAfterDays`
- Parses salary ranges (`salaryMin` / `salaryMax`) and strips HTML down to clean plain text

The `distribution/n8n_workflow.json` in the repo imports straight into n8n's HTTP Request node (`run-sync-get-dataset-items`) and costs \$0.002/job (\$2/1,000 jobs, easily testable inside Apify's \$5 monthly free credit).

---

## 3. Reddit `r/mcp` / `r/SideProject` Post

**Title:** [Show r/mcp] Query live tech company job boards (Greenhouse, Lever, Ashby) from Claude/Cursor in 3 seconds

I got tired of AI agents trying to browse slow JavaScript career pages when almost all tech companies expose clean ATS JSON APIs.

Built an open-source TypeScript extractor ([GitHub](https://github.com/tikzyre8-cmyk/ats-jobs-extractor)) hosted on `mcp.apify.com` so Claude Desktop, Cursor, and Windsurf can query live jobs, filter by `remoteOnly` / `postedAfterDays`, and pull structured salary ranges (`salaryMin`/`salaryMax`) without burning context tokens on raw HTML.

- **MCP endpoint:** `https://mcp.apify.com/?actors=deliberate_gratitude_shj/ats-jobs-extractor`
- **Live Store page:** https://apify.com/deliberate_gratitude_shj/ats-jobs-extractor
- **Runs in 128 MB RAM** (~3.4s per live multi-board query). Feedback welcome!
