// Site cart: floating button + drawer on every page, and the full-page cart on /buy.
//
// Loaded as a module on every public page. Product data comes only from catalog.js:
// storage holds [{slug, qty}] and nothing else, so names, prices and Paddle price IDs
// are always the catalog's, even for a cart saved before a price changed.
//
// SALES_LIVE false: fills data-catalog-price and stops. No cart, no storage, no Paddle.
// /buy (data-cart-page) always runs the cart: it is linked from license emails and is
// the Paddle default payment link for invoices (?_ptxn=…).

import { CATALOG, SALES_LIVE, PADDLE_CLIENT_TOKEN, MAX_QTY, formatPrice } from "./catalog.js";

const KEY = "gt-cart";
const PADDLE_SRC = "https://cdn.paddle.com/paddle/v2/paddle.js";
const SUPPORT = "support@graviton.tools";
// Shown after checkout.completed, in the drawer and on /buy.
const THANKS_HTML =
  'Thanks — your order is confirmed. Your license keys will be emailed to you within one business day. ' +
  'Questions: <a class="inline" href="mailto:' + SUPPORT + '">' + SUPPORT + "</a>";
const SEATS_HTML =
  'Need more than ' + MAX_QTY + ' seats? Contact <a href="mailto:' + SUPPORT + '">' + SUPPORT + "</a>";

const buyPage = document.querySelector("[data-cart-page]");

// Catalog icon paths are relative to the site root ("assets/…"). Resolve them against this
// module's URL (/assets/cart.js) so they work on pages in subfolders, such as /apps/<slug>.
const SITE_ROOT = new URL("../", import.meta.url);
const iconUrl = slug => new URL(CATALOG[slug].icon, SITE_ROOT).href;

const isBuyable = slug => Object.hasOwn(CATALOG, slug) && CATALOG[slug].buyable === true;
const priceText = slug => formatPrice(CATALOG[slug].price);

// Static price text is the fallback; the catalog value replaces it at runtime.
function fillPrices(root) {
  (root || document).querySelectorAll("[data-catalog-price]").forEach(el => {
    const slug = el.getAttribute("data-catalog-price");
    if (Object.hasOwn(CATALOG, slug)) el.textContent = priceText(slug);
  });
}

// Launch-only page changes, untouched while SALES_LIVE is false: data-sales-live-text
// replaces the text, data-sales-live-class (optional) the class, data-sales-buy shows a Buy.
function applySalesCopy() {
  document.querySelectorAll("[data-sales-live-text]").forEach(el => {
    el.textContent = el.getAttribute("data-sales-live-text");
    const cls = el.getAttribute("data-sales-live-class");
    if (cls !== null) el.className = cls;
  });
  // Buy buttons that exist only at launch: hidden in the HTML with data-sales-buy="<slug>"
  // and no data-add-to-cart, so they do nothing while SALES_LIVE is false.
  document.querySelectorAll("[data-sales-buy]").forEach(el => {
    const slug = el.getAttribute("data-sales-buy");
    if (!isBuyable(slug)) return;
    el.setAttribute("data-add-to-cart", slug);
    el.hidden = false;
  });
}

// Used by the homepage product panel (web/index.html) to decide whether to show Buy.
window.GTCart = {
  canBuy: slug => SALES_LIVE && isBuyable(slug),
  fill: fillPrices,
};


function startCart() {
  let cart = read();
  let thanks = false;
  let lastFocus = null;

  // ---------- storage ----------
  function clamp(n) {
    n = parseInt(n, 10);
    if (!Number.isFinite(n) || n < 1) return 1;
    return Math.min(n, MAX_QTY);
  }
  // Keeps only known, buyable slugs, one line each, qty 1..MAX_QTY. Extra fields
  // (an old priceId, name or price) are dropped: the catalog is the only source.
  function sanitize(raw) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    for (const it of raw) {
      const slug = it && typeof it.slug === "string" ? it.slug : "";
      if (!isBuyable(slug) || out.some(l => l.slug === slug)) continue;
      out.push({ slug, qty: clamp(it.qty) });
    }
    return out;
  }
  function read() {
    let raw = null, clean = [];
    try {
      raw = localStorage.getItem(KEY);
      clean = sanitize(JSON.parse(raw || "[]"));
    } catch { clean = []; }
    // Rewrite only when sanitizing changed something, so tabs don't echo each other.
    if (raw !== null && raw !== serialize(clean)) save(clean);
    return clean;
  }
  function serialize(c) { return JSON.stringify(c.map(l => ({ slug: l.slug, qty: l.qty }))); }
  function save(c) {
    try {
      if (c.length) localStorage.setItem(KEY, serialize(c));
      else localStorage.removeItem(KEY);
    } catch { /* storage unavailable: the cart still works for this page */ }
  }

  // ---------- changes ----------
  function commit() { save(cart); render(); }
  function add(slug, n) {
    if (!isBuyable(slug)) return;
    const line = cart.find(l => l.slug === slug);
    if (line) line.qty = clamp(line.qty + n);
    else cart.push({ slug, qty: clamp(n) });
    thanks = false;
    commit();
  }
  function step(slug, d) {
    const line = cart.find(l => l.slug === slug);
    if (!line) return;
    line.qty = clamp(line.qty + d);
    commit();
  }
  function remove(slug) { cart = cart.filter(l => l.slug !== slug); commit(); }
  function clear() { cart = []; commit(); }
  const subtotal = () => cart.reduce((s, l) => s + CATALOG[l.slug].price * l.qty, 0);
  const count = () => cart.reduce((s, l) => s + l.qty, 0);

  // ---------- Paddle ----------
  let paddleReady = false, pendingCheckout = false;
  function initPaddle() {
    if (paddleReady || !window.Paddle) return;
    paddleReady = true;
    window.Paddle.Initialize({
      token: PADDLE_CLIENT_TOKEN,
      eventCallback: event => {
        if (event.name !== "checkout.completed") return;
        cart = [];
        thanks = true;
        commit();
        if (buyPage) {
          document.getElementById("order").hidden = true;
          document.getElementById("invoice").hidden = true;
          document.getElementById("thanks").hidden = false;
        }
      },
    });
    if (pendingCheckout) { pendingCheckout = false; checkout(); }
  }
  function loadPaddle() {
    if (window.Paddle) { initPaddle(); return; }
    let s = document.querySelector('script[src="' + PADDLE_SRC + '"]');
    if (!s) {
      s = document.createElement("script");
      s.src = PADDLE_SRC;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", initPaddle);
  }
  function checkout() {
    if (!cart.length) return;
    initPaddle();
    // Paddle.js still loading: open the checkout as soon as it is ready.
    if (!paddleReady) { pendingCheckout = true; return; }
    window.Paddle.Checkout.open({
      items: cart.map(l => ({ priceId: CATALOG[l.slug].priceId, quantity: l.qty })),
      settings: { displayMode: "overlay", allowLogout: true },
    });
  }

  // "You might also like": not built yet. Returns the HTML for the suggestions block.
  function renderSuggestions() { return ""; }

  // ---------- shared pieces ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function stepper(slug, qty, cls) {
    const name = esc(CATALOG[slug].name);
    return '<div class="' + cls + '">' +
      '<button type="button" data-cart-step="' + slug + '" data-step="-1"' + (qty <= 1 ? " disabled" : "") +
        ' aria-label="Fewer ' + name + ' seats">−</button>' +
      '<span aria-label="' + name + ' seats">' + qty + "</span>" +
      '<button type="button" data-cart-step="' + slug + '" data-step="1"' + (qty >= MAX_QTY ? " disabled" : "") +
        ' aria-label="More ' + name + ' seats">+</button>' +
    "</div>";
  }
  function removeBtn(slug, cls) {
    return '<button type="button" class="' + cls + '" data-cart-remove="' + slug +
      '" aria-label="Remove ' + esc(CATALOG[slug].name) + '">×</button>';
  }

  // ---------- drawer (every page except /buy) ----------
  let ui = null;
  function buildDrawer() {
    const style = document.createElement("style");
    style.textContent = DRAWER_CSS;
    document.head.appendChild(style);
    const wrap = document.createElement("div");
    wrap.innerHTML =
      '<button type="button" class="gtc-fab" id="gtc-fab" aria-haspopup="dialog" hidden>' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>' +
        '<span>Cart</span><span class="gtc-badge" id="gtc-count"></span>' +
      "</button>" +
      '<div class="gtc-overlay" id="gtc-overlay" hidden>' +
        '<aside class="gtc-drawer" id="gtc-drawer" role="dialog" aria-modal="true" aria-labelledby="gtc-title" tabindex="-1">' +
          '<div class="gtc-head"><h2 id="gtc-title">Your cart</h2>' +
            '<button type="button" class="gtc-x" id="gtc-close" aria-label="Close cart">✕</button></div>' +
          '<div class="gtc-body" id="gtc-body"></div>' +
          '<div class="gtc-foot" id="gtc-foot">' +
            '<div class="gtc-total"><span class="gtc-label">Subtotal, before tax</span><span id="gtc-subtotal"></span></div>' +
            '<p class="gtc-fine">Sales tax or VAT is calculated at checkout. Each license covers up to 4 machines.</p>' +
            '<button type="button" class="gtc-checkout" id="gtc-checkout">Checkout</button>' +
            '<button type="button" class="gtc-clear" id="gtc-clear">Clear cart</button>' +
          "</div>" +
        "</aside>" +
      "</div>";
    document.body.append(...wrap.children);
    ui = {
      fab: document.getElementById("gtc-fab"),
      count: document.getElementById("gtc-count"),
      overlay: document.getElementById("gtc-overlay"),
      body: document.getElementById("gtc-body"),
      foot: document.getElementById("gtc-foot"),
      subtotal: document.getElementById("gtc-subtotal"),
      close: document.getElementById("gtc-close"),
      drawer: document.getElementById("gtc-drawer"),
    };
    ui.fab.addEventListener("click", open);
    ui.close.addEventListener("click", close);
    ui.overlay.addEventListener("click", e => { if (e.target === ui.overlay) close(); });
    document.getElementById("gtc-checkout").addEventListener("click", checkout);
    document.getElementById("gtc-clear").addEventListener("click", () => { clear(); close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !ui.overlay.hidden) close(); });
  }
  function open() {
    if (ui.overlay.hidden) lastFocus = document.activeElement;
    ui.overlay.hidden = false;
    document.documentElement.classList.add("gtc-lock");
    // Focus the dialog itself: screen readers announce it, Tab reaches ✕ next, and a
    // mouse click doesn't leave a focus ring on ✕.
    ui.drawer.focus();
  }
  function close() {
    ui.overlay.hidden = true;
    document.documentElement.classList.remove("gtc-lock");
    if (thanks) { thanks = false; render(); }
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  function renderDrawer() {
    const n = count();
    ui.fab.hidden = n === 0;
    ui.count.textContent = n ? String(n) : "";
    ui.fab.setAttribute("aria-label", "Open cart, " + n + (n === 1 ? " item" : " items"));
    ui.foot.hidden = cart.length === 0;
    if (thanks) { ui.body.innerHTML = '<p class="gtc-thanks">' + THANKS_HTML + "</p>"; return; }
    if (!cart.length) { ui.body.innerHTML = '<p class="gtc-empty">Your cart is empty.</p>'; return; }
    ui.body.innerHTML = cart.map(l => {
      const p = CATALOG[l.slug];
      return '<div class="gtc-line">' +
        '<img src="' + iconUrl(l.slug) + '" alt="" width="44" height="44">' +
        '<div class="gtc-info"><div class="gtc-name">' + esc(p.name) + "</div>" +
          '<div class="gtc-price">' + (l.qty > 1 ? l.qty + " × " : "") + priceText(l.slug) + "</div></div>" +
        stepper(l.slug, l.qty, "gtc-qty") + removeBtn(l.slug, "gtc-rm") +
      "</div>";
    }).join("") + '<p class="gtc-seats">' + SEATS_HTML + "</p>" + renderSuggestions();
    ui.subtotal.textContent = formatPrice(subtotal());
  }

  // ---------- /buy ----------
  function renderBuyPage() {
    const list = document.getElementById("list");
    list.innerHTML = Object.keys(CATALOG).filter(isBuyable).map(slug => {
      const p = CATALOG[slug];
      const line = cart.find(l => l.slug === slug);
      const control = line
        ? '<div class="ctl">' + stepper(slug, line.qty, "qty") + removeBtn(slug, "rm") + "</div>"
        : '<div class="ctl"><button type="button" class="add" data-add-to-cart="' + slug + '">Add</button></div>';
      return '<li class="row' + (line ? " in-cart" : "") + '">' +
        '<img src="' + iconUrl(slug) + '" alt="">' +
        '<div class="name">' + esc(p.name) + "</div>" +
        '<div class="price">' + priceText(slug) + "</div>" + control +
      "</li>";
    }).join("");
    document.getElementById("subtotal").textContent = formatPrice(subtotal());
    document.getElementById("checkout").disabled = cart.length === 0;
    document.getElementById("seats").hidden = cart.length === 0;
  }

  function render() {
    if (buyPage) renderBuyPage(); else renderDrawer();
  }

  // ---------- wiring ----------
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-add-to-cart]");
    if (a) {
      add(a.getAttribute("data-add-to-cart"), 1);
      if (!buyPage) open();
      return;
    }
    const s = e.target.closest("[data-cart-step]");
    if (s) { step(s.getAttribute("data-cart-step"), Number(s.getAttribute("data-step"))); return; }
    const r = e.target.closest("[data-cart-remove]");
    if (r) remove(r.getAttribute("data-cart-remove"));
  });
  // Another tab changed the cart.
  window.addEventListener("storage", e => {
    if (e.key !== KEY && e.key !== null) return;
    cart = read();
    render();
  });

  if (buyPage) {
    document.getElementById("thanks").innerHTML = THANKS_HTML;
    document.getElementById("seats").innerHTML = SEATS_HTML;
    const params = new URLSearchParams(location.search);
    if (params.has("_ptxn")) {
      // Invoice payment: Paddle.js opens the _ptxn transaction itself on Initialize.
      document.getElementById("order").hidden = true;
      document.getElementById("invoice").hidden = false;
    } else if (params.has("add") || params.has("qty")) {
      // /buy?add=<slug>&qty=<n>: unknown or non-buyable slugs are ignored.
      const slug = params.get("add");
      if (slug && isBuyable(slug)) add(slug, clamp(params.get("qty") || 1));
      params.delete("add");
      params.delete("qty");
      const q = params.toString();
      history.replaceState(history.state, "", location.pathname + (q ? "?" + q : "") + location.hash);
    }
    document.getElementById("checkout").addEventListener("click", checkout);
  } else {
    buildDrawer();
  }
  render();
  loadPaddle();
}

// Drawer styles: this site's tokens (README "Brand tokens"), prefixed gtc- so no page
// stylesheet collides. Full-width under 640px.
const DRAWER_CSS = `
.gtc-lock,.gtc-lock body{overflow:hidden}
.gtc-fab{position:fixed;right:20px;bottom:20px;z-index:80;display:flex;align-items:center;gap:9px;font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#fff;background:#e60501;border:0;border-radius:999px;padding:12px 16px 12px 18px;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 14px 34px -10px rgba(0,0,0,.85)}
.gtc-fab:hover{filter:brightness(1.12)}
.gtc-fab[hidden],.gtc-overlay[hidden],.gtc-foot[hidden]{display:none}
.gtc-badge{min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#080808;color:#fff;display:grid;place-items:center;font-size:11px;letter-spacing:0}
.gtc-overlay{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.6);backdrop-filter:blur(3px)}
.gtc-drawer{position:absolute;top:0;right:0;bottom:0;width:390px;max-width:100%;display:flex;flex-direction:column;background:#0d0d0d;border-left:1px solid rgba(255,255,255,.08);color:#f4f3f2;font-family:'IBM Plex Sans',system-ui,sans-serif;box-shadow:-24px 0 60px -20px rgba(0,0,0,.9);animation:gtc-in .22s ease}
@keyframes gtc-in{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}
@media(max-width:640px){.gtc-drawer{width:100%;border-left:0}.gtc-fab{right:14px;bottom:14px}}
.gtc-drawer *{box-sizing:border-box}
.gtc-drawer:focus{outline:none}
.gtc-head{display:flex;align-items:center;justify-content:space-between;padding:20px 22px;border-bottom:1px solid rgba(255,255,255,.08)}
.gtc-head h2{margin:0;font-family:'Space Grotesk',system-ui,sans-serif;font-weight:700;text-transform:uppercase;font-size:20px;letter-spacing:-.01em}
.gtc-x{background:none;border:0;color:#6a6764;font-family:'IBM Plex Mono',monospace;font-size:16px;cursor:pointer;padding:6px}
.gtc-x:hover{color:#f4f3f2}
.gtc-body{flex:1;overflow-y:auto;overflow-x:hidden;padding:8px 22px 18px}
.gtc-empty,.gtc-thanks{margin:22px 0;color:#cbc8c5;font-size:15px;line-height:1.6}
.gtc-thanks a{color:#e60501;text-decoration:underline;text-underline-offset:2px}
.gtc-line{display:grid;grid-template-columns:44px minmax(0,1fr) auto auto;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08)}
.gtc-line img{width:44px;height:44px;border-radius:10px;display:block}
.gtc-name{font-family:'Space Grotesk',system-ui,sans-serif;font-weight:700;text-transform:uppercase;font-size:15px;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gtc-price{font-family:'IBM Plex Mono',monospace;font-size:12px;color:#9b9896;white-space:nowrap}
.gtc-qty{display:flex;align-items:center;border:1px solid rgba(255,255,255,.14);border-radius:9px;overflow:hidden}
.gtc-qty button{width:30px;height:32px;background:#121212;color:#f4f3f2;border:0;font-family:'IBM Plex Mono',monospace;font-size:15px;cursor:pointer}
.gtc-qty button:hover{background:#181818}
.gtc-qty button:disabled{color:#6a6764;cursor:default;background:#121212}
.gtc-qty span{min-width:30px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:13px}
.gtc-rm{background:none;border:0;color:#6a6764;font-size:18px;line-height:1;cursor:pointer;padding:4px}
.gtc-rm:hover{color:#f4f3f2}
.gtc-seats{margin:14px 0 0;font-size:12px;color:#9b9896;line-height:1.5}
.gtc-seats a{color:#cbc8c5;text-decoration:underline;text-underline-offset:2px}
.gtc-foot{padding:18px 22px 22px;border-top:1px solid rgba(255,255,255,.08);background:#0d0d0d}
.gtc-total{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.gtc-label{font-family:'IBM Plex Mono',monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#6a6764}
#gtc-subtotal{font-family:'Space Grotesk',system-ui,sans-serif;font-weight:700;font-size:24px}
.gtc-fine{margin:6px 0 16px;font-size:12px;color:#9b9896;line-height:1.5}
.gtc-checkout{width:100%;font-family:'IBM Plex Mono',monospace;font-size:13px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#fff;background:#e60501;border:0;border-radius:10px;padding:14px 20px;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.26)}
.gtc-checkout:hover{filter:brightness(1.12)}
.gtc-clear{display:block;margin:12px auto 0;background:none;border:0;color:#6a6764;font-family:'IBM Plex Mono',monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
.gtc-clear:hover{color:#f4f3f2}
.gtc-fab:focus-visible,.gtc-drawer button:focus-visible,.gtc-drawer a:focus-visible{outline:2px solid #e60501;outline-offset:2px}
`;

// Start last: everything above, DRAWER_CSS included, is initialised by now.
fillPrices();
if (SALES_LIVE) applySalesCopy();
if (SALES_LIVE || buyPage) startCart();
document.dispatchEvent(new Event("gtcart:ready"));
