#!/usr/bin/env node
// Checks the static price text in the HTML against web/assets/catalog.js.
//
//   node scripts/check-prices.mjs
//
// Prices and Paddle price IDs live only in the catalog. The pages carry a static
// fallback (shown until cart.js replaces it), which must match. Reports:
//   - a data-catalog-price element whose text isn't the catalog price, or whose slug
//     isn't in the catalog                    (index.html, pricing.html, buy.html)
//   - a DATA.price in index.html that doesn't match its catalog entry
//   - a Paddle price ID (pri_…) or client token (live_…) anywhere in web/ or functions/
//     outside catalog.js
// Exits 1 on any mismatch. Run it before every deploy. No dependencies.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG_PATH = join(ROOT, "web/assets/catalog.js");
const PAGES = ["web/index.html", "web/pricing.html", "web/buy.html"];

const { CATALOG, formatPrice } = await import(pathToFileURL(CATALOG_PATH).href);

const problems = [];
let checked = 0;

const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const expected = slug => formatPrice(CATALOG[slug].price);

// 1. data-catalog-price fallbacks. Text is the element's direct text content (no markup
//    inside these elements). Attribute values built at runtime (index.html's panel,
//    `data-catalog-price="'+id+'"`) are not literal slugs and are skipped.
for (const page of PAGES) {
  const html = readFileSync(join(ROOT, page), "utf8");
  const re = /<([a-z]+)\b[^>]*\bdata-catalog-price="([^"]*)"[^>]*>([^<]*)<\/\1>/g;
  for (const m of html.matchAll(re)) {
    const [, , slug, text] = m;
    const at = `${page}:${lineOf(html, m.index)}`;
    if (!/^[a-z0-9-]+$/.test(slug)) continue;
    checked++;
    if (!Object.hasOwn(CATALOG, slug)) {
      problems.push(`${at}  data-catalog-price="${slug}": no such product in the catalog`);
    } else if (text.trim() !== expected(slug)) {
      problems.push(`${at}  ${slug}: fallback "${text.trim()}", catalog ${expected(slug)}`);
    }
  }
}

// 2. DATA.price in index.html, for products that are in the catalog.
{
  const page = "web/index.html";
  const html = readFileSync(join(ROOT, page), "utf8");
  const start = html.indexOf("var DATA={");
  const end = html.indexOf("var FREE={", start);
  if (start < 0 || end < 0) {
    problems.push(`${page}  couldn't find the DATA block (var DATA={ … var FREE={)`);
  } else {
    const block = html.slice(start, end);
    const seen = new Set();
    for (const m of block.matchAll(/^\s*([a-z0-9]+):\{name:"[^"]*".*?\bprice:(["'])(.*?)\2/gm)) {
      const [, slug, , price] = m;
      if (!Object.hasOwn(CATALOG, slug)) continue;
      seen.add(slug);
      checked++;
      if (price !== expected(slug)) {
        problems.push(`${page}:${lineOf(html, start + m.index)}  DATA.${slug}.price "${price}", catalog ${expected(slug)}`);
      }
    }
    for (const slug of Object.keys(CATALOG)) {
      if (!seen.has(slug)) problems.push(`${page}  DATA has no price for catalog product "${slug}"`);
    }
  }
}

// 3. Price IDs and the client token belong only in the catalog.
function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(html|js|mjs)$/.test(name)) yield p;
  }
}
for (const dir of ["web", "functions"]) {
  for (const file of files(join(ROOT, dir))) {
    if (file === CATALOG_PATH) continue;
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/\b(pri_[a-z0-9]{20,}|live_[a-f0-9]{20,})\b/g)) {
      const kind = m[1].startsWith("pri_") ? "Paddle price ID" : "Paddle client token";
      problems.push(`${relative(ROOT, file)}:${lineOf(text, m.index)}  ${kind} outside catalog.js`);
    }
  }
}

if (problems.length) {
  console.error(`check-prices: ${problems.length} problem(s)\n` + problems.map(p => "  " + p).join("\n"));
  process.exit(1);
}
console.log(`check-prices: OK (${checked} prices match web/assets/catalog.js; no price IDs or tokens outside it)`);
