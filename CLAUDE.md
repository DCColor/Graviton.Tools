# Graviton-Tools: rules for this repo

Site for graviton.tools on Cloudflare Pages. Read README.md for layout and deploy commands.

## Permanent URLs

- **https://graviton.tools/buy must always open the purchase flow.** Every license email
  the license server sends links to it, and those emails can't be recalled. Today it is
  `web/buy.html`. If the store becomes a floating cart, moves, or is rebuilt, `/buy` must
  still open the purchase flow: render it, open the cart on load, or redirect to it.
  Never delete, rename or 404 it, and never let it fall through to the homepage.

## Deploying

- Run every `wrangler pages deploy` from the repo root. wrangler picks up `functions/`
  and `wrangler.toml` from the directory you run it in. From anywhere else, the site
  ships without `/api/download` and without its D1 bindings.
- The D1 `database_id` values in `wrangler.toml` must be real before deploying, to
  staging or production. Placeholders (`REPLACE_WITH_…`) make every deploy fail.
- `wrangler.toml` is the source of truth for the Pages project's bindings. Add bindings
  there, not in the dashboard. Preview (top level, which includes staging) and
  `[env.production]` each name their own D1, so staging never writes to production data.

## Trial downloads

- One product list, `web/assets/downloads.js`, used by both the page and
  `functions/api/download.js`. Mac is Apple Silicon only: never add `mac-x64`.
- A product shows the download form only when its `DATA` entry in `web/index.html` has
  `downloadable:true`. Setup, reporting and turning products on: docs/DOWNLOADS.md.
- Store only the columns in `migrations/0001_downloads.sql`: no IP address and no user
  agent. Never log an email address.
