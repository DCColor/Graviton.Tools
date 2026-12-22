# Product pages

Every app gets one page on graviton.tools, built from one template. This document is
the whole set of rules: follow it without needing any other context.

| Piece | Where |
|---|---|
| Template (copy it, never link it) | `web/_template/product.html` |
| Styles | `web/assets/product.css` |
| Screenshot lightbox | `web/assets/lightbox.js` |
| Global nav and footer (one source) | `web/assets/site-chrome.js` |
| Buy buttons, prices, cart | `web/assets/cart.js` + `web/assets/catalog.js` |
| Trial download form | `web/assets/trial.js` (docs/DOWNLOADS.md) |
| Short links and redirects | `web/_redirects` |
| Screenshots | `web/assets/apps/<slug>/*.webp` |
| Price and placeholder check | `node scripts/check-prices.mjs` |

**Reference implementation:** Scope's sales page at tryscope.studio
(`~/Code/Scope/Scope/public/home.html`, design in `docs/design/sales-page-mockup.html`).
Scope keeps its own copy of the CSS and lightbox: its CSP allows only its own
stylesheets and scripts, so it can't load these files. When you change a shared pattern
here, decide whether Scope should get the same change, and make it there separately.

## URLs

- The page is `web/apps/<slug>.html` and is served at **`/apps/<slug>`**. Use the catalog
  slug (`manifold`, `flip`, `gradeshare`, `index`, `scaffold`), which is also the
  releases.graviton.tools slug.
- **Index is the exception.** Cloudflare Pages treats a file or folder named `index` as a
  folder's index page and sends `/apps/index` to `/apps/`. Its file is
  `web/apps/index-app.html`, served at `/apps/index` by this rewrite in `web/_redirects`:

  ```
  /apps/index   /apps/index-app  200
  ```

  Its canonical URL is still `https://graviton.tools/apps/index`. **`/apps/index/` (with
  the slash) is a 404, and that's accepted.** Pages' own "index" handling runs before
  `_redirects` and sends it to `/apps/`, which has no page, so a `/apps/index/` rule never
  fires. Don't add one, and link only the form without the slash.
- **Short alias:** `/<slug>` and `/<slug>/` 301 to `/apps/<slug>`, added at launch (below).
  Never for `index`: `/index` is the homepage (Pages sends it to `/`).
- **Shipped short links.** The Catch extension's footer (`/manifold`, `/flip`, `/gradeshare`,
  `/index`, `/scaffold`) and Manifold's "Get Flip" (`/flip`) already link to the short
  form. Until an app launches, its alias is a **302 to `/`** in `_redirects`. Browsers
  don't cache a 302, so the switch to a 301 at launch takes effect straight away. Don't
  delete those lines before launch: without them the links would 404. Index's Catch link
  (`/index`) stays on the homepage; point a future Catch release at `/apps/index`.
- **Scope** isn't sold here: `/scope` and `/scope/*` 301 to `https://tryscope.studio/`.
- Never add an `/api/*` rule, never redirect `/buy` (CLAUDE.md), and never name a page
  after an existing root page (`about`, `buy`, `pricing`, `privacy`, `refund`, `terms`).
- Unknown paths get `web/404.html` with status 404. Before it existed they quietly
  returned the homepage, so check links after any move.

## Paths inside a page

Every `href` and `src` is root-absolute: `/assets/…`, `/pricing`, `/#waitlist`. The page
is one folder down, so a relative `assets/x.png` resolves to `/apps/assets/x.png` and
404s. The nav and footer handle their own links.

## Launch state

A new app page ships **unlaunched**:

- `<meta name="robots" content="noindex">` stays in the head.
- Nothing links to it: not the homepage, the nav, the footer, other pages, the apps or
  Catch. People reach it only by typing the URL.
- The `/<slug>` aliases stay `302 /`.

### Launch checklist

1. The app is released and downloadable (or buyable) as intended: check `downloadable`,
   `buyable` and `SALES_LIVE` in `web/assets/catalog.js`.
2. Remove `<meta name="robots" content="noindex">` from `web/apps/<slug>.html`.
3. In `web/_redirects`, replace the app's two `302 /` lines with:
   ```
   /<slug>   /apps/<slug>  301
   /<slug>/  /apps/<slug>  301
   ```
4. On the homepage (`web/index.html`), link the app's panel to `/apps/<slug>`. The panel
   has no page link yet, so the first launch adds one: a `page` field in that product's
   `DATA` entry, rendered by `openApp` as a link in the panel. Get the wording and its
   look approved, and check the other panels render as before.
5. Run `node scripts/check-prices.mjs`.
6. Deploy to staging and run the "Before shipping" checklist below on
   `staging.graviton-tools.pages.dev`. Then deploy production.
7. After the production deploy, check that `https://graviton.tools/<slug>` returns 301
   to `/apps/<slug>`, and that the page source has no `noindex`.

## Prices, Buy and trial

- **Prices and price IDs come only from the catalog.** Never type a price, a `pri_` ID or
  the Paddle token in a page. Show a price as
  `<span data-catalog-price="<slug>">$29</span>`, where the text is the static fallback
  and must match the catalog (cart.js replaces it at runtime). The check fails on any `$`
  followed by a digit outside such an element, comments included.
- **Buy respects `SALES_LIVE`.** A Buy button ships hidden, with
  `data-sales-buy="<slug>"` and no `data-add-to-cart`. cart.js shows it and makes it add
  to the cart only when `SALES_LIVE` is true and the product is `buyable`.
- **Trial respects `downloadable`.** Put `<form class="dl-form" data-trial="<slug>" hidden></form>`
  where the form goes. trial.js fills and shows it only when the catalog entry has
  `downloadable: true`. Elements with `data-trial-show="<slug>"` (hidden in the HTML)
  appear with it.
- **Coming soon / Notify me** goes in elements with `data-soon="<slug>"`. trial.js hides
  them once the product can be downloaded or bought. Notify me links to `/#waitlist`
  (the homepage waitlist form). Don't build a second waitlist form.
- Load both modules at the end of `<body>`:
  `<script type="module" src="/assets/cart.js"></script>` and
  `<script type="module" src="/assets/trial.js"></script>`.
- **Run `node scripts/check-prices.mjs` before every deploy.** On `web/apps/` pages it
  also fails on any slug that isn't in the catalog, and on any `[PLACEHOLDER]` left from
  the template.

### CTAs by product type

| Type | Sub-nav and hero CTA | Closing side card |
|---|---|---|
| Paid desktop app (the template) | Buy (`data-sales-buy`), Download free trial (`data-trial-show`), Notify me (`data-soon`) | Price, Buy, trial form, Coming soon / Notify me |
| SaaS (Scope) | Start free and Sign in, on the app's own domain | Sign in card |
| Free tool | One Download link (the `href` from the homepage `FREE` data) | Download link |
| Not shipped | Notify me → `/#waitlist` only | Coming soon / Notify me |

## Page structure

Only these patterns, each in the template once with comments:

1. Global nav from `site-chrome.js` with `data-sticky="false"`: it scrolls away.
2. Product sub-nav `.pbar`, which sticks: icon, name, up to five section links, primary CTA.
   Under 860px only the icon, name and CTA remain.
3. Hero: eyebrow, then a one-claim headline, a short paragraph and CTAs, then **one flat
   framed screenshot**. No tilt, perspective transform, glow or fade on the screenshot.
   The hero *section* keeps its soft red background glow, like the homepage hero.
4. Concept panel (`.panel`): kicker, headline, lead, then a screenshot and its text side by side.
5. Alternating rows (`.hrow`): one card per row. The screenshot side alternates
   automatically. A card may carry an eyebrow: a `<div class="kicker">` between the
   screenshot and the `h3`.
   **Wide UI crops get the wide layout:** a screenshot wider than 1.8:1 (a toolbar, a row
   of folders, a menu strip, an editor panel), or any shot whose UI text is unreadable at
   1280, goes in a `card float full`, which puts it across the whole card with the text
   below. Side by side it renders at about 490–534px and the app's text can't be read
   without the lightbox. Check at 1280 that it can.
   **Crop width for a full card:** at 1280 a full card shows its image 862px wide. To read
   at 90% or more of its 1x size, a crop must be at most **1916px wide at 2x (958px at
   1x)**. Tighten wider crops. The one exception is a text-only banner whose sentences or
   button span the whole capture, so no narrower crop keeps them whole: it may go down to
   about 84% (a 2048px capture). Below the screenshot, a full card may
   lay its text out in a `.two` row (tiles beside ticks, say); it is one column under 860px.
6. Feature tiles (`.tiles`) and the accent list (`.tile-col`), each beside a screenshot.
7. Comparison table (`.t`, highlighted column `.hl`). It scrolls inside its frame on phones.
   Optional: a page may use the FAQ instead (Scaffold does).
8. FAQ (`.faq`): question and answer pairs, rules below.
9. Closing CTA (`.closing`) with the side card.
10. Footer from `site-chrome.js`, then the `<noscript>` legal and support links (copy them
   from the template), then the lightbox `<dialog>`.

Inline `<code>` and a `<pre><code>` block are styled for token patterns and command
lines. A `<pre>` scrolls inside its frame on phones.

Layout rules:

- Body max-width is **1140px**.
- **Never more than two screenshots side by side.** `.g-2` holds at most two; `.g-3` is
  for text only. An overlap `.stack` counts as two. Under 860px every `.stack` un-stacks:
  each shot full card width, the back image first and then the inset, with a small gap
  and no overlap (`product.css`). Put the back image first in the markup.
- Under 860px no screenshot grows past its 1x width: `lightbox.js` copies the `<img>`'s
  `width` attribute to `--w1x` on its button and `product.css` caps the button at it, so
  a small shot keeps its real size, left-aligned in the card. Give every `<img>` its real
  1x `width` (it already must).
- Screenshot and text rows **alternate sides**.
- Everything collapses to **one column under 860px**. **Test at 390px**, with no
  horizontal scroll on the page.

## Screenshots

- Show the app **in its default appearance as it ships**: theme, sample data and window
  size as a new user would see them.
- **Desktop apps:** macOS window captures at **2x**, cropped tight to the feature the
  text describes. Only the hero shows a full window.
- Save them as **WebP** in `web/assets/apps/<slug>/`, each under **~250 KB**. Give
  each `<img>` its real `width` and `height` at 1x (the 2x pixel size halved), plus
  `loading="lazy"` and `decoding="async"`. The hero gets `fetchpriority="high"` instead
  of lazy loading.
- **Glass frame on every screenshot.** Each one is a
  `<button type="button" class="glass shot" aria-haspopup="dialog">` around its `<img>`,
  which opens the full-size image in the lightbox. With no `data-full`, the lightbox
  shows the image itself (it's already 2x). Add `data-full="/assets/apps/<slug>/<name>-full.webp"`
  only when a bigger file exists.
- **Alt text on every screenshot** says what it shows ("Scaffold's template editor with
  two nested folders"), not "screenshot".

## Copy

- Every section: **eyebrow → one-claim headline → short paragraph.**
- **Every feature is tied to a real screenshot** on the page. If there's no screenshot,
  the feature doesn't get a section.
- **No feature laundry lists.** Tiles and ticks name things visible in the screenshot
  next to them.
- **No invented stats, numbers, logos or testimonials.**
- **Keep claims consistent with the homepage panel** (`DATA` in `web/index.html`): same
  trial terms, license terms and platform list, in the same words. Say "your media never
  leaves your machine", never "nothing leaves your machine". Where an app sends anything
  (Index's optional Claude drafting, for example), say so as the panel does.
- No em-dash-heavy marketing voice; match the homepage panels.
- **No word splits across lines in a heading.** `product.css` gives h1–h4
  `hyphens: manual` and `text-wrap: balance`. A hyphenated compound in a heading uses a
  non-breaking hyphen (U+2011, `&#8209;` or the character itself), e.g. "re‑export", so
  it can't break at the hyphen. Body copy keeps ordinary hyphens.

## FAQ

A section of buyers' questions, `id="faq"`, after the last feature section and before the
closing CTA. Use it, or the comparison table, or both.

- **Markup.** Inside the section's `.panel`, after the kicker and `h2`: one `.faq` holding
  one `<details class="faq-q">` per question. The `<summary>` is the question as plain
  text; the answer is a `<div class="faq-a">` with one to three `<p>`, plus a
  `<pre><code>` if it shows a command. Copy the block from the template.
- **Accessibility.** `details`/`summary` is native: it opens with Enter or Space and
  announces expanded or collapsed. Don't put a heading inside a `summary` (assistive tech
  exposes a summary as a button and drops the heading), don't add `name` (every answer can
  be open at once), and don't replace it with a scripted accordion. The `+` marker is CSS
  with empty alt text, so it isn't read out.
- **Questions** are written in full, as a buyer would ask them ("Does Scaffold work with
  the free version of DaVinci Resolve?"), not as labels ("Resolve"). Eight at most.
- **Answers** are short: two to four sentences. They follow the copy rules below: no
  invented numbers, same trial, license and platform words as the homepage panel, and only
  versions and platforms the app is tested on.
- **No screenshot.** The FAQ is the one section without one, so it answers buying questions
  (requirements, versions, trial, license, offline, sharing) and doesn't introduce
  features the page doesn't show.
- **Sub-nav:** link it as `FAQ`.
- No FAQ structured data (JSON-LD): leave it out unless asked.

## Before shipping a page

- [ ] No `[PLACEHOLDER]` left; `node scripts/check-prices.mjs` passes.
- [ ] `noindex` present (unlaunched) or removed (launch checklist done).
- [ ] Title, description, canonical and `og:` tags filled; canonical is
      `https://graviton.tools/apps/<slug>`.
- [ ] Every path root-absolute; no 404s in the browser console on staging.
- [ ] Nav and footer come from `site-chrome.js`; the `<noscript>` links are present.
- [ ] CTAs match the product type. With `SALES_LIVE` false and the product not
      downloadable, only Coming soon / Notify me shows.
- [ ] If downloadable: the form shows, the platform list matches the catalog, and a test
      download from staging redirects to releases.graviton.tools.
- [ ] Every screenshot is WebP under ~250 KB in `web/assets/apps/<slug>/`, glass-framed,
      a lightbox button, with alt text. At most two side by side.
- [ ] Checked at 1280 and 390: one column under 860px, no horizontal scroll, the sub-nav
      sticks and the global nav scrolls away, and the lightbox opens and closes with Esc.
- [ ] Copy follows the rules above and matches the homepage panel's claims.
- [ ] If there's an FAQ: every question opens and closes with the keyboard (Tab, then
      Enter or Space), and a command in a `<pre>` scrolls at 390 without widening the page.
- [ ] Deployed from the repo root (README "Deploy commands").
