// POST /api/download: email-gated trial download.
//
// Validates the form, records one row in D1, posts opt-ins to Tuesday, then
// 303-redirects to releases.graviton.tools. Trials are gated inside the apps;
// the license server is not involved.
//
// Never blocks a download on our own storage: a D1 failure is logged and the
// visitor is still redirected. Logs never contain the email address.

import { CATALOG, PRODUCTION_HOSTS } from "../../web/assets/catalog.js";

const RELEASES_BASE = "https://releases.graviton.tools";
const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REF_RE = /^[A-Za-z0-9_-]{1,64}$/;

// Must match the license server's normalizeEmail
// (Graviton_Licenses/src/routes-admin.js) so trials and purchases can be matched.
export function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let form;
  try {
    form = await request.formData();
  } catch {
    return errorPage(400, "That request couldn't be read.");
  }

  const email = normalizeEmail(form.get("email"));
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return errorPage(400, "Please enter a valid email address.");
  }

  const slug = String(form.get("product") || "");
  const product = Object.hasOwn(CATALOG, slug) ? CATALOG[slug] : null;
  // The form only shows for downloadable products; refuse direct posts for the rest.
  if (!product || product.downloadable !== true) {
    return errorPage(400, "That product isn't available to download.");
  }

  const platform = String(form.get("platform") || "");
  if (!product.platforms.includes(platform)) {
    return errorPage(400, `${product.name} isn't available for that platform.`);
  }

  const optIn = form.get("marketing_opt_in") !== null ? 1 : 0;
  const rawRef = form.get("ref");
  const ref = typeof rawRef === "string" && REF_RE.test(rawRef) ? rawRef : null;

  const verdict = await verifyTurnstile(env, form.get("cf-turnstile-response"));
  if (verdict === "unavailable") {
    return errorPage(503, "Downloads are briefly unavailable. Please try again in a minute.");
  }
  if (verdict !== "ok") {
    return errorPage(403, "We couldn't confirm you're human. Please go back and try again.");
  }

  const createdAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  await recordDownload(env, { email, slug, platform, optIn, ref, createdAt });

  const host = new URL(request.url).hostname;
  if (optIn && PRODUCTION_HOSTS.includes(host)) {
    context.waitUntil(postOptInToTuesday(env, email, product.name));
  }

  return new Response(null, {
    status: 303,
    headers: {
      Location: `${RELEASES_BASE}/${slug}/${platform}`,
      "Cache-Control": "no-store",
    },
  });
}

// Returns "ok", "rejected" or "unavailable" (misconfigured or siteverify unreachable).
async function verifyTurnstile(env, token) {
  if (typeof token !== "string" || token === "" || token.length > 2048) return "rejected";
  if (!env.TURNSTILE_SECRET_KEY) {
    console.error("download failed: step=turnstile error=TURNSTILE_SECRET_KEY not set");
    return "unavailable";
  }
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET_KEY);
  body.append("response", token);
  try {
    const res = await fetch(SITEVERIFY_URL, { method: "POST", body });
    if (!res.ok) {
      console.error("download failed: step=turnstile status=" + res.status);
      return "unavailable";
    }
    const outcome = await res.json();
    return outcome.success === true ? "ok" : "rejected";
  } catch (err) {
    console.error("download failed: step=turnstile error=" + (err && err.name));
    return "unavailable";
  }
}

async function recordDownload(env, row) {
  if (!env.DB) {
    console.error("download failed: step=d1 error=DB binding not set");
    return;
  }
  try {
    await env.DB.prepare(
      "INSERT INTO downloads (email, product, platform, marketing_opt_in, ref, created_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
    )
      .bind(row.email, row.slug, row.platform, row.optIn, row.ref, row.createdAt)
      .run();
  } catch (err) {
    // D1 messages describe the SQL, not the bound values; redact anything
    // email-shaped anyway so an address can never reach the logs.
    const msg = String((err && err.message) || "").replace(/[^\s@]+@[^\s@]+/g, "[redacted]");
    console.error("download failed: step=d1 error=" + (err && err.name) + " " + msg.slice(0, 200));
  }
}

// Fire-and-forget (run under waitUntil). Sends only these three columns: the
// hook upserts on Email and updates only fields present, so waitlist values
// (First Name, Sign Up Date, Source) are preserved.
async function postOptInToTuesday(env, email, productName) {
  if (!env.TUESDAY_HOOK_URL) {
    console.error("download failed: step=tuesday error=TUESDAY_HOOK_URL not set");
    return;
  }
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  try {
    const res = await fetch(env.TUESDAY_HOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "Email": email,
        "Product": productName,
        "Download Opt-In Date": today,
      }),
    });
    if (!res.ok) console.error("download failed: step=tuesday status=" + res.status);
  } catch (err) {
    // Fetch errors can include the hook URL, so log only the error type.
    console.error("download failed: step=tuesday error=" + (err && err.name));
  }
}

function errorPage(status, message) {
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Download · Graviton.tools</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#080808;color:#f4f3f2;font:16px/1.6 'IBM Plex Sans',system-ui,sans-serif}
main{max-width:440px;padding:32px;text-align:center}a{color:#ff3b22}</style></head>
<body><main><p>${message}</p><p><a href="javascript:history.back()">Go back</a> · <a href="/">graviton.tools</a></p></main></body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
