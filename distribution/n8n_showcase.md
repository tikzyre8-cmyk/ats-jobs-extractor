# n8n Showcase Post: Track Company Hiring Signals Across Greenhouse, Lever & Ashby in 128MB RAM

**Title:** Free n8n Template: Daily B2B Hiring-Intent Alerts from Greenhouse, Lever & Ashby (Zero Proxies)

Most job-scraping workflows break because they try to scrape LinkedIn or run headless browsers on career pages. Instead, nearly every high-growth tech company exposes an official public JSON feed through its ATS (**Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee**).

I built an importable n8n blueprint (`n8n_workflow.json`) powered by **[ATS Career Site Jobs API](https://apify.com/deliberate_gratitude_shj/ats-jobs-extractor)** that:
1. Runs daily on a Schedule Trigger.
2. Queries multiple ATS boards (or auto-discovers the ATS from any `/careers` URL).
3. Filters by `searchKeywords`, `remoteOnly`, and `postedAfterDays: 7`.
4. Outputs clean, flat JSON with parsed salary ranges (`salaryMin`, `salaryMax`, `salaryCurrency`) ready to route into Slack, HubSpot, or Google Sheets.

### Setup (2 Minutes)
1. Import `n8n_workflow.json` into n8n.
2. Add an HTTP Query Auth credential (`token=<YOUR_APIFY_TOKEN>`) to the **Fetch ATS Jobs (Apify)** node.
3. Replace `sources` with your target prospect companies (e.g. `greenhouse:figma`, `ashby:linear`, or `https://company.com/careers`).
