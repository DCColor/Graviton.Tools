// Trial downloads: the email-gated download form, on the homepage panel and on product
// pages. One copy of the form, its styles and its Turnstile handling. Server side:
// functions/api/download.js. Setup and turning products on: docs/DOWNLOADS.md.
//
// A product offers a trial only when its catalog entry has downloadable: true.
//
// Product pages (web/apps/<slug>.html) need no script of their own:
//   <form class="dl-form" data-trial="<slug>" hidden></form>
//       filled and shown when the product is downloadable, left hidden otherwise
//   data-trial-show="<slug>"   hidden in the HTML, shown when the product is downloadable
//   data-soon="<slug>"         Coming soon / Notify me: hidden once the product can be
//                              downloaded or bought (SALES_LIVE and buyable)
//
// The homepage drives its one form itself: mount(form), then show(slug) per panel.
// Turnstile loads only when a form is first shown.

import {
  CATALOG, SALES_LIVE, PLATFORM_LABELS, PRODUCTION_HOSTS, TURNSTILE_SITE_KEY, TURNSTILE_TEST_SITE_KEY,
} from "./catalog.js";

export const canDownload = slug => Object.hasOwn(CATALOG, slug) && CATALOG[slug].downloadable === true;
const canBuy = slug => SALES_LIVE && Object.hasOwn(CATALOG, slug) && CATALOG[slug].buyable === true;

const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad";

const FORM_HTML =
  '<input type="hidden" name="product"><input type="hidden" name="ref">' +
  '<input class="dl-email" type="email" name="email" placeholder="your@email.com" aria-label="Email" autocomplete="email" maxlength="254" required>' +
  '<fieldset class="dl-plat"><legend>Platform</legend></fieldset>' +
  '<p class="dl-fine">Intel Macs aren\'t supported.</p>' +
  '<label class="dl-opt"><input type="checkbox" name="marketing_opt_in" value="1"><span>Send me product updates and news from Graviton.tools.</span></label>' +
  '<div data-trial-turnstile></div>' +
  '<button type="submit" class="btn btn-red" data-trial-submit>Download free trial</button>' +
  '<p class="dl-warn" role="alert" data-trial-tsfail hidden>The download form couldn\'t load its spam check. If you use an ad or script blocker, allow challenges.cloudflare.com, or email <a href="mailto:support@graviton.tools">support@graviton.tools</a> for a direct link.</p>' +
  '<p class="dl-done" data-trial-done hidden>Your download is starting.</p>' +
  '<p class="dl-fine">We keep your email with this download so we can support your trial. We only send news if you tick the box. <a href="/privacy.html">Privacy policy</a></p>';

// Uses the site tokens (--s2, --line, --text, …) that every page defines.
const FORM_CSS = `
.dl-form{display:flex;flex-direction:column;gap:12px;align-items:flex-start;width:100%;max-width:340px}
.dl-form[hidden]{display:none}
.dl-email{width:100%;box-sizing:border-box;background:var(--s2);border:1px solid var(--line);border-radius:10px;color:var(--text);font-family:var(--sans);font-size:15px;padding:11px 12px}
.dl-email::placeholder{color:var(--faint)}
.dl-plat{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 18px}
.dl-plat legend{font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--faint);padding:0;margin-bottom:6px}
.dl-plat label,.dl-opt{font-size:13px;color:var(--body);display:flex;gap:8px;align-items:center;cursor:pointer}
.dl-opt{align-items:flex-start;line-height:1.45}
.dl-opt input{margin-top:3px}
.dl-fine{font-size:11px;color:var(--faint);line-height:1.5;margin:0}
.dl-fine a{color:var(--dim)}
.dl-done{font-size:12px;color:var(--body);margin:0}
.dl-warn{font-size:12px;color:var(--text);line-height:1.5;margin:0;border-left:2px solid var(--red);padding-left:10px}
.dl-warn[hidden]{display:none}
.dl-warn a{color:var(--text)}
`;

let cssAdded = false;
function addCss() {
  if (cssAdded) return;
  cssAdded = true;
  const style = document.createElement("style");
  style.textContent = FORM_CSS;
  document.head.appendChild(style);
}

// The Turnstile script is loaded once per page; each form renders its own widget.
let tsState = "idle"; // idle | loading | ready
const tsWaiting = [];
function loadTurnstile(onReady, onFail) {
  if (tsState === "ready") { onReady(); return; }
  tsWaiting.push({ onReady, onFail });
  if (tsState === "loading") return;
  tsState = "loading";
  window.onTurnstileLoad = () => {
    tsState = "ready";
    tsWaiting.splice(0).forEach(w => w.onReady());
  };
  const s = document.createElement("script");
  s.src = TURNSTILE_SRC;
  s.async = true;
  // Script blocked: allow a fresh attempt the next time a form is shown.
  s.onerror = () => {
    s.remove();
    tsState = "idle";
    tsWaiting.splice(0).forEach(w => w.onFail());
  };
  document.head.appendChild(s);
}

// Fills the form (if empty) and wires it. Returns { show(slug), hide() }.
export function mount(form) {
  addCss();
  if (!form.firstElementChild) form.innerHTML = FORM_HTML;
  const q = sel => form.querySelector(sel);
  const box = q("[data-trial-turnstile]");
  let widget = null, rendering = false;

  // Blocked or failing spam check: show why and keep the button disabled until a token arrives.
  function tsFailed(on) {
    q("[data-trial-tsfail]").hidden = !on;
    q("[data-trial-submit]").disabled = on;
  }
  function renderTurnstile() {
    if (widget !== null) { window.turnstile.reset(widget); return; }
    if (rendering) return;
    rendering = true;
    loadTurnstile(() => {
      const key = PRODUCTION_HOSTS.includes(location.hostname) ? TURNSTILE_SITE_KEY : TURNSTILE_TEST_SITE_KEY;
      try {
        widget = window.turnstile.render(box, {
          sitekey: key, theme: "dark",
          callback: () => tsFailed(false),
          "error-callback": () => tsFailed(true),
        });
      } catch { tsFailed(true); }
      if (widget === undefined) widget = null;
    }, () => { rendering = false; tsFailed(true); });
    // No widget within ~8 s (script loaded but never rendered). The widget's iframe sits in
    // a closed shadow root, so check for the widget id and the container's content instead.
    setTimeout(() => {
      if (widget === null || !box.childElementCount) tsFailed(true);
    }, 8000);
  }

  form.addEventListener("submit", e => {
    const t = form.querySelector('[name="cf-turnstile-response"]');
    if (!t || !t.value) { e.preventDefault(); return; }
    q("[data-trial-done]").hidden = false;
    // The entry list is built before this timer fires, so the token just used is
    // submitted and the next download or retry gets a fresh one.
    setTimeout(() => { if (widget !== null) window.turnstile.reset(widget); }, 0);
  });

  return {
    // Shows the form for slug if it is downloadable. Returns whether it did.
    show(slug) {
      if (!canDownload(slug)) { form.hidden = true; return false; }
      const p = CATALOG[slug];
      q('[name="product"]').value = slug;
      q('[name="ref"]').value = new URLSearchParams(location.search).get("ref") || "";
      q("[data-trial-done]").hidden = true;
      const fs = q(".dl-plat");
      fs.querySelectorAll("label").forEach(l => l.remove());
      const prefer = /Win/i.test(navigator.userAgent) && p.platforms.includes("windows-x64") ? "windows-x64" : p.platforms[0];
      for (const k of p.platforms) {
        const l = document.createElement("label"), r = document.createElement("input");
        r.type = "radio"; r.name = "platform"; r.value = k; r.required = true; r.checked = k === prefer;
        l.appendChild(r); l.appendChild(document.createTextNode(PLATFORM_LABELS[k]));
        fs.appendChild(l);
      }
      form.hidden = false;
      renderTurnstile();
      return true;
    },
    hide() { form.hidden = true; },
  };
}

// Product pages: fixed-slug forms and the elements that depend on them.
for (const form of document.querySelectorAll("form[data-trial]")) {
  const slug = form.getAttribute("data-trial");
  if (canDownload(slug)) mount(form).show(slug);
}
for (const el of document.querySelectorAll("[data-trial-show]")) {
  if (canDownload(el.getAttribute("data-trial-show"))) el.hidden = false;
}
for (const el of document.querySelectorAll("[data-soon]")) {
  const slug = el.getAttribute("data-soon");
  if (canDownload(slug) || canBuy(slug)) el.hidden = true;
}
