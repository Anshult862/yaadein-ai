let cachedGroqModels = null;

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    let body = req.body || {};
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }

    const prompt = body.prompt || "";
    const imageBase64 = body.imageBase64 || "";
    const strikeCount = body.strikeCount || 0;
    const pendingBlankCall = Boolean(body.pendingBlankCall);
    const history = Array.isArray(body.history) ? body.history.slice(-12) : [];

    if (!prompt && !imageBase64) {
      return res.status(400).json({ reply: "Message khali hai.", delayMs: 1000, action: "none" });
    }

    const groqKey = (process.env.GROQ_API_KEY || "").trim();
    const orKey = (process.env.OPENROUTER_API_KEY || "").trim();
    const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
    const sbKey = (process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

    if (!groqKey && !orKey) {
      return res.status(200).json({ reply: "DEBUG: GROQ_API_KEY missing.", delayMs: 500, action: "none" });
    }

    async function fastFetch(url, options = {}, ms = 2500) {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), ms);
      try { return await fetch(url, { ...options, signal: c.signal }); }
      finally { clearTimeout(t); }
    }

    const todayIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    async function loadBrain() {
      const def = {
        cfg: {
          system_prompt: "You are Tanu, a real 23-year-old urban Indian girl texting your partner on WhatsApp. Use FEMALE Hinglish grammar.",
          banned_words: "ka be, kya be, abe, maan li",
          extra_rules: "Casual lowercase Hinglish, 4-16 words. Avoid repeating the same phrase.",
          temperature: 0.85
        },
        styleText: "", memoryText: "", summaryText: ""
      };
      if (!sbUrl || !sbKey) return def;
      const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };
      try {
        const [cR, gR, mR, sR] = await Promise.all([
          fastFetch(`${sbUrl}/rest/v1/bot_config?id=eq.tanu&limit=1`, { headers }, 2000),
          fastFetch(`${sbUrl}/rest/v1/training_examples?is_active=eq.true&order=created_at.desc&limit=5`, { headers }, 2000),
          fastFetch(`${sbUrl}/rest/v1/memories?order=created_at.desc&limit=6`, { headers }, 2000),
          fastFetch(`${sbUrl}/rest/v1/daily_summaries?order=day_date.desc&limit=6`, { headers }, 2000)
        ]);
        const c = cR.ok ? await cR.json().catch(() => []) : [];
        const g = gR.ok ? await gR.json().catch(() => []) : [];
        const m = mR.ok ? await mR.json().catch(() => []) : [];
        const s = sR.ok ? await sR.json().catch(() => []) : [];

        return {
          cfg: (Array.isArray(c) && c[0]) ? { ...def.cfg, ...c[0] } : def.cfg,
          styleText: Array.isArray(g) && g.length
            ? "LEARNED STYLE:\n" + g.map((e) => `User: ${e.user_message || e.user_msg || ""}\nReply: ${e.ideal_reply || ""}`).join("\n")
            : "",
          memoryText: Array.isArray(m) && m.length
            ? "USER FACTS:\n- " + m.map((x) => x.fact).filter(Boolean).join("\n- ")
            : "",
          summaryText: Array.isArray(s) && s.length
            ? "PAST 5-6 DAYS CONTEXT:\n" + s.slice().reverse().map((x) => `- ${x.day_date}: ${x.summary}`).join("\n")
            : ""
        };
      } catch (e) { return def; }
    }

    async function saveMemoryAndSummary(newMemory, daySummary) {
      if (!sbUrl || !sbKey) return;
      const headers = { "Content-Type": "application/json", apikey: sbKey, Authorization: `Bearer ${sbKey}`, Prefer: "return=minimal" };
      const tasks = [];
      if (newMemory && newMemory.length >= 4 && !/^debug/i.test(newMemory)) {
        tasks.push(fastFetch(`${sbUrl}/rest/v1/memories`, {
          method: "POST", headers, body: JSON.stringify({ fact: newMemory.slice(0, 200) })
        }, 1500).catch(() => {}));
      }
      if (daySummary && daySummary.length >= 8 && !/^debug/i.test(daySummary)) {
        tasks.push(fastFetch(`${sbUrl}/rest/v1/daily_summaries?on_conflict=day_date`, {
          method: "POST",
          headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ day_date: todayIST, summary: daySummary.slice(0, 300), updated_at: new Date().toISOString() })
        }, 1500).catch(() => {}));
      }
      if (tasks.length) await Promise.all(tasks);
    }

    const { cfg, styleText, memoryText, summaryText } = await loadBrain();
    const istHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).format(new Date()));
    const isAfter10PM = istHour >= 22 || istHour < 5;

    const systemPrompt = [
      cfg.system_prompt,
      `STRICT BANNED WORDS/PHRASES (DO NOT USE): ${cfg.banned_words || "ka be, kya be, abe, maan li"}. You can naturally use 'yaar', 'bhai', 'na', 'sunn', 'accha', 'uff', 'pagal'.`,
      `EXTRA RULES: ${cfg.extra_rules || ""}`,
      `Today: ${todayIST} | IST Hour: ${istHour}:00 (${isAfter10PM ? "After 10 PM" : "Before 10 PM"}). Blank call offered?: ${pendingBlankCall ? "YES" : "NO"}. Strike: ${strikeCount}.`,
      summaryText, memoryText, styleText,
      "CORE MECHANICS:",
      "1. ANGER: If user is rude -> mood: 'angry', irritation: 1, add 3 short follow-ups in 'angryBurst'.",
      "2. BLOCK + MANANA: If strikeCount >= 1 and still annoying -> irritation: 2, say blocking in 'reply', soft unblock text in 'mananaMsg'.",
      "3. BLANK CALL (AFTER 10 PM ONLY): If isAfter10PM and user says 'sone ja raha hu' -> offerBlankCall: true, ask 'call karlu? kuch bolungi nahi bas chupchap sona hai 🌙'. If pendingBlankCall is YES and user agrees -> triggerIncomingCall: true.",
      "4. AUTO-MEMORY: If user shares a NEW personal fact/habit, put 1-line summary in 'newMemory', else \"\".",
      "5. DAILY SUMMARY: If something notable happened today (mood, plan, fight, topic), put a 1-2 line updated summary of today in 'daySummary', else \"\".",
      'RETURN ONLY VALID JSON (no markdown, no extra text): {"reply":"...","mood":"normal","irritation":0,"angryBurst":[],"mananaMsg":"","offerBlankCall":false,"triggerIncomingCall":false,"newMemory":"","daySummary":""}'
    ].filter(Boolean).join("\n");

    const chatHistory = history
      .filter((m) => m && m.content && (m.role === "user" || m.role === "assistant") && !/^DEBUG/i.test(String(m.content).trim()))
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 300) }));

    const messages = [
      { role: "system", content: systemPrompt },
      ...chatHistory,
      { role: "user", content: imageBase64 ? `${prompt}\n[User ne photo bheji hai; female Hinglish mein short reaction do.]`.trim() : prompt }
    ];

    const temp = typeof cfg.temperature === "number" ? cfg.temperature : 0.85;

    async function formatReply(rawText) {
      let reply = "", mood = "normal", irritation = 0, angryBurst = [], mananaMsg = "", offerBlankCall = false, triggerIncomingCall = false, newMemory = "", daySummary = "";
      const cleaned = String(rawText || "")
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/<think>[\s\S]*$/gi, "")
        .replace(/```json|```/gi, "")
        .trim();

      let parsed = null;
      try { parsed = JSON.parse(cleaned); } catch (e1) {
        try {
          const fixed = cleaned.replace(/\\"/g, '"');
          const s = fixed.indexOf("{"), e = fixed.lastIndexOf("}");
          if (s !== -1 && e !== -1) parsed = JSON.parse(fixed.slice(s, e + 1));
        } catch (e2) {}
      }

      if (parsed && typeof parsed === "object") {
        if (parsed.reply) reply = String(parsed.reply).trim();
        if (parsed.mood) mood = String(parsed.mood);
        if (typeof parsed.irritation === "number") irritation = parsed.irritation;
        if (Array.isArray(parsed.angryBurst)) angryBurst = parsed.angryBurst.map((m) => String(m).trim()).filter(Boolean).slice(0, 4);
        if (parsed.mananaMsg) mananaMsg = String(parsed.mananaMsg).trim();
        if (typeof parsed.offerBlankCall === "boolean") offerBlankCall = parsed.offerBlankCall;
        if (typeof parsed.triggerIncomingCall === "boolean") triggerIncomingCall = parsed.triggerIncomingCall;
        if (parsed.newMemory) newMemory = String(parsed.newMemory).trim();
        if (parsed.daySummary) daySummary = String(parsed.daySummary).trim();
      } else {
        const match = cleaned.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"|\\"\s*,\s*\\"|"\s*})/);
        if (match && match[1]) {
          reply = match[1].replace(/\\"/g, '"').trim();
        } else if (cleaned && !cleaned.startsWith("{")) {
          reply = cleaned.slice(0, 220).trim();
        } else {
          reply = "hmm bolo?";
        }
      }

      reply = reply.replace(/\b(ka\s*be|kya\s*be|abe)\b/gi, "yaar").replace(/\bmaan li\b/gi, "maan gayi");
      await saveMemoryAndSummary(newMemory, daySummary);
      if (!isAfter10PM) { offerBlankCall = false; triggerIncomingCall = false; }

      const delayMs = Math.min(4000, Math.max(1800, reply.length * 45));
      let action = "none", blockSeconds = 0;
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
      if (!cachedGroqModels || !cachedGroqModels.length) {
        try {
          const mr = await fastFetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${groqKey}` } }, 2500);
          const mdata = await mr.json().catch(() => ({}));
          if (mr.ok && Array.isArray(mdata.data)) {
            const score = (id) => (/llama-4|maverick|70b|120b|qwen/i.test(id) ? 3 : /32b|27b|20b|scout|gemma|mixtral|deepseek/i.test(id) ? 2 : 1);
            cachedGroqModels = mdata.data
              .map((m) => m.id)
              .filter((id) => id && !/whisper|tts|audio|orpheus|playai|guard|embed|rerank|vision/i.test(id))
              .sort((a, b) => score(b) - score(a))
              .slice(0, 3);
          }
        } catch (err) { errors.push("Groq[models]: " + (err.message || "timeout")); }
      }

      for (const model of (cachedGroqModels || [])) {
        try {
          const r = await fastFetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
            body: JSON.stringify({ model, messages, max_tokens: 700, temperature: temp })
          }, 5000);
          const data = await r.json().catch(() => ({}));
          const raw = data?.choices?.[0]?.message?.content?.trim() || "";
          if (r.ok && raw) return res.status(200).json(await formatReply(raw));
          const errMsg = data?.error?.message ? ` (${String(data.error.message).slice(0, 80)})` : "";
          errors.push(`Groq[${model}] ${r.status}${errMsg}`);
        } catch (err) { errors.push(`Groq[${model}]: ${err.message || "timeout"}`); }
      }
    }

    if (orKey) {
      try {
        const r = await fastFetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${orKey}` },
          body: JSON.stringify({ model: "openrouter/free", messages, max_tokens: 700, temperature: temp })
        }, 5000);
        const data = await r.json().catch(() => ({}));
        const raw = data?.choices?.[0]?.message?.content?.trim() || "";
        if (r.ok && raw) return res.status(200).json(await formatReply(raw));
        const errMsg = data?.error?.message ? ` (${String(data.error.message).slice(0, 80)})` : "";
        errors.push(`OR ${r.status}${errMsg}`);
      } catch (err) { errors.push(`OR: ${err.message || "timeout"}`); }
    }

    return res.status(200).json({ reply: `DEBUG: ${errors.join(" | ") || "No reply"}`, delayMs: 500, action: "none" });
  } catch (err) {
    return res.status(200).json({ reply: `DEBUG CRASH: ${err.message || "Unknown"}`, delayMs: 500, action: "none" });
  }
};
