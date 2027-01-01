// Builds public/index-medicsec.json from medicsec.com content.
// Local: node scripts/build-index-medicsec.mjs [path-to-content.ts]
// CI: fetches content.ts from GitHub raw.
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";

const RAW =
  "https://raw.githubusercontent.com/nepalboy/medicsec/main/src/data/content.ts";
let source;
if (process.argv[2]) source = readFileSync(process.argv[2], "utf8");
else {
  const res = await fetch(RAW);
  if (!res.ok) throw new Error(`fetch content.ts: ${res.status}`);
  source = await res.text();
}

const items = [];
// Articles: id/title/excerpt/tags
for (const m of source.matchAll(
  /id:\s*'([^']+)',\s*title:\s*'((?:\\'|[^'])*)',[\s\S]*?excerpt:\s*'((?:\\'|[^'])*)'([\s\S]*?)(?=\n    \{|\n\];)/g
)) {
  const tags = m[4].match(/tags:\s*\[([^\]]*)\]/);
  const ext = m[4].match(/externalUrl:\s*'([^']+)'/);
  items.push({
    title: m[2].replace(/\\'/g, "'"),
    description: m[3].replace(/\\'/g, "'"),
    tags: tags ? [...tags[1].matchAll(/'([^']+)'/g)].map((t) => t[1]) : [],
    url: ext ? (ext[1].startsWith('http') ? ext[1] : `https://www.medicsec.com${ext[1]}`) : `https://www.medicsec.com/#/articles/${m[1]}`,
  });
}
// Templates: { title: "...", link: "...", description?: "...", tags: [...] }
for (const m of source.matchAll(
  /\{ title: "([^"]+)", link: "([^"]+)"([^}]*)\}/g
)) {
  const desc = m[3].match(/description: "([^"]+)"/);
  const tags = m[3].match(/tags:\s*\[([^\]]*)\]/);
  items.push({
    title: m[1],
    description: desc ? desc[1] : "MedicSec eSTAR cybersecurity template.",
    tags: tags ? [...tags[1].matchAll(/'([^']+)'/g)].map((t) => t[1]) : [],
    url: `https://www.medicsec.com/#${m[2]}`,
  });
}

const seen = new Set();
const index = items.filter((i) => !seen.has(i.url) && seen.add(i.url));
mkdirSync("public", { recursive: true });
writeFileSync(
  "public/index-medicsec.json",
  JSON.stringify({ built_at: new Date().toISOString(), items: index }, null, 2)
);
console.log(`index-medicsec.json: ${index.length} items`);
