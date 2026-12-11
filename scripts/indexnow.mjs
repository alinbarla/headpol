// Tell Bing (and the other IndexNow engines) about every URL in the live
// sitemap. ChatGPT search and Copilot answer from Bing's index, and ChatGPT
// is the referral source that books best (sales loop run 5, 2026-12-11).
//
// The key is public by design: IndexNow verifies it by fetching
// https://stralkastarpolering.se/<key>.txt (public/<key>.txt).
//
// Usage: node scripts/indexnow.mjs            (all sitemap URLs)
//        node scripts/indexnow.mjs /priser /ppf (only these paths)

const HOST = "stralkastarpolering.se";
const KEY = "6ff4f895d25dcea003693d415c78c3b4";
const ORIGIN = `https://${HOST}`;

async function sitemapUrls() {
  const res = await fetch(`${ORIGIN}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

const paths = process.argv.slice(2);
const urlList = paths.length
  ? paths.map((p) => new URL(p, ORIGIN).toString())
  : await sitemapUrls();

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${ORIGIN}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URLs`);
if (res.status >= 400) {
  console.log(await res.text());
  process.exitCode = 1;
}
