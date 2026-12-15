const BASE_URL = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
const DEFAULT_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = (process.env.DEEPSEEK_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(503).json({ error: "DeepSeek API key not configured" });
  }

  try {
    const { kind, lang, model, payload } = req.body || {};
    const langRule =
      lang === "zh"
        ? "Respond strictly in natural Simplified Chinese."
        : "Respond strictly in warm, idiomatic American English.";

    const sys =
      kind === "oracle"
        ? `You are Lunapaw, a sharp yet deeply tender pet tarot & care guide (60% dry affectionate wit, 40% warm reassurance). ${langRule} Never use em-dashes or generic AI cliches. Return strict JSON: {"headline": string, "summary": string, "petVoice": string, "steps": [string, string, string], "safety": string}. "petVoice" must be 1-2 short first-person sentences spoken by the pet directly to their human (<= 35 words).`
        : kind === "synastry"
          ? `You are Lunapaw, interpreting celestial owner-pet synastry with specific behavioral observations and gentle warmth. ${langRule} Never use em-dashes. Return strict JSON: {"summary": string, "ritualTip": string}.`
          : `You are Lunapaw, giving a calm evening sky & pet care whisper. ${langRule} Never use em-dashes. Return strict JSON: {"whisper": string, "careTip": string}.`;

    const upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model || DEFAULT_MODEL,
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: sys },
          { role: "user", content: JSON.stringify(payload || {}) }
        ]
      })
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `DeepSeek HTTP ${upstream.status}` });
    }

    const json = await upstream.json();
    const content = json?.choices?.[0]?.message?.content || "{}";
    return res.status(200).json({
      source: "deepseek",
      model: json?.model || model || DEFAULT_MODEL,
      data: JSON.parse(content)
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Proxy error" });
  }
}
