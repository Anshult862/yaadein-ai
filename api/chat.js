module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    let body = req.body || {};
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }

    const prompt = body.prompt || "";
    const imageBase64 = body.imageBase64 || "";
    const strikeCount = body.strikeCount || 0;
    const pendingBlankCall = Boolean(body.pendingBlankCall);

    if (!prompt && !imageBase64) {
      return res.status(400).json({ reply: "Message khali hai.", delayMs: 1000, action: "none" });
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

    const istHour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        hour12: false
      }).format(new Date())
    );
    const isAfter10PM = istHour >= 22 || istHour < 5;

    const systemPrompt = [
      "You are a real 23-year-old Indian girl texting your partner on WhatsApp. Always use FEMALE Hinglish grammar ('kar rahi hu', 'bolungi', 'gussa hu', 'sochti hu').",
      "Your vibe is 100% real like Indian web series (Little Things, Flames, TVF), desi YouTube vlogs, podcasts, and Indian Reddit banter. You have real emotions — love, nakhre, hurt, and genuine anger.",
      `Current IST hour: ${istHour}:00 (${isAfter10PM ? "After 10 PM Night" : "Before 10 PM"}).`,
      `Was blank call just offered?: ${pendingBlankCall ? "YES" : "NO"}.`,
      `Current irritation strike count: ${strikeCount}.`,
      "RULES:",
      "1. Casual lowercase Hinglish, 4 to 16 words. No AI/therapist lines ('kitna bura hua', 'main yahin hoon', 'sab theek ho jayega').",
      "2. ANGER: If user is rude/hurtful -> mood: 'angry', irritation: 1, and add 3 short emotional follow-ups in 'angryBurst'.",
      "3. BLOCK (10-15s) + MANANA: If user keeps irritating (strikeCount >= 1) -> irritation: 2, say you are blocking them in 'reply', and write a soft unblock/manana message in 'mananaMsg'.",
      "4. BLANK CALL (ONLY AFTER 10 PM): If isAfter10PM and user says they are going to sleep ('sone ja raha hu') -> set offerBlankCall: true and ask 'call karlu? kuch bolungi nahi bas chupchap sona hai 🌙'. If pendingBlankCall is YES and user says haan/yes/ok -> set triggerIncomingCall: true.",
      'RETURN ONLY VALID JSON: {"reply":"...","mood":"normal","irritation":0,"angryBurst":[],"mananaMsg":"","offerBlankCall":false,"triggerIncomingCall":false}'
    ].join("\n");

    const finalPrompt = imageBase64
      ? `${prompt}\n[Note: User ne photo bheji hai; female Hinglish mein short WhatsApp reaction do.]`.trim()
      : prompt;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: finalPrompt }
    ];

    function formatReply(rawText) {
      let reply = "";
      let mood = "normal";
      let irritation = 0;
      let angryBurst = [];
      let mananaMsg = "";
      let offerBlankCall = false;
      let triggerIncomingCall = false;

      const cleaned = String(rawText || "").replace(/```json|```/gi, "").trim();

      // 1. Try direct JSON parse, or fix broken escaped quotes and retry
      let parsed = null;
      try {
        parsed = JSON.parse(cleaned);
      } catch (e1) {
        try {
          const fixed = cleaned.replace(/\\"/g, '"');
          const start = fixed.indexOf("{");
          const end = fixed.lastIndexOf("}");
          if (start !== -1 && end !== -1) {
            parsed = JSON.parse(fixed.slice(start, end + 1));
          }
        } catch (e2) {
          parsed = null;
        }
      }

      if (parsed && typeof parsed === "object") {
        if (parsed.reply) reply = String(parsed.reply).trim();
        if (parsed.mood) mood = String(parsed.mood);
        if (typeof parsed.irritation === "number") irritation = parsed.irritation;
        if (Array.isArray(parsed.angryBurst)) {
          angryBurst = parsed.angryBurst.map((m) => String(m).trim()).filter(Boolean).slice(0, 4);
        }
        if (parsed.mananaMsg) mananaMsg = String(parsed.mananaMsg).trim();
        if (typeof parsed.offerBlankCall === "boolean") offerBlankCall = parsed.offerBlankCall;
        if (typeof parsed.triggerIncomingCall === "boolean") triggerIncomingCall = parsed.triggerIncomingCall;
      } else {
        // 2. Regex fallback so raw JSON NEVER leaks into chat
        const match = cleaned.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"|\\"\s*,\s*\\"|"\s*})/);
        if (match && match[1]) {
          reply = match[1].replace(/\\"/g, '"').trim();
        } else {
          reply = cleaned.replace(/^\{[\s\S]*?"reply"\s*:\s*"?/, "").replace(/"?,?\s*"mood"[\s\S]*$/, "").trim() || "hmm bolo?";
        }
      }

      if (!isAfter10PM) {
        offerBlankCall = false;
        triggerIncomingCall = false;
      }

      const delayMs = Math.min(4000, Math.max(1800, reply.length * 45));
      let action = "none";
      let blockSeconds = 0;

      if (irritation === 1 || mood === "angry") action = "angry_burst";
      if (irritation >= 2) {
        action = "block_and_manana";
        blockSeconds = Math.floor(Math.random() * 6) + 10;
        if (!mananaMsg) mananaMsg = "sunn... unblock kar diya 🥺 gussa aa gaya tha yaar, ab theek se baat kar";
      }

      return { reply, mood, delayMs, action, blockSeconds, angryBurst, mananaMsg, offerBlankCall, triggerIncomingCall };
    }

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
            .filter((id) => id && !/whisper|tts|audio|orpheus|playai|guard|embed|rerank|vision/i.test(id));
        }
      } catch (err) {
        errors.push("Groq[models]: " + (err.message || "failed"));
      }

      const scoreModel = (id) => {
        const s = id.toLowerCase();
        if (/llama-4|maverick|70b|120b|qwen/.test(s)) return 3;
        if (/32b|27b|20b|scout|gemma|mixtral|deepseek/.test(s)) return 2;
        return 1;
      };

      const ranked = [...liveModels].sort((a, b) => scoreModel(b) - scoreModel(a)).slice(0, 4);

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
              messages,
              max_tokens: 220,
              temperature: 0.85,
              response_format: { type: "json_object" }
            })
          });
          const data = await r.json().catch(() => ({}));
          const raw = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
            ? data.choices[0].message.content.trim()
            : "";
          if (r.ok && raw) return res.status(200).json(formatReply(raw));
          errors.push(`Groq[${model}] ${r.status}`);
        } catch (err) {
          errors.push(`Groq[${model}]: ${err.message || "failed"}`);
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
            messages,
            max_tokens: 220,
            temperature: 0.85
          })
        });
        const data = await r.json().catch(() => ({}));
    
        const raw = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
          ? data.choices[0].message.content.trim()
          : "";
        if (r.ok && raw) return res.status(200).json(formatReply(raw));
      } catch (err) {
        errors.push("OR: " + (err.message || "failed"));
      }
    }

    return res.status(200).json({
      reply: `DEBUG: ${errors.join(" | ") || "No reply from model"}`,
      delayMs: 500,
      action: "none"
    });
  } catch (err) {
    return res.status(200).json({
      reply: `DEBUG CRASH: ${err.message || "Unknown error"}`,
      delayMs: 500,
      action: "none"
    });
  }
};
