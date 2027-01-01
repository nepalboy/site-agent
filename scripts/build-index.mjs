// Builds public/index.json from nepaliboy.com content (myworld repo).
// Run locally:  node scripts/build-index.mjs [path-to-projects.ts]
// In CI it fetches projects.ts from GitHub raw.
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";

const RAW =
  "https://raw.githubusercontent.com/nepalboy/myworld/main/src/data/projects.ts";

let source;
if (process.argv[2]) {
  source = readFileSync(process.argv[2], "utf8");
} else {
  const res = await fetch(RAW);
  if (!res.ok) throw new Error(`fetch projects.ts: ${res.status}`);
  source = await res.text();
}

// Extract object literals with title/description/tags/url.
const items = [];
const blockRe = /\{\s*title:\s*(['"`])((?:\\.|(?!\1)[\s\S])*?)\1([\s\S]*?)\n\s*\},/g;
let m;
while ((m = blockRe.exec(source)) !== null) {
  const title = m[2].replace(/\\'/g, "'");
  const rest = m[3];
  const desc = rest.match(/description:\s*(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/);
  const url = rest.match(/url:\s*(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/);
  const tags = rest.match(/tags:\s*\[([^\]]*)\]/);
  if (!url) continue;
  let href = url[2];
  if (href.startsWith("#/") || href.startsWith("/"))
    href = "https://www.nepaliboy.com/" + href.replace(/^\//, "");
  // Hike difficulty/info, so "medium" / "medium hikes" find medium hikes.
  const hike = rest.match(
    /hikeInfo:\s*\{\s*difficulty:\s*["'](Low|Medium|High)["'](?:,\s*expectedTime:\s*["']([^"']*)["'])?(?:,\s*parking:\s*["']([^"']*)["'])?(?:,\s*distance:\s*["']([^"']*)["'])?(?:,\s*elevationGain:\s*["']([^"']*)["'])?/
  );
  const hikeTags = hike
    ? [
        hike[1].toLowerCase(),
        `${hike[1].toLowerCase()} difficulty`,
        `${hike[1].toLowerCase()} hike`,
        `${hike[1].toLowerCase()} hikes`,
        "hike",
        "hikes",
        "hiking",
        "difficulty",
      ]
    : [];
  const hikeText = hike
    ? ` Difficulty: ${hike[1]}. Expected time: ${hike[2] || ""}. Parking: ${hike[3] || ""}. Distance: ${hike[4] || ""}. Elevation: ${hike[5] || ""}.`
    : "";
  items.push({
    title,
    description:
      (desc ? desc[2].replace(/\s+/g, " ").trim() : "") + hikeText,
    tags: [
      ...(tags ? [...tags[1].matchAll(/'([^']+)'/g)].map((t) => t[1]) : []),
      ...hikeTags,
    ],
    url: href,
  });
}

// Dedupe by url, keep first.
const seen = new Set();
const index = items.filter((i) => !seen.has(i.url) && seen.add(i.url));

mkdirSync("public", { recursive: true });
writeFileSync(
  "public/index.json",
  JSON.stringify({ built_at: new Date().toISOString(), items: index }, null, 2)
);
console.log(`index.json: ${index.length} items`);
