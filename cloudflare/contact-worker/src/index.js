// Contact form backend for the static site.
//
// Receives the form (multipart/form-data, as sent by assets/js/main.js),
// validates it, drops bot submissions, and emails the message to you.
// Your address is a secret (TO_ADDRESS) and never appears in the site.
//
// Email is delivered through the Resend API (RESEND_API_KEY secret).
// No dependencies: it only uses fetch, so it runs on the plain Workers runtime.

const LIMITS = { name: 120, email: 200, message: 5000, subject: 200 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
    const cors = allowed.includes(origin)
      ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Accept, Content-Type", Vary: "Origin" }
      : {};
    const reply = (status, body) =>
      new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return reply(405, { ok: false, error: "Method not allowed" });
    // Only accept submissions coming from your own site.
    if (!allowed.includes(origin)) return reply(403, { ok: false, error: "Origin not allowed" });

    let form;
    try {
      form = await request.formData();
    } catch {
      return reply(400, { ok: false, error: "Invalid form data" });
    }
    const field = (key) => String(form.get(key) ?? "").trim();

    // Honeypot: real visitors never see this field; bots fill it. Pretend success.
    if (field(env.HONEYPOT_FIELD || "_gotcha")) return reply(200, { ok: true });

    const name = field("name");
    const email = field("email");
    const message = field("message");
    const language = field("language");
    const subject = (field("_subject") || "New message from your website").slice(0, LIMITS.subject);

    if (!name || name.length > LIMITS.name) return reply(400, { ok: false, error: "Invalid name" });
    if (!EMAIL_RE.test(email) || email.length > LIMITS.email) return reply(400, { ok: false, error: "Invalid email" });
    if (!message || message.length > LIMITS.message) return reply(400, { ok: false, error: "Invalid message" });

    const text = [
      `Name:     ${name}`,
      `Email:    ${email}`,
      `Language: ${language || "unknown"}`,
      `Page:     ${request.headers.get("Referer") || origin}`,
      "",
      message,
    ].join("\n");

    try {
      await sendWithResend(env, { subject, text, replyTo: email });
    } catch (error) {
      console.error("Email delivery failed:", error);
      return reply(502, { ok: false, error: "Could not send the message" });
    }
    return reply(200, { ok: true });
  },
};

async function sendWithResend(env, { subject, text, replyTo }) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `${env.FROM_NAME || "Website contact form"} <${env.FROM_ADDRESS}>`,
      to: [env.TO_ADDRESS],
      reply_to: replyTo,
      subject,
      text,
    }),
  });
  if (!response.ok) throw new Error(`Resend responded ${response.status}: ${await response.text()}`);
}
