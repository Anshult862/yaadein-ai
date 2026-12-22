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

  const { prompt, imageBase64 } = body;
  if (!prompt && !imageBase64) {
    return res.status(400).json({ reply: "Message khali hai." });
  }

  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  const orKey = (process.env.OPENROUTER_API_KEY || "").trim();

  if (!groqKey && !orKey) {
    return res.status(200).json({
      reply: "DEBUG: Vercel Env mein GROQ_API_KEY nahi mili."
    });
  }

  const finalPrompt = imageBase64
    ? `${prompt || ""}\n[Note: User ne ek photo bheji hai; Hinglish mein natural reaction do.]`.trim()
    : prompt;

  const errors = [];

  if (groqKey) {
    // 1. Auto-fetch live models available on this Groq key
    let liveModels = [];
    try {
      const mr = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${groqKey}` }
      });
      const mdata = await mr.json().catch(() => ({}));
      if (mr.ok && Array.isArray(mdata.data)) {
        liveModels = mdata.data
          .map((m) => m.id)
          .filter(
            (id) =>
              id &&
              !/whisper|tts|audio|orpheus|playai|guard|embed|rerank|vision/i.test(id)
          );
      } else {
        errors.push(`Groq[models] ${mr.status}: ${mdata?.error?.message || "failed"}`);
      }
    } catch (err) {
      errors.push(`Groq[models] net: ${err?.message || "failed"}`);
    }

    // Prefer llama / qwen / gpt-oss / mistral style chat models first
    const ranked = [
      ...liveModels.filter((m) => /llama|gpt-oss|qwen|gemma|mixtral|deepseek/i.test(m)),
      ...liveModels.filter((m) => !/llama|gpt-oss|qwen|gemma|mixtral|deepseek/i.test(m))
    ].slice(0, 5);

    for (const model of ranked) {
      try {
        const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${groqKey}`
          },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: finalPrompt }],
            max_tokens: 260,
            temperature: 0.85
          })
        });
        const data = await r.json().catch(() => ({}));
        const reply = data?.choices?.[0]?.message?.content?.trim();
        if (r.ok && reply) return res.status(200).json({ reply });
        errors.push(`Groq[${model}] ${r.status}: ${data?.error?.message || "no reply"}`);
      } catch (err) {
        errors.push(`Groq[${model}] net: ${err?.message || "failed"}`);
      }
    }

    if (ranked.length === 0) {
      errors.push("Groq: no usable chat models returned for this key");
    }
  }

  if (orKey) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${orKey}`
        },
        body: JSON.stringify({
          model: "openrouter/free",
          messages: [{ role: "user", content: finalPrompt }],
          max_tokens: 260,
          temperature: 0.85
        })
      });
      const data = await r.json().catch(() => ({}));
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (r.ok && reply) return res.status(200).json({ reply });
      errors.push(`OR ${r.status}: ${data?.error?.message || "no reply"}`);
    } catch (err) {
      errors.push(`OR net: ${err?.message || "failed"}`);
    }
  }

  return res.status(200).json({
    reply: `DEBUG: ${errors.join(" | ")}`
  });
}
