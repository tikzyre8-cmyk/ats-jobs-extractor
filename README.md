# ATS Career Site Jobs API (Greenhouse, Lever, Ashby & More)

Extract clean, normalized, MCP-ready job postings directly from company ATS boards (**Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee**) or any company `/careers` URL in seconds at **\$2.00 per 1,000 jobs**—50% cheaper than legacy job APIs, with zero proxies and zero browser overhead.

Built for **AI coding/recruiting agents (MCP)**, **n8n & Make.com hiring-signal workflows**, **B2B sales intelligence teams**, and **job board aggregators** that want direct-from-employer postings with structured salaries and flat JSON.

---

## Why Use This Actor Instead of Legacy Scrapers?

- **Pure HTTP ATS JSON APIs:** Queries official public ATS endpoints directly (`boards-api.greenhouse.io`, `api.lever.co`, `api.ashbyhq.com`, `apply.workable.com`, `api.smartrecruiters.com`, `*.recruitee.com`) in **128 MB RAM** with zero Playwright lag.
- **Automatic Career Page Discovery:** Pass a direct ATS board URL, a `provider:slug` shorthand (e.g. `greenhouse:figma`), or a regular company career URL (e.g. `https://company.com/careers`) and the Actor detects the embedded ATS automatically.
- **Structured Compensation & Workplace Normalization:** Automatically parses `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryInterval`, and normalizes `workplaceType` (`remote`, `hybrid`, `onsite`, `unknown`).
- **Token-Efficient Flat JSON:** Strips bloated HTML entities into clean plain text with configurable `maxDescriptionChars` so LLM agents and vector stores never choke on raw HTML.

---

## Quick Start Input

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

---

## Sample Output JSON (Verified Live Run)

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
  "descriptionText": "Figma is growing our team of passionate creatives and builders on a mission to make design accessible to all. Figma’s platform helps teams bring ideas to life—whether you're brainstorming, creating a prototype, translating designs into code, or iterating with AI. From idea to product, Figma empowers teams to streamline workflows, move faster, and work together in real time from anywhere in the world. If you're excited to shape the future of design and collaboration, join us!\n\nFigma’s community is at the heart of everything we do. We care deeply about fostering creativity and making design accessible to all, while keeping our community safe. One of the most important ways we can do that is through building a strong Trust & Safety function. To support this work, we’re seeking a Manager, Trust & Safety to lead a team focused on mitigating abuse and fraud, while crafting the policies, systems, and guardrails that keep our community safe while they build.\n\nSuccess in this role will require strong leadership and judgement to build out Figma’s approach to T&S, starting with how we build safety into our products, to the policies we craft around their usage, to how we communicate and enforce those policies through automation, tooling and team enablement.\n\nThis is a full time role based in our San Francisco or New York Hub.\n\nWhat you’ll do at Figma:\n\n- Own Figma’s Trust & Safety strategy and roadmap across our products, including Figma Design, FigJam, Sites, Weave, and Community, an...",
  "scrapedAt": "2026-12-03T08:54:41.775Z"
}
```

---

## Native MCP Integration Guide (`mcp.apify.com`)

Connect this Actor directly to **Claude Desktop**, **Cursor**, or **Windsurf** via Apify's official hosted MCP server. Replace `<YOUR_APIFY_TOKEN>` with your Apify API token.

### Claude Desktop (`claude_desktop_config.json`)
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

### Cursor (`.cursor/mcp.json`)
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

### Windsurf (`~/.codeium/windsurf/mcp_config.json`)
```json
{
  "mcpServers": {
    "apify-ats-jobs": {
      "serverUrl": "https://mcp.apify.com/?actors=deliberate_gratitude_shj/ats-jobs-extractor",
      "headers": {
        "Authorization": "Bearer <YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

### Ready-to-Use AI Agent Prompts
1. **Hiring-Intent Sales Research:** *"Use the ATS Career Site Jobs API to check `greenhouse:figma` and `ashby:linear` for any `AI` or `Infrastructure` roles posted in the last 14 days, and summarize their teams, locations, and salary ranges."*
2. **Remote Engineering Search:** *"Extract up to 30 remote engineering jobs from `https://boards.greenhouse.io/discord` and `https://jobs.lever.co/palantir` with `remoteOnly: true` and rank the top 5 by maximum salary."*

---

## n8n & Make.com Quick Guide

### n8n Setup (Official Apify Node or HTTP Request)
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

### Make.com Setup
1. Add the **Apify → Run an Actor** module (select this Actor and paste the JSON body above) with **Run synchronously** enabled.
2. Connect **Apify → Get Dataset Items** using `defaultDatasetId` from step 1, then route items to Slack, Google Sheets, HubSpot, or Airtable.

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

**1. Does this Actor require LinkedIn cookies, logins, or residential proxies?**  
No. It queries official public ATS job board endpoints directly over HTTP, requiring zero logins, zero cookies, and zero paid proxies.

**2. What happens if I pass a regular company career URL instead of a Greenhouse or Lever link?**  
The built-in auto-discovery engine fetches the career page HTML once and automatically detects embedded Greenhouse, Lever, Ashby, Workable, SmartRecruiters, or Recruitee board URLs.

**3. How are salaries extracted when an ATS hides structured compensation fields?**  
When explicit compensation objects are absent (e.g., Greenhouse), the normalizer scans job descriptions for standardized currency salary ranges (`$150,000 - $210,000`, `£90k - £120k`) and populates `salaryMin`, `salaryMax`, `salaryCurrency`, and `salaryInterval`.

**4. Why are descriptions truncated at 1,500 characters by default?**  
To keep dataset items fast and token-efficient for MCP AI agents (Claude, Cursor) and n8n workflows. Set `maxDescriptionChars` up to `10000`, or disable `includeDescription` for ultra-fast metadata-only runs.

**5. Can I filter for newly posted roles in daily scheduled n8n/Apify runs?**  
Yes. Set `postedAfterDays: 1` (or `7`) combined with `searchKeywords` and `remoteOnly: true` to receive only recent matching postings.
