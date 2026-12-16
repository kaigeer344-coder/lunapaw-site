const ALLOWED_ORIGINS = new Set([
  "https://lunapaw-site-eight.vercel.app",
  "https://kaigeer344-coder.github.io"
]);

export default function handler(req, res) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,X-Lunapaw-Client");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }
  const configured = Boolean((process.env.DEEPSEEK_API_KEY || "").trim());
  const feedbackConfigured = Boolean(
    (process.env.RESEND_API_KEY || "").trim() ||
    (process.env.WEB3FORMS_ACCESS_KEY || "").trim()
  );
  return res.status(200).json({ ok: true, configured, feedbackConfigured, model: "deepseek-chat" });
}
