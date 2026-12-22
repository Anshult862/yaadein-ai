export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  let body = req.body || {};
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  const { prompt, imageBase64, imageMimeType } = body;
  if (!prompt && !imageBase64) {
    return res.status(400).json({ reply: "DEBUG: Message khali gaya hai." });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(200).json({
      reply: "DEBUG: Vercel par GEMINI_API_KEY nahi mili."
    });
  }

  const parts = [];
  if (prompt) parts.push({ text: prompt });
  if (imageBase64) {
    parts.push({
      inlineData: {
        mimeType: imageMimeType || "image/jpeg",
        data: imageBase64
      }
    });
  }

  async function tryModel(model) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: { maxOutputTokens: 1024, temperature: 0.85 }
          })
        }
      );

      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .filter((p) => !p.thought && typeof p.text === "string")
          .map((p) => p.text)
          .join("")
          .trim();
        if (text) return { ok: true, reply: text };
        return { ok: false, error: `Empty response (${data?.candidates?.[0]?.finishReason || "unknown"})` };
      }

      return { ok: false, error: `${r.status}: ${data?.error?.message || "API Error"}` };
    } catch (err) {
      return { ok: false, error: err?.message || "Network error" };
    }
  }

  // Standard Free-Tier friendly Gemini Flash models
  const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash", "gemini-2.0-flash-lite"];
  let errors = [];

  for (const model of models) {
    const out = await tryModel(model);
    if (out.ok) return res.status(200).json({ reply: out.reply });
    errors.push(`[${model}] ${out.error}`);
  }

  return res.status(200).json({
    reply: "DEBUG: Sabhi models fail hue -> " + errors[0]
  });
}
