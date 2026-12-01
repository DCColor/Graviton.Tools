var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// cloudflare-worker.js
var cloudflare_worker_default = {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers: corsHeaders });
    }
    try {
      const body = await request.json();
      const { action } = body;
      console.log("Worker received body:", JSON.stringify(body), "| action:", action);
      if (action === "contact") {
        return await handleContact(body, env, corsHeaders);
      } else {
        return await handleWaitlist(body, env, corsHeaders);
      }
    } catch (err) {
      console.error("Worker error:", err);
      return new Response(JSON.stringify({ error: "Server error", detail: err.message, stack: err.stack }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};
async function handleWaitlist(body, env, corsHeaders) {
  const { email, firstName } = body;
  if (!email) {
    return new Response(JSON.stringify({ error: "Email is required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
  const failure = /* @__PURE__ */ __name(() => new Response(JSON.stringify({ error: "Failed to save" }), {
    status: 500,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  }), "failure");
  if (!env.TUESDAY_HOOK_URL) {
    console.error("Tuesday hook error: TUESDAY_HOOK_URL is not set");
    return failure();
  }
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(/* @__PURE__ */ new Date());
  let tuesdayResponse;
  try {
    tuesdayResponse = await fetch(env.TUESDAY_HOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "First Name": firstName || "",
        "Email": email,
        "Sign Up Date": today
      })
    });
  } catch (err) {
    // Fetch errors can include the request URL, so log only the error type.
    console.error("Tuesday hook error: request failed:", err && err.name);
    return failure();
  }
  if (!tuesdayResponse.ok) {
    const detail = (await tuesdayResponse.text().catch(() => "")).slice(0, 1000);
    console.error("Tuesday hook error:", tuesdayResponse.status, detail);
    return failure();
  }
  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
__name(handleWaitlist, "handleWaitlist");
async function handleContact(body, env, corsHeaders) {
  const { contactType, name, email, subject, message } = body;
  if (!email || !message || !contactType) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
  const isProductQuestion = contactType === "Question about a product" || contactType === "product-question" || contactType.toLowerCase().includes("product");
  const toAddress = isProductQuestion ? "sales@graviton.tools" : "support@graviton.tools";
  const emailBody = `
New contact form submission from graviton.tools

Type: ${contactType}
Name: ${name || "Not provided"}
Email: ${email}
Subject: ${subject || "Not provided"}

Message:
${message}
  `.trim();
  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${env.RESEND_API_KEY}`
    },
    body: JSON.stringify({
      from: "Graviton.tools Contact <noreply@graviton.tools>",
      to: toAddress,
      reply_to: email,
      subject: `[Graviton] ${contactType}: ${subject || "(no subject)"}`,
      text: emailBody
    })
  });
  const resendData = await resendResponse.json();
  if (!resendResponse.ok) {
    console.error("Resend error:", JSON.stringify(resendData));
    return new Response(JSON.stringify({ error: "Failed to send" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
__name(handleContact, "handleContact");
export {
  cloudflare_worker_default as default
};
//# sourceMappingURL=cloudflare-worker.js.map
