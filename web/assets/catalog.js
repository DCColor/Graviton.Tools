// The product catalog: the one place for product names, prices, Paddle price IDs,
// icons, download platforms and whether a product is sold in the cart. Edit here only.
//
// Read by:
//   web/assets/cart.js          floating cart, drawer, /buy, data-catalog-price fills
//   web/index.html              product panels: Buy and the trial download form
//   web/assets/trial.js         trial download form, on the homepage and product pages
//   functions/api/download.js   validates trial download requests
//   scripts/check-prices.mjs    checks the static fallback prices in the HTML
//
// Slugs match releases.graviton.tools. Platforms are the releases platform keys.
// Every product is Apple Silicon only (Graviton-Releases/docs/ROSTER.md:135):
// never add mac-x64.
//
// Scope is not in the catalog: it is a subscription sold inside its own app.

// Launch switch for the cart. false: every public page looks and behaves as it did
// before the cart existed (no floating cart, no Buy buttons, no Paddle.js), and /buy
// still sells and still pays invoices. true: the cart appears on every page.
export const SALES_LIVE = false;

// Paddle live, publishable client-side token (live_…). Never a secret API key.
export const PADDLE_CLIENT_TOKEN = "live_2d768c7237f781423610d56fac5";

// Seats per cart line. More than this goes to support (the cart says so).
export const MAX_QTY = 10;

// In tier order; /buy lists products in this order.
// price: USD, whole number. priceId: the LIVE Paddle price ID (sandbox IDs differ).
// buyable: shown in the cart and on /buy (and Buy buttons, once SALES_LIVE is true).
// downloadable: shows the email-gated trial download form for this product, on the
//   homepage panel and its product page. Independent of buyable. Turning it on:
//   docs/DOWNLOADS.md.
export const CATALOG = {
  manifold:   { name: "Manifold",   price: 139, priceId: "pri_01kxa4vcrcmdzkagbsv7rskn61", icon: "assets/manifold-128.png",       buyable: true, downloadable: false, platforms: ["mac-arm64"] },
  flip:       { name: "Flip",       price: 99,  priceId: "pri_01kxa4wktcej2s5dh5d10984hb", icon: "assets/flipicon_128x128.png",   buyable: true, downloadable: false, platforms: ["mac-arm64", "windows-x64"] },
  gradeshare: { name: "GradeShare", price: 59,  priceId: "pri_01kxa4rpb8x6v3prsfmpa9b0za", icon: "assets/gradeshare_128x128.png", buyable: true, downloadable: false, platforms: ["mac-arm64", "windows-x64"] },
  index:      { name: "Index",      price: 29,  priceId: "pri_01m1cczd514kkb4rpwhde90key", icon: "assets/indexicon_128x128.png",  buyable: true, downloadable: false, platforms: ["mac-arm64", "windows-x64"] },
  scaffold:   { name: "Scaffold",   price: 29,  priceId: "pri_01kxa4tenn89ckm9m51yjfmrsx", icon: "assets/scaffold_128x128.png",   buyable: true, downloadable: false, platforms: ["mac-arm64", "windows-x64"] },
};

// "$139". Used for every displayed price, and by scripts/check-prices.mjs.
export function formatPrice(n) {
  return "$" + n.toLocaleString("en-US");
}

export const PLATFORM_LABELS = {
  "mac-arm64": "Mac (Apple Silicon)",
  "windows-x64": "Windows",
};

// Hosts that count as production: the real Turnstile site key is used there,
// and opt-ins are posted to Tuesday only from there.
export const PRODUCTION_HOSTS = ["graviton.tools", "www.graviton.tools"];

// Turnstile site key (public, safe to commit). Used on PRODUCTION_HOSTS only.
// Its secret is the production TURNSTILE_SECRET_KEY Pages secret.
export const TURNSTILE_SITE_KEY = "0x4AAAAAAGk21bFmMF3-vusxCw8F5u0iIXM";

// Cloudflare's published always-pass test site key. Used on every other host
// (localhost, *.pages.dev previews), which are paired with the test secret.
export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";
