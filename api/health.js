export default function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  const configured = Boolean((process.env.DEEPSEEK_API_KEY || "").trim());
  const feedbackConfigured = Boolean(
    (process.env.RESEND_API_KEY || "").trim() ||
    (process.env.WEB3FORMS_ACCESS_KEY || "").trim()
  );
  const model = process.env.DEEPSEEK_MODEL || "deepseek-chat";
  return res.status(200).json({ ok: true, configured, feedbackConfigured, model });
}
