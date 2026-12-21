# Graviton-Tools

Static site for **graviton.tools** — post-production workflow tools.
Hosted on Cloudflare Pages, deployed via Wrangler. An Amigo Media brand.

---

## Folder structure

```
Graviton-Tools/
├─ web/         ← THE LIVE SITE. Only this folder is deployed to production.
│   ├─ index.html, about.html, privacy.html, terms.html, refund.html, 404.html
│   ├─ _redirects, _headers   Cloudflare Pages redirects and headers
│   ├─ assets/      icons + screenshots used on the pages
│   │   ├─ catalog.js     THE product catalog: prices, Paddle price IDs, SALES_LIVE,
│   │   │                 buyable, downloadable
│   │   ├─ cart.js        floating cart + drawer on every page; /buy is the full-page cart
│   │   ├─ trial.js       trial download form (homepage panel + product pages)
│   │   ├─ site-chrome.js global nav + footer, one source
│   │   ├─ product.css, lightbox.js   product pages
│   │   └─ apps/<slug>/   product page screenshots (WebP)
│   ├─ apps/        product pages, /apps/<slug> (docs/product-page-template.md)
│   ├─ _template/   product page template: copied, never linked, noindex
│   └─ calc/        BUILT output of the Duration Calculator (see note below)
├─ redesign/    ← New HTML for the site rebuild. Staging sandbox.
├─ scripts/     ← Repo checks. check-prices.mjs: run before every deploy.
├─ functions/   ← Pages Functions (server side of the site). Deployed WITH the site.
│   └─ api/download.js   trial-download endpoint (docs/DOWNLOADS.md)
├─ migrations/  ← D1 schema for the downloads database.
├─ wrangler.toml ← Pages config: D1 bindings for preview and production.
├─ worker/      ← Live Cloudflare Worker (form capture). Deployed separately.
├─ calc/        ← SOURCE for the Duration Calculator. Build output → web/calc/.
└─ source/      ← PSDs, .xlsx, raw artwork. NEVER deployed.
```

**Golden rule:** only `web/` (production) and `redesign/` (staging) are ever
deployed as the site. Everything else is source — keep it out of the deploy folder.

---

## Deploy commands

Run from the repo root (`Graviton-Tools/`), always. wrangler looks for `functions/`
and `wrangler.toml` in the directory you run it from. A deploy run from anywhere else
ships the pages without `/api/download` and without the D1 bindings.

The D1 database IDs in `wrangler.toml` must be real before any deploy, staging
included. While they are `REPLACE_WITH_…` placeholders, every deploy fails.
Setup steps: [docs/DOWNLOADS.md](docs/DOWNLOADS.md).

Check prices first. It fails if any price text on the pages doesn't match
`web/assets/catalog.js`, or if a Paddle price ID or token appears outside it:

```bash
node scripts/check-prices.mjs
```

```bash
# STAGING — preview the redesign at staging.graviton-tools.pages.dev
wrangler pages deploy redesign --project-name graviton-tools --branch staging

# PRODUCTION — publish the live site at graviton.tools
wrangler pages deploy web --project-name graviton-tools --branch main
```

How it works: the **folder** decides *which files* ship; the **`--branch`** flag
decides *which environment*. `--branch main` = production (main is the Pages production
branch and must be passed explicitly: omitting `--branch` produced preview-only deploys
in Oct 2026). `--branch staging` = an isolated
preview with a stable URL that never changes as you redeploy. Production is never
touched by a staging deploy. The same goes for data: preview deployments, staging
included, bind the `graviton-downloads-preview` D1, and only production binds
`graviton-downloads` (`wrangler.toml`).

---

## The rebuild plan (two phases)

1. **Now:** build the new pages in `redesign/`. Deploy it **only** to `--branch staging`.
   Keep shipping the current live site from `web/` as normal.
2. **When the redesign is done:** migrate every page (and `calc/` output) into `web/`,
   then deploy `web/` to production once. From then on `web/` is the single source of
   truth and `redesign/` can be retired.

---

## Redesign status & conventions

**Shared stylesheet.** `redesign/styles.css` is the single source of truth for
design tokens, nav, and footer. New content pages (about / privacy / terms /
refund) link it. `index.html` and `gradeshare.html` still carry their styles
**inline** for now — left as-is to avoid breaking the working staging pages.
*Later (careful, separate pass):* migrate index + gradeshare onto `styles.css`
and delete their inline duplicates so everything shares one stylesheet.

**Hero copy (locked):**
- Headline: `The work around the work` with **handled** on its own line in the
  gradient (`.grad`). No em dash, no period.
- Subhead: *We make the tools for the tedious side of running a post business —
  structure, metadata, paperwork, promotion.*

**Done so far:** clean folder structure; staging workflow; all 8 real app icons
(no tile frame — icons sit on their own); homepage launcher cards; GradeShare
product page; locked hero copy.

**Open items before the full build:**
- Scaffold product copy — not written yet (workbook row is blank/yellow).
- Flip price — site shows **$39**, notes say **$49**. Decide.
- Restyle + link about / privacy / terms / refund (prompt ready; do in redesign/).
- Scope icon: kept as logomark on tile, by choice. Optional: make a true square
  icon later for favicon / dock use.

---

## Notes & gotchas

- **Staging forms hit production.** The form-capture Worker is not environment-aware,
  so a waitlist/contact submission on the staging site writes to the real Tuesday board
  and sends real Resend emails. Don't submit forms during a staging design pass.
- **Duration Calculator.** It launches from the site, so its *built* output must live
  inside the deployed folder at the path the link expects (e.g. `web/calc/`). The raw
  source stays in `calc/` and is never deployed. When `web/` is rebuilt, bring the
  calc output along.
- **Stale Worker secrets = silent 500s.** If the form starts failing, check the Worker
  logs, then re-run `wrangler secret put TUESDAY_HOOK_URL` (and/or `RESEND_API_KEY`)
  from `worker/`.
- **Routing.** Avoid a subfolder `index.html` whose name collides with a root-level
  page (caused a past routing conflict). Keep page names distinct. Pages treats any file
  or folder named `index` as a folder index, which is why the Index app's page is
  `apps/index-app.html` (docs/product-page-template.md).
- **404s.** Unknown paths return `web/404.html` with status 404. Before it existed they
  returned the homepage with a 200, so links shipped in apps relied on that: their short
  forms (`/flip`, `/scaffold`, …) are kept alive by rules in `web/_redirects`.
- **Product pages** live one folder down, at `/apps/<slug>`: use root-absolute paths
  (`/assets/…`). Rules and launch checklist: docs/product-page-template.md.

---

## Quick reference

**Brand tokens**
- Accent red: `rgb(230,5,1)` / `#e60501`
- Background: `#080808` · surfaces: `#0d0d0d` / `#121212` / `#181818`
- Headline gradient (warm): `linear-gradient(100deg,#ffab3d,#ff3b22,#e60501,#ff2e6e)`
- Fonts: Space Grotesk (display), IBM Plex Mono (labels), IBM Plex Sans (body)

**Backend**
- Worker: `toolslaunchcapture.robbie-588.workers.dev` → Tuesday (waitlist) + Resend
  (contact form). Source in `worker/` (`worker/src/index.js`, `worker/wrangler.toml`);
  deploy with `cd worker && wrangler deploy`. Logs are enabled via `[observability]`.
- Tuesday board: "Graviton Signups" · one upsert hook, matched on Email · fields sent:
  `First Name`, `Email`, `Sign Up Date` (YYYY-MM-DD, America/New_York)
- Secrets (set via `wrangler secret put`): `TUESDAY_HOOK_URL`, `RESEND_API_KEY`
- Payments: Paddle (Merchant of Record). Overlay checkout from the site cart
  (`web/assets/cart.js`); `/buy` is the full-page cart and the Paddle default payment link
  (`?_ptxn=` invoices). Prices, live `pri_` IDs and the client token: `web/assets/catalog.js`
  only.
- Launching the cart: set `SALES_LIVE = true` in `web/assets/catalog.js`, run the price
  check, deploy. While it is `false` the pages look exactly as before the cart, and `/buy`
  still sells. The pricing page's launch copy is in `data-sales-live-text` attributes.
- Trial downloads: Pages Function `functions/api/download.js` → D1 `graviton-downloads`
  (preview: `graviton-downloads-preview`), with opt-ins also sent to Tuesday. Pages secrets
  (set via `wrangler pages secret put`): `TURNSTILE_SECRET_KEY`, `TUESDAY_HOOK_URL`.
  See [docs/DOWNLOADS.md](docs/DOWNLOADS.md).

**Content source**
- `source/graviton-content.xlsx` — products, feature sections, screenshot shoot list,
  and the component vocabulary the pages are built from.
