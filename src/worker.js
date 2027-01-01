// nepaliboy.com live content-search agent (Cloudflare Worker).
// POST /ask  { "question": "..." }
//   -> { answer, results: [{title, description, url}] }
// Secrets: GEMINI_API_KEY (wrangler secret put GEMINI_API_KEY)
// Vars:    INDEX_URL (public/index.json on GitHub Pages or raw)

const MODEL = "gemini-3.5-flash-lite";
const ALLOWED_ORIGINS = [
  "https://www.nepaliboy.com",
  "https://nepaliboy.com",
  "https://www.medicsec.com",
  "https://medicsec.com",
];

const SITES = {
  nepaliboy: {
    indexVar: "INDEX_URL",
    persona:
      "You are Everest, Ravi Dhungel's Muse AI agent, answering on nepaliboy.com, his personal site.",
  },
  medicsec: {
    indexVar: "INDEX_URL_MEDICSEC",
    persona:
      "You are Everest, Ravi Dhungel's Muse AI agent, answering on medicsec.com, his medical-device cybersecurity and safety site. Be precise about FDA, eSTAR, ISO 14971, IEC 62304 terminology.",
  },
};

const indexCache = {};

async function loadIndex(env, site) {
  const cached = indexCache[site];
  if (cached && Date.now() - cached.at < 10 * 60 * 1000 && cached.items.length)
    return cached.items;
  const res = await fetch(env[SITES[site].indexVar]);
  const data = await res.json();
  indexCache[site] = { at: Date.now(), items: data.items || [] };
  return indexCache[site].items;
}

function score(item, terms) {
  const title = item.title.toLowerCase();
  const hay = `${title} ${item.description} ${item.tags.join(" ")}`.toLowerCase();
  let s = 0;
  for (const t of terms) {
    if (title.includes(t)) s += 5;
    if (item.tags.some((tag) => tag.toLowerCase().includes(t))) s += 3;
    if (hay.includes(t)) s += 1;
  }
  return s;
}

function search(items, question, limit = 6) {
  const terms = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return items
    .map((item) => ({ item, s: score(item, terms) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((r) => r.item);
}

async function askGemini(env, site, question, results) {
  const context = results
    .map(
      (r, i) =>
        `[${i + 1}] ${r.title}\n${r.description}\nURL: ${r.url}`
    )
    .join("\n\n");
  const prompt =
    SITES[site].persona +
    " Answer the visitor's question using ONLY the " +
    "site content below. Be brief (2-4 sentences), friendly, and " +
    "cite sources as [1], [2]. If the content does not answer it, " +
    "say so honestly and suggest the closest link.\n\n" +
    `SITE CONTENT:\n${context}\n\nQUESTION: ${question}`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    }
  );
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = await res.json();
  return (
    data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ||
    "I could not generate an answer right now."
  );
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin)
        ? origin
        : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS")
      return new Response(null, { headers: cors });
    const url = new URL(request.url);
    if (url.pathname !== "/ask" || request.method !== "POST")
      return new Response("site-agent: POST /ask", { headers: cors });

    try {
      const { question, site: siteParam } = await request.json();
      const site = SITES[siteParam] ? siteParam : "nepaliboy";
      if (!question || question.length > 500)
        return Response.json({ error: "bad question" }, { status: 400, headers: cors });
      const items = await loadIndex(env, site);
      const results = search(items, question);
      const answer = results.length
        ? await askGemini(env, site, question, results)
        : "I could not find anything on the site about that. Try different words, or browse the projects on the homepage.";
      return Response.json(
        {
          answer,
          results: results.map(({ title, description, url }) => ({
            title,
            description,
            url,
          })),
        },
        { headers: cors }
      );
    } catch (err) {
      return Response.json(
        { error: String(err) },
        { status: 500, headers: cors }
      );
    }
  },
};
