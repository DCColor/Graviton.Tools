// Trial downloads: the one list of downloadable products, shared by the page
// (web/index.html imports it when a product is downloadable) and the server
// (functions/api/download.js validates against it). Edit here only.
//
// Slugs match releases.graviton.tools. Platforms are the releases platform keys.
// Every product is Apple Silicon only (Graviton-Releases/docs/ROSTER.md:135):
// never add mac-x64.

export const DOWNLOAD_PRODUCTS = {
  manifold:   { name: "Manifold",   platforms: ["mac-arm64"] },
  flip:       { name: "Flip",       platforms: ["mac-arm64", "windows-x64"] },
  gradeshare: { name: "GradeShare", platforms: ["mac-arm64", "windows-x64"] },
  index:      { name: "Index",      platforms: ["mac-arm64", "windows-x64"] },
  scaffold:   { name: "Scaffold",   platforms: ["mac-arm64", "windows-x64"] },
};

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
