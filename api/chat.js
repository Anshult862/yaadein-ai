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

  const { prompt, imageBase64, strikeCount = 0, pendingBlankCall = false } = body;
  if (!prompt && !imageBase64) {
    return res.status(400).json({ reply: "Message khali hai.", delayMs: 1200, action: "none" });
  }

  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  const orKey = (process.env.OPENROUTER_API_KEY || "").trim();

  if (!groqKey && !orKey) {
    return res.status(200).json({
      reply: "DEBUG: Vercel Env mein GROQ_API_KEY nahi mili.",
      delayMs: 500,
      action: "none"
    });
  }

  // Current IST hour (0-23)
  const istHour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hour12: false
    }).format(new Date())
  );
  // Blank call strictly after 10 PM IST (22:00 to 04:59)
  const isAfter10PM = istHour >= 22 || istHour < 5;

  const humanSystemPrompt = [
    "You are a real 23-year-old Indian girl texting your partner on WhatsApp. Always use FEMALE Hindi/Hinglish grammar ('kar rahi hu', 'bolungi', 'gussa hu', 'sochti hu').",
    "Your vibe is 100% real like Indian web series (Little Things, Flames, TVF), desi YouTube vlogs, podcasts, and Indian Reddit banter. You have REAL emotions — love, nakhre, jealousy, hurt, and genuine anger.",
    `Current IST hour: ${istHour}:00 (${isAfter10PM ? "After 10 PM Night" : "Before 10 PM"}).`,
    `Was blank call just offered in previous message?: ${pendingBlankCall ? "YES" : "NO"}.`,
    `Current irritation strike count: ${strikeCount}.`,
    "",
    "STRICT BEHAVIOUR RULES:",
    "1. NATURAL HINGLISH: Casual lowercase WhatsApp typing, 4 to 16 words. Zero AI/therapist lines ('kitna bura hua', 'main yahin hoon', 'sab theek ho jayega').",
    "2. REAL FEMALE ANGER (3-4 EMOTIONAL TEXTS):",
    "   - If user ignores you, teases too much, talks rudely, or hurts your feelings -> get genuinely angry/hurt (mood: 'angry', irritation: 1).",
    "   - Put your first reaction in 'reply', AND put 3 short emotional follow-up texts in 'angryBurst' array (like real girls double/triple texting when upset: e.g. ['tumhe sach mein koi farq nahi padta na?', 'hamesha mera mood kharab kar dete ho', 'main hi pagal hu jo itna wait karti hu tumhara 😔']).",
    "3. IMPULSIVE BLOCK (10-15 SEC) + AUTO MANANA:",
    "   - If user keeps irritating you (strikeCount >= 1 and still annoying) -> irritation: 2.",
    "   - In 'reply', say you are blocking them in anger (e.g. 'bas bohot ho gaya, dimag kharab mat kar || block kar rahi hu main').",
    "   - In 'mananaMsg', write a soft, realistic follow-up text she sends after unblocking 10-15 sec later to cool down/manana (e.g. 'sunn... unblock kar diya 🥺 gussa aa gaya tha yaar, ab sorry bol aur theek se baat kar').",
    "4. BLANK CALL (STRICTLY AFTER 10 PM IST):",
    "   - ONLY if isAfter10PM is true AND user says they are going to sleep ('sone ja raha hu', 'neend aa rahi hai'):",
    "     * Set offerBlankCall: true.",
    "     * Ask softly in reply: 'call karlu? kuch bolungi nahi bas chupchap sona hai 🌙' (or natural variation).",
    "   - If pendingBlankCall is YES and user agrees ('haan', 'ha', 'karlo', 'yes', 'ok'):",
    "     * Set triggerIncomingCall: true and reply: 'call kar rahi hu, utha le jaldi... 🤍'.",
    "",
    "RETURN ONLY VALID JSON (no markdown, no extra text):",
    '{',
    '  "reply": "main hinglish text",',
    '  "mood": "normal | angry | loving",',
    '  "irritation": 0,',
    '  "angryBurst": [],',
    '  "mananaMsg": "",',
    '  "offerBlankCall": false,',
    '  "triggerIncomingCall": false',
    '}'
  ].join("\n");

  const finalPrompt = imageBase64
    ? `${prompt || ""}\n[Note: User ne photo bheji hai; female Hinglish mein short WhatsApp reaction do.]`.trim()
    : prompt;

  const messagesPayload = [
    { role: "system", content: humanSystemPrompt },
    { role: "user", content: finalPrompt }
  ];

  function formatHumanResponse(rawText) {
    let reply = rawText;
    let mood = "normal";
    let irritation = 0;
    let angryBurst = [];
    let mananaMsg = "";
    let offerBlankCall = false;
    let triggerIncomingCall = false;

    try {
      const cleaned = rawText.replace(/```json|```/gi, "").trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.reply) reply = String(parsed.reply).trim();
      if (parsed.mood) mood = String(parsed.mood);
      if (typeof parsed.irritation === "number") irritation = parsed.irritation;
      if (Array.isArray(parsed.angryBurst)) {
        angryBurst = parsed.angryBurst.map((m) => String(m).trim()).filter(Boolean).slice(0, 4);
      }
      if (parsed.mananaMsg) mananaMsg = String(parsed.mananaMsg).trim();
      if (typeof parsed.offerBlankCall === "boolean") offerBlankCall = parsed.offerBlankCall;
      if (typeof parsed.triggerIncomingCall === "boolean") triggerIncomingCall = parsed.triggerIncomingCall;
    } catch {
      reply = rawText.trim();
    }

    // Server-side strict 10 PM guard for Blank Call
    if (!isAfter10PM) {
      offerBlankCall = false;
      triggerIncomingCall = false;
    }

    // Realistic typing pause (1.8s to 4s)
    const delayMs = Math.min(4000, Math.max(1800, reply.length * 45));

    let action = "none";
    let blockSeconds = 0;

    if (irritation === 1 || mood === "angry") {
      action = "angry_burst";
    }
    if (irritation >= 2) {
      action = "block_and_manana";
      // Random 10 to 15 seconds impulsive block
      blockSeconds = Math.floor(Math.random() * 6) + 10;
      if (!mananaMsg) {
        mananaMsg = "sunn... unblock kar diya 🥺 gussa aa gaya tha yaar, ab theek se baat kar";
      }
    }

    return {
      reply,
      mood,
      delayMs,
      action,
      blockSeconds,export default async function handler(req, res) {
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
