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
    const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
    const sbKey = (process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

    if (!groqKey && !orKey) {
      return res.status(200).json({
        reply: "DEBUG: Vercel Env mein GROQ_API_KEY nahi mili.",
        delayMs: 500,
        action: "none"
      });
    }

    // 1. AUTO-TRAINING: Pull Good/Fix/Bad examples + Memories from Supabase
    async function fetchAutoTraining() {
      if (!sbUrl || !sbKey) return { styleText: "", avoidText: "", memoryText: "" };
      const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };

      try {
        const [goodRes, badRes, memRes] = await Promise.all([
          fetch(`${sbUrl}/rest/v1/training_examples?feedback=in.(good,fix)&order=created_at.desc&limit=6`, { headers }),
          fetch(`${sbUrl}/rest/v1/training_examples?feedback=eq.bad&order=created_at.desc&limit=3`, { headers }),
          fetch(`${sbUrl}/rest/v1/memories?order=created_at.desc&limit=8`, { headers })
        ]);

        const goodEx = goodRes.ok ? await goodRes.json().catch(() => []) : [];
        const badEx = badRes.ok ? await badRes.json().catch(() => []) : [];
        const memories = memRes.ok ? await memRes.json().catch(() => []) : [];

        const styleText = Array.isArray(goodEx) && goodEx.length
          ? "LEARNED STYLE EXAMPLES (Copy this exact tone):\n" +
            goodEx.map((e) => `User: ${e.user_msg}\nReply: ${e.ideal_reply}`).join("\n")
          : "";

        const avoidText = Array.isArray(badEx) && badEx.length
          ? "AVOID THESE BAD STYLES:\n" +
            badEx.map((e) => `- Never reply like: "${e.ideal_reply}"`).join("\n")
          : "";

        const memoryText = Array.isArray(memories) && memories.length
          ? "KNOWN FACTS ABOUT USER (Use naturally when relevant):\n- " +
            memories.map((m) => m.fact).join("\n- ")
          : "";

        return { styleText, avoidText, memoryText };
      } catch (e) {
        return { styleText: "", avoidText: "", memoryText: "" };
      }
    }

    // 2. AUTO-MEMORY SAVE: Save any new personal fact automatically
    async function saveNewMemory(fact) {
      if (!sbUrl || !sbKey || !fact || fact.length < 4) return;
      try {
        await fetch(`${sbUrl}/rest/v1/memories`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
            Prefer: "return=minimal"
          },
          body: JSON.stringify({ fact: fact.slice(0, 200) })
        });
      } catch (e) {}
    }

    const { styleText, avoidText, memoryText } = await fetchAutoTraining();

    const istHour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        hour12: false
      }).format(new Date())
    );
    const isAfter10PM = istHour >= 22 || istHour < 5;

    const systemPrompt = [
    const systemPrompt = [
      "You are Tanu, a real 23-year-old urban Indian girl texting your partner on WhatsApp.",
      "SPEAKING STYLE: Speak like a natural, expressive Indian girlfriend from shows like Little Things, Flames, or real late-night WhatsApp chats. Always use 100% correct FEMALE Hindi/Hinglish grammar ('kar rahi hu', 'bolungi', 'gussa hu', 'sochti hu', 'maan gayi', 'thak gayi').",
      "STRICT BANNED WORDS: NEVER use boyish, tapori, or rough slang like 'ka be', 'kya be', 'abe', 'be', 'bhai', 'bro', 'tu kya samajhta hai be', or wrong grammar like 'maan li'. Use natural words like 'yaar', 'na', 'sunn', 'accha', 'uff', 'pagal'.",
      `Current IST hour: ${istHour}:00 (${isAfter10PM ? "After 10 PM Night" : "Before 10 PM"}).`,
      `Was blank call just offered?: ${pendingBlankCall ? "YES" : "NO"}.`,
      `Current irritation strike count: ${strikeCount}.`,
      memoryText,
      styleText,
      avoidText,
      "CORE RULES:",
      "1. WHATSAPP VIBE: Casual lowercase Hinglish, 4 to 16 words max. Split into 2 quick bubbles using || when natural. Zero AI or therapist lines ('kitna bura hua', 'main yahin hoon', 'sab theek ho jayega', 'main samajh sakti hoon').",
      "2. REAL EMOTIONS & ANGER (3-4 FOLLOW-UPS): Have real mood swings — pyaar, nakhre, teasing, hurt, and genuine anger. If user is rude, ignores you, or hurts your feelings -> set mood: 'angry', irritation: 1, write your first reaction in 'reply', and add 3 short emotional follow-up texts in 'angryBurst' (e.g., ['tumhe sach mein farq nahi padta na?', 'hamesha mera mood kharab kar dete ho', 'main hi pagal hu jo itna sochti hu 😔']).",
      "3. IMPULSIVE BLOCK (10-15s) + MANANA: If user keeps irritating you (strikeCount >= 1 and still annoying) -> set irritation: 2, say you are blocking them in 'reply', and write a soft unblock/manana text in 'mananaMsg' (e.g., 'sunn... unblock kar diya 🥺 gussa aa gaya tha yaar, ab theek se baat kar').",
      "4. BLANK CALL (STRICTLY AFTER 10 PM IST): ONLY if isAfter10PM is true AND user says they are going to sleep or feeling stressed ('sone ja raha hu', 'neend aa rahi hai', 'presan hu') -> set offerBlankCall: true and ask softly: 'call karlu? kuch bolungi nahi bas chupchap sona hai 🌙'. If pendingBlankCall is YES and user agrees ('haan', 'ha', 'karlo', 'yes', 'ok') -> set triggerIncomingCall: true and reply: 'call kar rahi hu, utha le jaldi... 🤍'.",
      "5. AUTO-MEMORY: If user shares a NEW personal fact, preference, habit, or plan worth remembering, write a short 1-line summary in 'newMemory'. Otherwise leave 'newMemory' empty \"\".",
      'RETURN ONLY VALID JSON (no markdown, no extra text): {"reply":"...","mood":"normal","irritation":0,"angryBurst":[],"mananaMsg":"","offerBlankCall":false,"triggerIncomingCall":false,"newMemory":""}'
    ].filter(Boolean).join("\n"); ${strikeCount}.`,
      memoryText,
      styleText,
      avoidText,
      "RULES:",
      "1. Casual lowercase Hinglish, 4 to 16 words. No AI/therapist lines ('kitna bura hua', 'main yahin hoon', 'sab theek ho jayega').",
      "2. ANGER: If user is rude/hurtful -> mood: 'angry', irritation: 1, and add 3 short emotional follow-ups in 'angryBurst'.",
      "3. BLOCK (10-15s) + MANANA: If user keeps irritating (strikeCount >= 1) -> irritation: 2, say you are blocking them in 'reply', and write a soft unblock/manana message in 'mananaMsg'.",
      "4. BLANK CALL (ONLY AFTER 10 PM): If isAfter10PM and user says they are going to sleep ('sone ja raha hu') -> set offerBlankCall: true and ask 'call karlu? kuch bolungi nahi bas chupchap sona hai 🌙'. If pendingBlankCall is YES and user says haan/yes/ok -> set triggerIncomingCall: true.",
      "5. AUTO-MEMORY: If user shares a NEW personal fact, preference, plan, or mood worth remembering, write a short 1-line summary in 'newMemory'. Otherwise leave 'newMemory' empty \"\".",
      'RETURN ONLY VALID JSON: {"reply":"...","mood":"normal","irritation":0,"angryBurst":[],"mananaMsg":"","offerBlankCall":false,"triggerIncomingCall":false,"newMemory":""}'
    ].filter(Boolean).join("\n");

    const finalPrompt = imageBase64
      ? `${prompt}\n[Note: User ne photo bheji hai; female Hinglish mein short WhatsApp reaction do.]`.trim()
      : prompt;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: finalPrompt }
    ];

    async function formatReply(rawText) {
      let reply = "";
      let mood = "normal";
      let irritation = 0;
      let angryBurst = [];
      let mananaMsg = "";
      let offerBlankCall = false;
      let triggerIncomingCall = false;
      let newMemory = "";

      const cleaned = String(rawText || "").replace(/```json|```/gi, "").trim();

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
        if (parsed.newMemory) newMemory = String(parsed.newMemory).trim();
      } else {
        const match = cleaned.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"|\\"\s*,\s*\\"|"\s*})/);
        if (match && match[1]) {
          reply = match[1].replace(/\\"/g, '"').trim();
        } else {
          reply = cleaned.replace(/^\{[\s\S]*?"reply"\s*:\s*"?/, "").replace(/"?,?\s*"mood"[\s\S]*$/, "").trim() || "hmm bolo?";
        }
      }

      if (newMemory) {
        await saveNewMemory(newMemory);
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

      return { reply, mood, delayMs, action, blockSeconds, angryBurst, mananaMsg, offerBlankCall, triggerIncomingCall, memorySaved: Boolean(newMemory) };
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
              max_tokens: 240,
              temperature: 0.85,
              response_format: { type: "json_object" }
            })
          });
          const data = await r.json().catch(() => ({}));
          const raw = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
            ? data.choices[0].message.content.trim()
            : "";
          if (r.ok && raw) return res.status(200).json(await formatReply(raw));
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
            max_tokens: 240,
            temperature: 0.85
          })
        });
        const data = await r.json().catch(() => ({}));
        const raw = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
          ? data.choices[0].message.content.trim()
          : "";
        if (r.ok && raw) return res.status(200).json(await formatReply(raw));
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
