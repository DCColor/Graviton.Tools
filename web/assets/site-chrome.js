// The graviton.tools global nav and footer, from one source. The site has no build step,
// so pages include this script where the nav and the footer go:
//
//   <script src="/assets/site-chrome.js" data-part="nav"></script>
//   …page…
//   <script src="/assets/site-chrome.js" data-part="footer"></script>
//   <noscript>…legal and support links (docs/product-page-template.md)…</noscript>
//
// A plain, blocking script (not a module, not deferred): it writes its markup in place
// while the page is parsed, so nothing shifts or flashes. Its CSS is added once.
//
// Options on the nav tag:
//   data-sticky="false"  the nav scrolls away (product pages: their own sub-nav sticks)
//   data-home            Apps / Free Tools link to #apps / #free on this page
//
// Links are root-absolute so the markup works at any depth (/apps/<slug>, 404s).
// Used by: index.html, 404.html, apps/*.html, _template/product.html. pricing, buy, about
// and the legal pages still carry their own copies.
(function () {
  var me = document.currentScript;
  if (!me) return;
  var part = me.getAttribute("data-part");
  var home = me.hasAttribute("data-home");
  var sticky = me.getAttribute("data-sticky") !== "false";

  var CSS =
    /* global nav (web/index.html) */
    ".nav{position:sticky;top:0;z-index:60;background:rgba(8,8,8,.72);backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}" +
    ".nav.gt-static{position:relative}" +
    ".nav .wrap{max-width:1140px;margin:0 auto;padding:0 28px}" +
    ".nav-in{display:flex;align-items:center;justify-content:space-between;height:60px}" +
    ".wm{font-family:var(--display);font-size:18px;letter-spacing:-.01em}" +
    ".wm b{font-weight:600}.wm span{font-weight:400;color:var(--dim)}.wm i{color:var(--red);font-style:normal}" +
    ".nav-links{display:flex;gap:26px;font-family:var(--mono);font-size:11.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--dim)}" +
    ".nav-links a:hover{color:var(--text)}" +
    "@media(max-width:620px){.nav-links{display:none}}" +
    /* shared footer — identical on every page */
    'footer.gt-footer{font-family:"IBM Plex Sans",system-ui,sans-serif;font-size:16px;font-weight:400;line-height:1.5;color:#e8e8e4;letter-spacing:normal;border-top:1px solid rgba(255,255,255,.07);padding:36px 48px;position:relative;z-index:1;margin:0;width:100%;align-self:stretch;box-sizing:border-box;background:transparent;display:block;text-align:left}' +
    ".gt-footer *{box-sizing:border-box;margin:0;padding:0}" +
    ".gt-footer .gt-inner{max-width:1200px;margin:0 auto;width:100%;display:flex;align-items:center;justify-content:space-between;gap:24px}" +
    ".gt-footer .gt-logo{display:flex;flex-direction:column;gap:4px}" +
    ".gt-footer .gt-wordmark{font-family:'Space Grotesk',sans-serif;font-size:16px;letter-spacing:-.01em;line-height:1;color:#e8e8e4}" +
    ".gt-footer .gt-wordmark .name{font-weight:600}" +
    ".gt-footer .gt-wordmark .dot{color:#ff2a26}" +
    ".gt-footer .gt-wordmark .ext{font-weight:300;opacity:.78}" +
    ".gt-footer .gt-brand{font-family:'IBM Plex Mono',monospace;font-size:10px;letter-spacing:.12em;color:#555550}" +
    ".gt-footer .gt-links{display:flex;gap:24px}" +
    ".gt-footer .gt-links a{font-family:'IBM Plex Mono',monospace;font-size:11px;letter-spacing:.1em;color:#555550;text-decoration:none;transition:color .2s}" +
    ".gt-footer .gt-links a:hover{color:#e8e8e4}" +
    ".gt-footer .gt-copy{font-family:'IBM Plex Mono',monospace;font-size:10px;color:#555550;letter-spacing:.08em}" +
    "@media(max-width:900px){footer.gt-footer{padding:28px 24px}.gt-footer .gt-inner{flex-direction:column;gap:20px;text-align:center}.gt-footer .gt-logo{align-items:center}.gt-footer .gt-links{flex-wrap:wrap;justify-content:center}}";

  var NAV =
    '<nav class="nav' + (sticky ? "" : " gt-static") + '"><div class="wrap nav-in">\n' +
    '  <a href="/" class="wm"><b>graviton</b><i>.</i><span>tools</span></a>\n' +
    '  <div class="nav-links"><a href="' + (home ? "" : "/") + '#apps">Apps</a><a href="' + (home ? "" : "/") +
    '#free">Free Tools</a><a href="/pricing">Pricing</a><a href="mailto:support@graviton.tools">Contact</a></div>\n' +
    "</div></nav>";

  var FOOTER =
    '<footer class="gt-footer">\n' +
    '  <div class="gt-inner">\n' +
    '    <div class="gt-logo">\n' +
    '      <div class="gt-wordmark"><span class="name">graviton</span><span class="dot">.</span><span class="ext">tools</span></div>\n' +
    '      <div class="gt-brand">AN AMIGO MEDIA LLC BRAND</div>\n' +
    "    </div>\n" +
    '    <div class="gt-links">\n' +
    '      <a href="/about">About &amp; Partners</a>\n' +
    '      <a href="/pricing">Pricing</a>\n' +
    '      <a href="/privacy">Privacy Policy</a>\n' +
    '      <a href="/terms">Terms of Service</a>\n' +
    '      <a href="/refund">Refund Policy</a>\n' +
    '      <a href="mailto:support@graviton.tools">support@graviton.tools</a>\n' +
    "    </div>\n" +
    '    <div class="gt-copy">&copy; Graviton.tools 2026</div>\n' +
    "  </div>\n" +
    "</footer>";

  if (!document.getElementById("gt-chrome-css")) {
    var style = document.createElement("style");
    style.id = "gt-chrome-css";
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  me.insertAdjacentHTML("beforebegin", part === "nav" ? NAV : part === "footer" ? FOOTER : "");
  me.remove();
})();
