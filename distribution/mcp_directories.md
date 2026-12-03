# MCP & Developer Directory Submission Kit

- **Actor Name:** ATS Career Site Jobs API (Greenhouse, Lever & Ashby)
- **Live Apify URL:** https://apify.com/deliberate_gratitude_shj/ats-jobs-extractor
- **GitHub Repository:** https://github.com/tikzyre8-cmyk/ats-jobs-extractor
- **MCP Endpoint:** `https://mcp.apify.com/?actors=deliberate_gratitude_shj/ats-jobs-extractor`

---

## 1. Glama.ai Submission (`https://glama.ai/mcp/servers`)
- **Server Name:** `apify-ats-jobs-extractor`
- **Category:** `Jobs / Recruiting / B2B Intelligence / Web APIs`
- **Short Description (160 chars):**
  Extract normalized, MCP-ready job postings directly from Greenhouse, Lever, Ashby, Workable, SmartRecruiters & Recruitee APIs or any company careers URL.
- **Tags:** `mcp`, `apify`, `jobs`, `ats`, `greenhouse`, `lever`, `ashby`, `hiring-signals`, `recruiting`
- **Connection Config (Remote Streamable HTTP / SSE via Apify MCP):**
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

---

## 2. Smithery.ai Submission (`https://smithery.ai`)
- **Title:** ATS Career Site Jobs API
- **Repository URL:** `https://github.com/tikzyre8-cmyk/ats-jobs-extractor`
- **Summary:**
  Zero-proxy HTTP-first MCP tool for querying live company career boards across 6 major ATS platforms (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee) with automatic ATS discovery, salary parsing, and workplace classification.

---

## 3. Awesome-MCP GitHub PR Entry (for `punkpeye/awesome-mcp-servers` & `appcypher/awesome-mcp-servers`)
```markdown
- [ATS Career Site Jobs API](https://apify.com/deliberate_gratitude_shj/ats-jobs-extractor) - Extract structured job postings with parsed salaries and remote status directly from Greenhouse, Lever, Ashby, Workable, SmartRecruiters, and Recruitee via Apify MCP.
```
