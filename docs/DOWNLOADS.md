# Trial downloads

A visitor enters an email to download a trial. We record the email, product and
platform in D1, then 303-redirect to `https://releases.graviton.tools/<slug>/<platform>`.
Trials are gated inside the apps: no license key, and the license server is not involved.

| Piece | Where |
|---|---|
| Product list, platforms, `downloadable` flag, Turnstile keys | `web/assets/catalog.js` (the product catalog, shared by page and server) |
| Form, its styles and Turnstile | `web/assets/trial.js` (one copy, used by the homepage panel and product pages) |
| Homepage panel wiring | `web/index.html` (`#dlForm`, `showDownloadForm`) |
| Product page hook | `<form class="dl-form" data-trial="<slug>" hidden></form>` (docs/product-page-template.md) |
| Endpoint `POST /api/download` | `functions/api/download.js` (Pages Function) |
| Table | `migrations/0001_downloads.sql` |
| Bindings | `wrangler.toml` (repo root) |
| Monthly email retention | `worker/src/index.js` `scheduled()`, cron in `worker/wrangler.toml` |

## How it behaves

- **Validation:** email is trimmed and lowercased, the same as the license server's
  `normalizeEmail`, then checked for basic format and a maximum of 254 characters. The
  product must be in `CATALOG` with `downloadable: true`, the platform must be one of
  its platforms, and the Turnstile token must verify. Bad input gets a 400 page, a failed Turnstile check a 403. A missing secret,
  or siteverify being unreachable, gets a 503.
- **Storage:** one row per download, so repeat downloads are counted. Columns: email,
  product, platform, marketing_opt_in, ref, created_at (UTC). No IP address and no user
  agent. Emails are kept for 12 months (see "Retention and deletion").
- **Never blocks a download:** if the D1 insert fails, the failure is logged and the
  visitor is still redirected.
- **`ref`:** taken from `?ref=` on the page URL. It must be 1–64 characters of
  `A-Z a-z 0-9 _ -`, otherwise it's stored as null.
- **Opt-ins:** when the box is ticked and the host is `graviton.tools` or
  `www.graviton.tools`, the Function also POSTs to `TUESDAY_HOOK_URL`, after the redirect
  has been sent (`waitUntil`). It sends only these three fields:
  `{"Email", "Product" (display name), "Download Opt-In Date" (YYYY-MM-DD, America/New_York)}`.
  It never sends First Name, Sign Up Date or Source, so waitlist values are kept. On
  failure only the HTTP status is logged. Preview and staging hosts never post. D1 is
  the source of truth.
- **Environments:** preview deployments, including staging, use the `DB` binding to
  `graviton-downloads-preview`. Production uses `graviton-downloads`. Staging never
  writes to the production database.
- **Turnstile:** production hosts use `TURNSTILE_SITE_KEY`. Every other host
  (localhost, `*.pages.dev`) uses Cloudflare's always-pass test site key, paired with
  the test secret in preview.

## Setup (one time, in this order)

Run every command from the repo root.

**1. Create both databases.** If wrangler offers to add them to the config, answer no.
Step 2 places them in the right environment.

```bash
wrangler d1 create graviton-downloads
wrangler d1 create graviton-downloads-preview
```

**2. Paste the IDs into `wrangler.toml`.**
- `graviton-downloads-preview` goes in the top-level `[[d1_databases]]`, replacing
  `REPLACE_WITH_PREVIEW_D1_ID`.
- `graviton-downloads` goes in `[[env.production.d1_databases]]`, replacing
  `REPLACE_WITH_PRODUCTION_D1_ID`.
- Commit the change. Every deploy fails until both IDs are real, including staging
  deploys.

**3. Apply the migration to both databases.**

```bash
wrangler d1 migrations apply graviton-downloads-preview --remote
wrangler d1 migrations apply graviton-downloads --remote --env production
```

**4. Set the secrets.** `pages secret put` targets production unless you pass `--env preview`.

```bash
# Production: the real Turnstile secret, and the same Tuesday hook URL as the waitlist Worker
wrangler pages secret put TURNSTILE_SECRET_KEY --project-name graviton-tools
wrangler pages secret put TUESDAY_HOOK_URL --project-name graviton-tools

# Preview: Cloudflare's always-pass test secret. Paste 1x0000000000000000000000000000000AA
wrangler pages secret put TURNSTILE_SECRET_KEY --project-name graviton-tools --env preview
```

Preview does not get `TUESDAY_HOOK_URL`. Preview hosts never post to Tuesday anyway.

**5. Deploy.** Nothing visible changes until a product is turned on (see below).

```bash
wrangler pages deploy web --project-name graviton-tools --branch main
```

## Turning a product on

1. In `web/assets/catalog.js`, set `downloadable: true` on that product's `CATALOG` entry.
2. Run `node scripts/check-prices.mjs`, then deploy `web/` to production, as in setup step 5.

The flag drives every trial form: the homepage panel and the product's page under
`/apps/`. To turn a product off, set it back to `false` and deploy again. A product
without the flag shows Coming soon / Notify me exactly as before, and no page loads the
Turnstile script for it.

`downloadable` is independent of `buyable`: Buy needs `buyable` and `SALES_LIVE`, the
trial form needs `downloadable`. Platforms come from the same entry: Manifold is Mac
only, and there is never a `mac-x64`. Intel Macs aren't supported
(Graviton-Releases/docs/ROSTER.md). Scope isn't in the catalog and has no trial download.

## Retention and deletion

- **Emails are kept for 12 months.** At 07:00 UTC on the 1st of every month, the
  `toolslaunchcapture` Worker's `scheduled()` handler replaces the email with `'[deleted]'`
  in every row created more than 12 months ago:
  `UPDATE downloads SET email = '[deleted]' WHERE created_at < <now minus 12 months> AND email != '[deleted]'`.
  It logs only the number of rows changed.
- **Everything else is kept indefinitely,** with no personal data: product, platform,
  date, ref and opt-in flag. Download counts, weekly trends and platform splits stay
  complete. Rows aren't deleted.
- **The cron only runs once the Worker is deployed** with its new `DOWNLOADS_DB` binding
  and trigger (`cd worker && wrangler deploy`). It acts on the production database only.
- **Deletion request:** normalize the address the same way as the site (trim, then
  lowercase), then run:

  ```bash
  wrangler d1 execute graviton-downloads --remote --env production --command "UPDATE downloads SET email = '[deleted]' WHERE email = '<normalized email>'"
  ```

  Opt-ins are also in Tuesday (Graviton Signups board), which this table's retention
  doesn't cover. For a deletion request, remove the person there too.

The reporting queries below don't count `'[deleted]'` as an email.

## Reporting

These all read production. For staging data, use `graviton-downloads-preview` and drop
`--env production`. Dates are UTC, and weeks start on Monday. Add `--json > file.json`
to export.

**Downloads per product, last 7 and 30 days**

```bash
wrangler d1 execute graviton-downloads --remote --env production --command "SELECT product, SUM(created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-7 days')) AS last_7_days, SUM(created_at >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-30 days')) AS last_30_days FROM downloads GROUP BY product ORDER BY last_30_days DESC"
```

**Downloads per product per week**

```bash
wrangler d1 execute graviton-downloads --remote --env production --command "SELECT date(created_at,'weekday 0','-6 days') AS week_starting, product, COUNT(*) AS downloads FROM downloads GROUP BY week_starting, product ORDER BY week_starting DESC, downloads DESC"
```

**Unique emails per product**

```bash
wrangler d1 execute graviton-downloads --remote --env production --command "SELECT product, COUNT(DISTINCT NULLIF(email,'[deleted]')) AS unique_emails, COUNT(*) AS downloads FROM downloads GROUP BY product ORDER BY unique_emails DESC"
```

**Mac vs Windows per product**

```bash
wrangler d1 execute graviton-downloads --remote --env production --command "SELECT product, SUM(platform='mac-arm64') AS mac, SUM(platform='windows-x64') AS windows, COUNT(*) AS total FROM downloads GROUP BY product ORDER BY total DESC"
```

**Opted-in emails, for export**

The output contains customer emails. Write it outside the repo, so it can't be
committed, and don't paste it anywhere.

```bash
wrangler d1 execute graviton-downloads --remote --env production --json --command "SELECT email, MIN(created_at) AS first_opt_in, MAX(created_at) AS latest_opt_in, GROUP_CONCAT(DISTINCT product) AS products FROM downloads WHERE marketing_opt_in = 1 AND email != '[deleted]' GROUP BY email ORDER BY first_opt_in" > /path/outside/repo/opt-ins.json
```

**Top ref values**

```bash
wrangler d1 execute graviton-downloads --remote --env production --command "SELECT ref, COUNT(*) AS downloads, COUNT(DISTINCT NULLIF(email,'[deleted]')) AS unique_emails FROM downloads WHERE ref IS NOT NULL GROUP BY ref ORDER BY downloads DESC LIMIT 25"
```

## Local testing

```bash
printf 'TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA\n' > .dev.vars   # gitignored
wrangler d1 migrations apply graviton-downloads-preview --local
wrangler pages dev web
```

Use the Turnstile token `XXXX.DUMMY.TOKEN.XXXX` with curl. Cloudflare's always-fail
secret, `2x0000000000000000000000000000000AA`, exercises the 403 path. Local requests
never post to Tuesday because the host is localhost.
