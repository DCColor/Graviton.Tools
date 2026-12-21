# Graviton-Tools: rules for this repo

Site for graviton.tools on Cloudflare Pages. Read README.md for layout and deploy commands.

## Permanent URLs

- **https://graviton.tools/buy must always open the purchase flow.** Every license email
  the license server sends links to it, and those emails can't be recalled. Today it is
  `web/buy.html`, the full-page cart (same `cart.js` and storage as the drawer). It must
  work whatever `SALES_LIVE` says, and keep `?_ptxn=` invoice payments working. If the
  store moves or is rebuilt, `/buy` must still open the purchase flow: render it, open
  the cart on load, or redirect to it.
  Never delete, rename or 404 it, and never let it fall through to the homepage.

## Catalog, prices and the cart

- **Prices and Paddle price IDs live only in `web/assets/catalog.js`.** So do the Paddle
  client token and `SALES_LIVE`. Never write a `pri_` ID or the token anywhere else.
- Page price text is a static fallback inside a `data-catalog-price="<slug>"` element
  (or `DATA.price` in `web/index.html`), replaced at runtime from the catalog. When a
  price changes, change the catalog and the fallbacks, then run the check below.
- Run `node scripts/check-prices.mjs` before every deploy. It fails on any fallback that
  doesn't match the catalog and on any price ID or token outside it.
- Scope is not in the catalog or the cart: it sells inside its own app.
- `SALES_LIVE = false`: every page looks and behaves as it did before the cart (no
  floating cart, no Buy buttons, no Paddle.js), and `/buy` still sells. Flip it to `true`
  in the catalog to launch the cart. Launch copy swaps via `data-sales-live-text`;
  launch-only Buy buttons are hidden with `data-sales-buy="<slug>"` and shown by cart.js.
- `buyable` and `downloadable` are both catalog flags, and independent: Buy needs
  `buyable` and `SALES_LIVE`, the trial form needs `downloadable`.
- The cart stores only `[{slug, qty}]` under `gt-cart`, qty 1–10. Don't add names,
  prices or price IDs to storage. Don't call `Paddle.Environment.set()`: production is
  the default.

## Product pages

- One template, `web/_template/product.html`, and one rule book,
  docs/product-page-template.md. Read it before adding or changing a page in `web/apps/`.
- A new app page ships with `noindex` and is linked from nowhere until that app launches.
  Never link or index `web/_template/`.
- The global nav and footer come from `web/assets/site-chrome.js` on the homepage, 404
  and product pages. Edit them there, not in a page.
- Don't remove the `302 /` short-link rules in `web/_redirects` except to replace them at
  launch: shipped apps link to those paths.

## Deploying

- Run `node scripts/check-prices.mjs` first; don't deploy if it fails.
- Run every `wrangler pages deploy` from the repo root. wrangler picks up `functions/`
  and `wrangler.toml` from the directory you run it in. From anywhere else, the site
  ships without `/api/download` and without its D1 bindings.
- The D1 `database_id` values in `wrangler.toml` must be real before deploying, to
  staging or production. Placeholders (`REPLACE_WITH_…`) make every deploy fail.
- `wrangler.toml` is the source of truth for the Pages project's bindings. Add bindings
  there, not in the dashboard. Preview (top level, which includes staging) and
  `[env.production]` each name their own D1, so staging never writes to production data.

## Trial downloads

- One product list, the catalog `web/assets/catalog.js`, used by the page, the cart and
  `functions/api/download.js`. Mac is Apple Silicon only: never add `mac-x64`.
- A product shows the download form only when its catalog entry has
  `downloadable: true`. Setup, reporting and turning products on: docs/DOWNLOADS.md.
- Store only the columns in `migrations/0001_downloads.sql`: no IP address and no user
  agent. Never log an email address.
