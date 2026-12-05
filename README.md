# ATS Job Board Scraper API — Greenhouse, Lever, Ashby & Company Careers

Extract clean, normalized, MCP-ready job postings directly from company ATS boards (**Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee**) or any company `/careers` URL in seconds at **\$2.00 per 1,000 jobs** (`$0.002 / job`, **\$0 start fee**)—**50% cheaper** than legacy job APIs, with **zero proxies** and **zero headless browser overhead**.

Built by **Apex Automation Labs** for **AI coding/recruiting agents (MCP)**, **n8n & Make.com hiring-signal workflows**, **B2B sales intelligence teams**, and **job board aggregators** that want direct-from-employer postings with structured salaries and flat JSON.

### Verified Apify Cloud Benchmark (128 MB RAM)
- **Live Cloud Run (`pG0M6gG6DrGvNj47J`):** Queried 3 live ATS boards (`boards.greenhouse.io/figma`, `jobs.lever.co/palantir`, `jobs.ashbyhq.com/linear`), matched 470 open roles and pushed 20 normalized postings in **3.39s total**.
- **Memory Footprint:** **75.1 MB peak RAM** (`44.6 MB` average) inside a `128 MB` container.
- **Compute Efficiency:** **`0.0001177` Compute Units** (`~0.0059 CU / 1,000 jobs`, **\$0.000230** platform cost, **99.4%+ net compute margin**).

---

## Zero-Browser HTTP API vs Headless Browser Scrapers

| Metric / Capability | ATS Job Board Scraper API (This Actor) | Headless Browser Scrapers (Playwright / Puppeteer) |
|---|---|---|
| **Container RAM Footprint** | **75.1 MB peak** (runs in **128 MB RAM**) | 1,024–4,096 MB RAM per browser container |
| **Runtime Speed (3 Live Boards)** | **3.39 seconds** (470 matched / 20 pushed) | 25–60+ seconds (browser boot + JS hydration) |
| **Compute Cost per 1,000 Jobs** | **~0.0059 CU** (~$0.0024 Apify compute) | 0.15–0.50+ CU ($0.06–$0.20+ compute) |
| **Pricing per 1,000 Jobs** | **\$2.00 / 1,000 jobs** (`$0` start fee) | \$4.00–\$10.00+ / 1,000 jobs |
| **Proxy Requirement** | **None** (hits official public ATS JSON APIs) | Residential / datacenter proxies often required |
| **MCP & n8n Payload Quality** | Flat JSON, plain-text description (`maxDescriptionChars`), parsed `salaryMin`/`salaryMax` | Bloated HTML/DOM noise wasting LLM context tokens |
| **Failure Mode on Dead URLs** | Clean per-target error reporting (`$0` charge for failed boards) | Browser timeouts, navigation crashes, CAPTCHA blocks |

---

## Key Features & Auto-Discovery Engine

- **6 Official Public ATS JSON Adapters:** Queries `boards-api.greenhouse.io`, `api.lever.co`, `api.ashbyhq.com`, `apply.workable.com`, `api.smartrecruiters.com`, and `*.recruitee.com` over pure Node.js `fetch`.
- **Automatic Career Page Discovery:** Pass a direct ATS board URL, a `provider:slug` shorthand (e.g. `greenhouse:figma`), or any company career page (`https://company.com/careers`) and the Actor detects embedded ATS boards automatically.
- **Structured Compensation & Workplace Normalization:** Extracts `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryInterval`, and normalizes `workplaceType` (`remote`, `hybrid`, `onsite`, `unknown`).
- **Token-Efficient Flat JSON:** Decodes double-escaped HTML entities into clean plain text with `maxDescriptionChars` so Claude, Cursor, n8n, and vector databases never choke on raw HTML.

---

## Quick Start Input JSON

Click **Start** immediately using the built-in defaults, or paste this JSON:

```json
{
  "sources": [
    "https://boards.greenhouse.io/figma",
    "https://jobs.lever.co/palantir",
    "https://jobs.ashbyhq.com/linear"
  ],
  "includeDescription": true,
  "maxDescriptionChars": 1500,
  "maxItems": 20,
  "concurrency": 5
}
```

### Supported Input Formats in `sources`
- **Direct ATS Board URLs:** `https://boards.greenhouse.io/figma`, `https://jobs.lever.co/palantir`, `https://jobs.ashbyhq.com/linear`, `https://apply.workable.com/canonical`, `https://jobs.smartrecruiters.com/Visa`, `https://company.recruitee.com`
- **Shorthand Tokens:** `greenhouse:figma`, `lever:palantir`, `ashby:linear`, `workable:canonical`, `smartrecruiters:Visa`, `recruitee:company`
- **Company Career Pages:** `https://company.com/careers` (auto-discovers embedded ATS boards)

### Filtering Parameters
- **`searchKeywords`**: Filter roles by title or description keywords (e.g. `["AI", "Engineer", "Infrastructure"]`).
- **`locationFilter`**: Case-insensitive location substring filter (e.g. `"San Francisco"` or `"London"`).
- **`remoteOnly`**: Boolean filter returning only `workplaceType === "remote"` or remote-tagged jobs.
- **`postedAfterDays`**: Recency filter (`1`–`365`) ideal for daily scheduled hiring alerts.

---

## Sample Output JSON (Verified Live Cloud Run)

```json
{
  "jobId": "gh:figma:6238506004",
  "atsProvider": "greenhouse",
  "companySlug": "figma",
  "companyName": "Figma",
  "title": "Manager, Trust & Safety",
  "department": "Customer Operations and Support",
  "team": null,
  "location": "San Francisco, CA • New York, NY",
  "workplaceType": "unknown",
  "employmentType": null,
  "salaryMin": 153000,
  "salaryMax": 245000,
  "salaryCurrency": "USD",
  "salaryInterval": "year",
  "postedAt": "2026-12-02T19:56:35.000Z",
  "updatedAt": "2026-12-02T23:30:27.000Z",
  "applyUrl": "https://boards.greenhouse.io/figma/jobs/6238506004?gh_jid=6238506004",
  "sourceBoardUrl": "https://boards.greenhouse.io/figma",
  "descriptionText": "Figma is growing our team of passionate creatives and builders on a mission to make design accessible to all...",
  "scrapedAt": "2026-12-03T08:54:41.775Z"
}
```

---

## MCP & n8n Quick-Start

### Native MCP Integration (`mcp.apify.com`)

Connect this Actor directly to **Claude Desktop**, **Cursor**, or **Windsurf** via Apify's official hosted Streamable HTTP MCP server. Replace `<YOUR_APIFY_TOKEN>` with your Apify API token.

#### Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "apify-ats-jobs": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://mcp.apify.com/?actors=deliberate_gratitude_shj/ats-jobs-extractor",
        "--header",
        "Authorization: Bearer <YOUR_APIFY_TOKEN>"
      ]
    }
  }
}
```

#### Cursor (`.cursor/mcp.json`) & Windsurf (`mcp_config.json`)
```json
{
  "mcpServers": {
    "apify-ats-jobs": {
      "url": "https://mcp.apify.com/?actors=deliberate_gratitude_shj/ats-jobs-extractor",
      "headers": {
        "Authorization": "Bearer <YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```
*(In Windsurf `~/.codeium/windsurf/mcp_config.json`, replace `"url"` with `"serverUrl"`.)*

#### Ready-to-Use AI Agent Prompts
1. **Hiring-Intent Sales Research:** *"Use `ats-jobs-extractor` to check `greenhouse:figma` and `ashby:linear` for `AI` or `Infrastructure` roles posted in the last 14 days, and summarize teams, locations, and salary ranges."*
2. **Remote Engineering Search:** *"Extract up to 30 remote engineering jobs from `https://boards.greenhouse.io/discord` and `https://jobs.lever.co/palantir` with `remoteOnly: true` and rank the top 5 by maximum salary."*

### n8n & Make.com Synchronous API Setup

Import-ready workflow JSON is also available in [`distribution/n8n_workflow.json`](https://github.com/tikzyre8-cmyk/ats-jobs-extractor/blob/main/distribution/n8n_workflow.json).

- **Method:** `POST`
- **URL:** `https://api.apify.com/v2/acts/deliberate_gratitude_shj~ats-jobs-extractor/run-sync-get-dataset-items?token=<YOUR_APIFY_TOKEN>`
- **Headers:** `Content-Type: application/json`
- **Body:**
```json
{
  "sources": ["greenhouse:figma", "ashby:linear"],
  "searchKeywords": ["Engineer", "AI"],
  "postedAfterDays": 7,
  "includeDescription": false,
  "maxItems": 50
}
```

- **Make.com:** Add **Apify -> Run an Actor** (`deliberate_gratitude_shj/ats-jobs-extractor`, **Run synchronously** enabled), then route dataset items to Slack, Google Sheets, HubSpot, or Airtable.

---

## Transparent Pay-Per-Event Pricing

Simple, predictable **Pay-Per-Event (PPE)** billing — **\$0.00 actor start fee** and **\$0.002 per extracted job** (\$2.00 per 1,000 jobs). Test free with Apify's monthly \$5 free developer credit (up to 2,500 jobs/month free).

| Jobs Extracted | Event Rate (`job-extracted`) | Estimated Total Cost |
|---:|---:|---:|
| **20 jobs** (Default Quick Test) | \$0.002 / job | **\$0.04** |
| **100 jobs** | \$0.002 / job | **\$0.20** |
| **1,000 jobs** | \$0.002 / job | **\$2.00** |
| **10,000 jobs** | \$0.002 / job | **\$20.00** |

*Always set `maxItems` (default `20`) or Apify's `maxTotalChargeUsd` budget limit to guarantee exact spend control.*

---

## Frequently Asked Questions (FAQ)

**1. Does this ATS job scraper require LinkedIn cookies, logins, or residential proxies?**  
No. It queries official public ATS job board endpoints directly over HTTP, requiring zero logins, zero cookies, and zero paid proxies.

**2. What happens if I pass a regular company career URL instead of a Greenhouse or Lever link?**  
The built-in auto-discovery engine fetches the career page HTML once and automatically detects embedded Greenhouse, Lever, Ashby, Workable, SmartRecruiters, or Recruitee board URLs.

**3. How are salaries extracted when an ATS hides structured compensation fields?**  
When explicit compensation objects are absent (for example on Greenhouse boards), the normalizer scans job descriptions for standardized currency salary ranges (`$150,000 - $210,000`, `£90k - £120k`) and populates `salaryMin`, `salaryMax`, `salaryCurrency`, and `salaryInterval`.

**4. Why are job descriptions truncated at 1,500 characters by default?**  
To keep dataset items fast and token-efficient for MCP AI agents (Claude, Cursor) and n8n workflows. Set `maxDescriptionChars` up to `10000`, or set `includeDescription: false` for metadata-only runs.

**5. Can I schedule daily n8n or Apify runs to capture only newly posted jobs?**  
Yes. Set `postedAfterDays: 1` (or `7`) combined with `searchKeywords` and `remoteOnly: true` to return and pay only for recent matching postings.

---

## More Fast Zero-Browser Tools by Apex Automation Labs

| Tool | Primary Use Case | Pricing (PPE, \$0 Start) | Verified Peak RAM & Speed | Apify Store Link |
|---|---|---|---|---|
| **Technical SEO Broken Link Checker** | 4xx/5xx links, `#fragment` anchors, redirects, JSON-LD & `llms.txt` | **\$2.00 / 1k pages** | 59.1 MB RAM · 4.23s (5 pages) | [Open in Apify Store](https://apify.com/deliberate_gratitude_shj/http-seo-link-auditor) |
| **Domain Security & Tech Stack API** | DNS, email host, SPF/DMARC score, RDAP age, SSL/TLS & CDN stack | **\$2.00 / 1k domains** | 58.5 MB RAM · 2.45s analysis (5 domains) | [Open in Apify Store](https://apify.com/deliberate_gratitude_shj/domain-intel-api) |
| **Shopify Product & Price Scraper API** | Catalogs, variants, compare-at discounts, SKUs, stock & sitemaps | **\$1.00 / 1k products** | 54.1 MB RAM · 2.59s (30 products) | [Open in Apify Store](https://apify.com/deliberate_gratitude_shj/shopify-catalog-monitor) |
| **B2B Website Email & Contact Extractor** | Role vs. personal emails, phones, 7 social profiles & JSON-LD | **\$2.00 / 1k domains** | 101.1 MB RAM · 5.06s extraction (5 domains) | [Open in Apify Store](https://apify.com/deliberate_gratitude_shj/b2b-contact-social-extractor) |
| **Website to Markdown Crawler (RAG & n8n)** | Clean LLM Markdown, token counts, boilerplate stripping & `/llms.txt` | **\$1.00 / 1k pages** | 39.8 MB RAM · 2.97s (5 sites) | [Open in Apify Store](https://apify.com/deliberate_gratitude_shj/fast-http-markdown-crawler) |
| **Universal E-Commerce JSON-LD Price Scraper** | Cross-platform JSON-LD (`Product`/`ProductGroup`), OG & Microdata | **\$1.50 / 1k products** | 39.7 MB RAM · 2.91s (3 fast URLs) | [Open in Apify Store](https://apify.com/deliberate_gratitude_shj/universal-ecommerce-schema-api) |

*Explore the open-source portfolio hub on GitHub: [Apex Automation Labs (`tikzyre8-cmyk`)](https://github.com/tikzyre8-cmyk/tikzyre8-cmyk) · [All Actors on Apify Store](https://apify.com/deliberate_gratitude_shj).*
