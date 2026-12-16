const SUPPORT_EMAIL = "chenka1020@163.com";

const ALLOWED_ORIGINS = new Set([
  "https://lunapaw-site-eight.vercel.app",
  "https://kaigeer344-coder.github.io"
]);

const CATEGORY_LABELS = {
  feature: "Feature Idea",
  bug: "Bug Report",
  tarot: "Tarot & Cards",
  other: "General Feedback"
};

const RATE_WINDOW_MS = 600_000;
const RATE_MAX_REQUESTS = 5;
const rateBuckets = new Map();

function getClientIp(req) {
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) return realIp.trim();
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
  return "unknown";
}

function checkRateLimit(ip) {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [k, entry] of rateBuckets) {
      if (now - entry.windowStart >= RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(ip);
  if (!existing || now - existing.windowStart >= RATE_WINDOW_MS) {
    rateBuckets.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (existing.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanLine(value, maxLen = 120) {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function parseOptionalEmail(value) {
  const email = cleanLine(value, 160);
  if (!email) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,X-Lunapaw-Client");
}

export default async function handler(req, res) {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return res.status(403).json({ ok: false, error: "forbidden_origin" });
  }

  const expectedClient = (process.env.LUNAPAW_CLIENT_TOKEN || "ios-v1").trim();
  const clientHeader = String(req.headers["x-lunapaw-client"] || "").trim();
  if (clientHeader !== expectedClient) {
    return res.status(403).json({ ok: false, error: "unauthorized_client" });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    res.setHeader("Retry-After", "600");
    return res.status(429).json({ ok: false, error: "rate_limited" });
  }

  try {
    const body = req.body || {};
    if (typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ ok: false, error: "invalid_body" });
    }
    const rawMessage = String(body.message ?? "").trim();
    if (rawMessage.length < 3) {
      return res.status(400).json({ ok: false, error: "message_too_short" });
    }
    const message = rawMessage.slice(0, 2000);

    const categoryKey = cleanLine(body.category, 32).toLowerCase();
    const categoryLabel = CATEGORY_LABELS[categoryKey] || CATEGORY_LABELS.other;
    const contactEmail = parseOptionalEmail(body.contactEmail);
    const includeDiagnostics = body.includeDiagnostics !== false;

    const appVersion = cleanLine(body.appVersion || "1.0.0", 24);
    const buildNumber = cleanLine(body.buildNumber || "-", 16);
    const deviceModel = cleanLine(body.deviceModel || "iPhone", 48);
    const systemVersion = cleanLine(body.systemVersion || "-", 32);
    const lang = cleanLine(body.lang || "en", 12);
    const petName = cleanLine(body.petName || "", 40);
    const species = cleanLine(body.species || "", 32);

    const receivedAt = new Date().toISOString();
    const subject = `[Lunapaw · ${categoryLabel}] v${appVersion} (${buildNumber})${petName ? ` · ${petName}` : ""}`;

    const textLines = [
      `Category: ${categoryLabel}`,
      `Reply Email: ${contactEmail || "(Not provided)"}`,
      "",
      "Message:",
      message,
      "",
      includeDiagnostics
        ? `Diagnostics: Lunapaw v${appVersion} (${buildNumber}) | ${deviceModel} | iOS ${systemVersion} | Lang: ${lang} | Pet: ${petName || "-"} (${species || "-"})`
        : "Diagnostics: Omitted by user",
      `Received (UTC): ${receivedAt}`
    ];
    const textBody = textLines.join("\n");

    const htmlBody = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;background:#111522;color:#F4F1EA;border-radius:16px;padding:24px;border:1px solid #2A324B;">
        <div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#F2C97D;font-weight:600;">Lunapaw User Feedback</div>
        <h2 style="margin:8px 0 16px;font-size:20px;color:#F4F1EA;">${escapeHtml(categoryLabel)}</h2>
        <div style="background:#181E32;border:1px solid #2D3654;border-radius:12px;padding:16px;white-space:pre-wrap;line-height:1.6;color:#F4F1EA;">${escapeHtml(message)}</div>
        <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:13px;color:#A6B0C6;">
          <tr><td style="padding:6px 0;width:130px;">User Email</td><td style="padding:6px 0;color:#F4F1EA;">${escapeHtml(contactEmail || "Not provided")}</td></tr>
          <tr><td style="padding:6px 0;">App Version</td><td style="padding:6px 0;">v${escapeHtml(appVersion)} (${escapeHtml(buildNumber)})</td></tr>
          ${includeDiagnostics ? `<tr><td style="padding:6px 0;">Device / OS</td><td style="padding:6px 0;">${escapeHtml(deviceModel)} · iOS ${escapeHtml(systemVersion)} · ${escapeHtml(lang)}</td></tr>
          <tr><td style="padding:6px 0;">Companion</td><td style="padding:6px 0;">${escapeHtml(petName || "-")} (${escapeHtml(species || "-")})</td></tr>` : ""}
          <tr><td style="padding:6px 0;">Received (UTC)</td><td style="padding:6px 0;">${escapeHtml(receivedAt)}</td></tr>
        </table>
      </div>
    `.trim();

    const toEmail = (process.env.FEEDBACK_TO_EMAIL || SUPPORT_EMAIL).trim();
    const resendKey = (process.env.RESEND_API_KEY || "").trim();
    const web3formsKey = (process.env.WEB3FORMS_ACCESS_KEY || "").trim();

    if (resendKey) {
      const fromEmail = (process.env.FEEDBACK_FROM_EMAIL || "Lunapaw Feedback <onboarding@resend.dev>").trim();
      const payload = {
        from: fromEmail,
        to: [toEmail],
        subject,
        text: textBody,
        html: htmlBody
      };
      if (contactEmail) {
        payload.reply_to = contactEmail;
      }

      const upstream = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendKey}`
        },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify(payload)
      });

      if (!upstream.ok) {
        return res.status(502).json({ ok: false, error: "relay_upstream_failed" });
      }
      const data = await upstream.json();
      return res.status(200).json({ ok: true, provider: "resend", id: data?.id || null });
    }

    if (web3formsKey) {
      const upstream = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          access_key: web3formsKey,
          subject,
          from_name: "Lunapaw iOS App",
          email: contactEmail || toEmail,
          replyto: contactEmail || undefined,
          message: textBody
        })
      });

      if (!upstream.ok) {
        return res.status(502).json({ ok: false, error: "relay_upstream_failed" });
      }
      const data = await upstream.json();
      if (!data?.success) {
        return res.status(502).json({ ok: false, error: "relay_rejected" });
      }
      return res.status(200).json({ ok: true, provider: "web3forms" });
    }

    return res.status(503).json({
      ok: false,
      configured: false,
      error: "feedback_relay_not_configured",
      supportEmail: toEmail
    });
  } catch {
    return res.status(500).json({ ok: false, error: "feedback_internal_error" });
  }
}
