const SUPPORT_EMAIL = "chenka1020@163.com";

const CATEGORY_LABELS = {
  feature: "Feature Idea",
  bug: "Bug Report",
  tarot: "Tarot & Cards",
  other: "General Feedback"
};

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

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  try {
    const body = req.body || {};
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
        body: JSON.stringify(payload)
      });

      if (!upstream.ok) {
        const errText = await upstream.text();
        return res.status(502).json({ ok: false, error: `resend_http_${upstream.status}`, detail: errText.slice(0, 200) });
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
        return res.status(502).json({ ok: false, error: `web3forms_http_${upstream.status}` });
      }
      const data = await upstream.json();
      if (!data?.success) {
        return res.status(502).json({ ok: false, error: "web3forms_rejected" });
      }
      return res.status(200).json({ ok: true, provider: "web3forms" });
    }

    return res.status(503).json({
      ok: false,
      configured: false,
      error: "feedback_relay_not_configured",
      supportEmail: toEmail
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "feedback_proxy_error" });
  }
}
