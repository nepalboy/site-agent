# site-agent — live content-search agent for nepaliboy.com

Visitors ask a question; they get an AI answer on top, with ranked
search results below. Built Dec 31, 2026.

## Architecture

```
nepaliboy.com search box
        │  POST /ask {question}
        ▼
Cloudflare Worker (src/worker.js)   ← GEMINI_API_KEY secret lives here
        │  keyword search over index.json, then Gemini answers
        │  using ONLY matched site content, with [1] [2] citations
        ▼
{ answer, results[] }  →  embed.js panel on the site
```

- `scripts/build-index.mjs` — builds `public/index.json` from
  nepalboy/myworld `src/data/projects.ts`
- `.github/workflows/build-index.yml` — rebuilds the index daily
- `src/worker.js` — the live agent (Cloudflare Worker, free tier)
- `public/embed.js` — drop-in widget for nepaliboy.com

## Deploy (one time)

1. Create GitHub repo `nepalboy/site-agent` (public), push this folder.
2. Free Cloudflare account → Workers → create Worker from this repo,
   or locally: `npx wrangler deploy`
3. Set the secret (never commit the key):
   `npx wrangler secret put GEMINI_API_KEY`
4. Note the Worker URL, e.g. `https://site-agent.<account>.workers.dev`
5. In myworld `index.html`, add before `</body>`:
   `<script src="https://cdn.jsdelivr.net/gh/nepalboy/site-agent@main/public/embed.js" data-endpoint="https://site-agent.<account>.workers.dev/ask" defer></script>`
   and call `askSiteAgent(question)` from the search UI
   (e.g. an "Ask AI" button / Enter key in SiteSearch).
6. Optional custom domain: add DNS CNAME `agents` →
   `<account>.workers.dev` route in Cloudflare, or serve embed.js
   from GitHub Pages at agents.nepaliboy.com.

## Safety

- Gemini key only in Worker secrets; CORS locked to nepaliboy.com
- Answers grounded only in indexed site content, with citations
- Question length capped at 500 chars
