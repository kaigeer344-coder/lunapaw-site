const BASE_URL = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
const ALLOWED_MODELS = new Set(["deepseek-chat"]);
const CONFIGURED_MODEL = (process.env.DEEPSEEK_MODEL || "deepseek-chat").trim();
const LOCKED_MODEL = ALLOWED_MODELS.has(CONFIGURED_MODEL) ? CONFIGURED_MODEL : "deepseek-chat";

const ALLOWED_KINDS = new Set(["oracle", "synastry", "daily"]);
const ALLOWED_ORIGINS = new Set([
  "https://lunapaw-site-eight.vercel.app",
  "https://kaigeer344-coder.github.io"
]);

const MAX_PAYLOAD_KEYS = 16;
const MAX_PAYLOAD_CHARS = 4000;
const MAX_OUTPUT_TOKENS = 450;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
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

function applyCors(req, res) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,X-Lunapaw-Client");
}

function sanitizePayload(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const entries = Object.entries(raw);
  if (entries.length > MAX_PAYLOAD_KEYS) {
    return null;
  }
  const clean = {};
  for (const [k, v] of entries) {
    if (typeof k !== "string" || k.length > 48) return null;
    if (typeof v === "string") {
      clean[k] = v.slice(0, 800);
    } else if (typeof v === "number" || typeof v === "boolean") {
      clean[k] = String(v);
    } else {
      return null;
    }
  }
  return clean;
}

export default async function handler(req, res) {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return res.status(403).json({ error: "forbidden_origin" });
  }

  const expectedClient = (process.env.LUNAPAW_CLIENT_TOKEN || "ios-v1").trim();
  const clientHeader = String(req.headers["x-lunapaw-client"] || "").trim();
  if (clientHeader !== expectedClient) {
    return res.status(403).json({ error: "unauthorized_client" });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "rate_limited" });
  }

  const apiKey = (process.env.DEEPSEEK_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(503).json({ error: "service_not_configured" });
  }

  try {
    const { kind, lang, payload } = req.body || {};
    if (!ALLOWED_KINDS.has(kind)) {
      return res.status(400).json({ error: "invalid_kind" });
    }

    const cleanPayload = sanitizePayload(payload);
    if (!cleanPayload) {
      return res.status(400).json({ error: "invalid_payload_shape" });
    }
    const serialized = JSON.stringify(cleanPayload);
    if (serialized.length > MAX_PAYLOAD_CHARS) {
      return res.status(413).json({ error: "payload_too_large" });
    }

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
      signal: AbortSignal.timeout(16_000),
      body: JSON.stringify({
        model: LOCKED_MODEL,
        temperature: 0.7,
        max_tokens: MAX_OUTPUT_TOKENS,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: sys },
          { role: "user", content: serialized }
        ]
      })
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: "upstream_unavailable" });
    }

    const json = await upstream.json();
    const content = json?.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(content);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return res.status(502).json({ error: "invalid_upstream_json" });
    }

    return res.status(200).json({
      source: "deepseek",
      model: LOCKED_MODEL,
      data: parsed
    });
  } catch {
    return res.status(500).json({ error: "proxy_internal_error" });
  }
}
