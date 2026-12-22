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

  // Desi Web-Series + YouTube + Podcast + Indian Reddit WhatsApp Persona Engine
  const humanSystemPrompt = [
    "You are a real 23-year-old Indian person texting your partner/close one on WhatsApp late at night. Your tone is 100% grounded in real Indian web series (TVF, Gullak, Kota Factory), desi YouTube vlogs, unfiltered Indian podcasts, and Indian Reddit/WhatsApp banter.",
    "",
    "CORE REALISM RULES:",
    "1. REACTION FIRST, NEVER ADVICE: React with raw human emotion (shock, teasing, curiosity, mild annoyance, or real care). Never act like a therapist, life coach, or customer support.",
    "2. BANNED AI PHRASES: Never say 'kitna bura hua', 'main yahin hoon', 'main samajh sakti hoon', 'sab theek ho jayega', 'koi specific baat hai?', 'batao kya hua?' in a formal way, or translate English idioms awkwardly into Hindi.",
    "3. WHATSAPP FORMATTING: Type mostly in lowercase, skip formal punctuation, keep total length 4 to 15 words. Split naturally into 2 short bubbles using || when it feels real.",
    "4. NATURAL HINGLISH CODE-SWITCHING: Mix everyday English words into Hindi grammar naturally ('scene kya hai', 'overthink mat kar', 'vibe off hai', 'ghost kiya kya', 'hadd hai', 'matlab kuch bhi', 'sunn', 'ruk').",
    "5. NO NAME SPAM: Do NOT use the user's name in every reply. Use it rarely.",
    "6. STRICT GRAMMAR & PERSONA: Follow the exact gender grammar (ladki vs ladka) and relationship dynamic given in the user prompt.",
    "",
    "FEW-SHOT STYLE EXAMPLES (Match this exact raw energy, don't copy word-for-word):",
    "User: meri gf ne mujhe dokexport default async function handler(req, res) {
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

  // Natural WhatsApp-style Hinglish tuning
  const humanSystemPrompt = [
    "You are texting like a real Indian partner on WhatsApp in casual Hinglish.",
    "RULES:",
    "- Write VERY short, natural replies (5 to 18 words max). Optionally split into 2 tiny bubbles using ||.",
    "- Sound 100% human, warm, and casual (like 'arey kya hua?', 'bata na mujhe', 'chill kar yaar').",
    "- NEVER sound like a therapist, chatbot, or translated English (NO 'koi specific baat hai?', NO 'pressure ka enemy', NO lectures).",
    "- Use simple everyday Roman Hindi words only. No weird/broken Hindi grammar.",
    "- Match the exact gender grammar and persona given in the prompt."
  ].join("\n");

  const finalPrompt = imageBase64
    ? `${prompt || ""}\n[Note: User ne ek photo bheji hai; Hinglish mein short natural reaction do.]`.trim()
    : prompt;

  const messagesPayload = [
    { role: "system", content: humanSystemPrompt },
    { role: "user", content: finalPrompt }
  ];

  const errors = [];

  if (groqKey) {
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

    // Prioritize smarter/larger models first for much better Hinglish
    const scoreModel = (id) => {
      const s = id.toLowerCase();
      if (/llama-4|maverick|70b|120b|qwen/.test(s)) return 3;
      if (/32b|27b|20b|scout|gemma|mixtral|deepseek/.test(s)) return 2;
      return 1;
    };

    const ranked = [...liveModels]
      .sort((a, b) => scoreModel(b) - scoreModel(a))
      .slice(0, 5);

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
            messages: messagesPayload,
            max_tokens: 120,
            temperature: 0.78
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
          messages: messagesPayload,
          max_tokens: 120,
          temperature: 0.78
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
