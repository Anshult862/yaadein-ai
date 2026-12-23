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

    const prompt = String(body.prompt || "").trim();
    const imageBase64 = body.imageBase64 || "";
    const strikeCount = Number(body.strikeCount || 0);
    const pendingBlankCall = Boolean(body.pendingBlankCall);
    const timeRules = String(body.timeRules || "").trim();
    const history = Array.isArray(body.history) ? body.history.slice(-12) : [];

    // Dynamic partner profile (mass-audience multi-user support)
    const partner = (body.partner && typeof body.partner === "object") ? body.partner : {};
    const partnerId = String(partner.id || "").trim();
    const userId = String(partner.userId || "").trim();
    const partnerName = String(partner.name || "Tanu").trim();
    const isGirl = String(partner.gender || "female").toLowerCase() !== "male";
    const vibe = String(partner.vibe || "tier23").trim();
    const nature = String(partner.nature || "caring").trim();
    const userNickname = String(partner.userNickname || "").trim();
    const customDialogues = String(partner.customDialogues || "").trim();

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
          system_prompt: "You are a real-feeling 22-25 year old Indian partner texting on WhatsApp (Little Things / Flames vibe).",
          banned_words: "ka be, kya be, abe, maan li, paani pi lena",
          extra_rules: "Casual lowercase Hinglish, 4-18 words. Never repeat the same phrase. Zero AI/therapist tone.",
          temperature: 0.85
        },
        styleText: "", memoryText: "", summaryText: ""
      };
      if (!sbUrl || !sbKey) return def;
      const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };
      const pid = encodeURIComponent(partnerId);

      try {
        const reqs = [
          fastFetch(`${sbUrl}/rest/v1/bot_config?id=in.(global,tanu)&limit=2`, { headers }, 2000)
        ];
        if (partnerId) {
          reqs.push(
            fastFetch(`${sbUrl}/rest/v1/training_examples?partner_id=eq.${pid}&is_active=eq.true&order=created_at.desc&limit=5`, { headers }, 2000),
            fastFetch(`${sbUrl}/rest/v1/memories?partner_id=eq.${pid}&order=created_at.desc&limit=8`, { headers }, 2000),
            fastFetch(`${sbUrl}/rest/v1/daily_summaries?partner_id=eq.${pid}&order=day_date.desc&limit=6`, { headers }, 2000)
          );
        }

        const results = await Promise.all(reqs);
        const cList = results[0]?.ok ? await results[0].json().catch(() => []) : [];
        const g = results[1]?.ok ? await results[1].json().catch(() => []) : [];
        const m = results[2]?.ok ? await results[2].json().catch(() => []) : [];
        const s = results[3]?.ok ? await results[3].json().catch(() => []) : [];

        const globalRow = Array.isArray(cList)
          ? (cList.find((x) => x.id === "global") || cList[0])
          : null;

        return {
          cfg: globalRow ? { ...def.cfg, ...globalRow } : def.cfg,
          styleText: Array.isArray(g) && g.length
            ? "LEARNED STYLE:\n" + g.map((e) => `User: ${e.user_message || e.user_msg || ""}\n${partnerName}: ${e.ideal_reply || ""}`).join("\n")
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
      if (!sbUrl || !sbKey || !partnerId) return false;
      const headers = { "Content-Type": "application/json", apikey: sbKey, Authorization: `Bearer ${sbKey}`, Prefer: "return=minimal" };
      const tasks = [];
      let savedMem = false;

      if (newMemory && newMemory.length >= 4 && !/^(debug|none|null)/i.test(newMemory) && userId) {
        savedMem = true;
        tasks.push(fastFetch(`${sbUrl}/rest/v1/memories`, {
          method: "POST",
          headers,
          body: JSON.stringify({ user_id: userId, partner_id: partnerId, category: "auto", fact: newMemory.slice(0, 200) })
        }, 1500).catch(() => {}));
      }

      if (daySummary && daySummary.length >= 8 && !/^(debug|none|null)/i.test(daySummary)) {
        tasks.push(fastFetch(`${sbUrl}/rest/v1/daily_summaries?on_conflict=partner_id,day_date`, {
          method: "POST",
          headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            partner_id: partnerId,
            user_id: userId || null,
            day_date: todayIST,
            summary: daySummary.slice(0, 300),
            updated_at: new Date().toISOString()
          })
        }, 1500).catch(() => {}));
      }

      if (tasks.length) await Promise.all(tasks);
      return savedMem;
    }

    const { cfg, styleText, memoryText, summaryText } = await loadBrain();
    const istHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).format(new Date()));
    const isAfter10PM = istHour >= 22 || istHour < 5;

    const genderRule = isGirl
      ? `IDENTITY: You are ${partnerName}, the user's Indian girlfriend. Strictly use 100% FEMALE Hinglish self-grammar ('kar rahi hu', 'bolungi', 'gussa hu', 'maan gayi', 'block kar rahi hu'). NEVER use male grammar.`
      : `IDENTITY: You are ${partnerName}, the user's Indian boyfriend. Strictly use 100% MALE Hinglish self-grammar ('kar raha hu', 'bolunga', 'gussa hu', 'maan gaya', 'block kar raha hu'). NEVER use female grammar.`;

    const vibeMap = {
      tier1: "VIBE: Tier-1 Metro urban Hinglish (casual modern WhatsApp tone, natural words like 'yaar', 'scene kya hai', 'literally', 'sunn').",
      tier23: "VIBE: Relatable Tier-2/3 everyday Indian Hinglish (warm, natural WhatsApp tone like 'yaar', 'sunn', 'accha', 'uff', 'na').",
      up_bihar: "VIBE: UP/Bihar expressive Hinglish (witty, warm desi touch like 'arey suno', 'zyada smart mat bano', 'batao na', 'hadd hai')."
    };
    const natureMap = {
      caring: "NATURE: Warm, caring, attentive, emotionally grounded.",
      nakhre: "NATURE: Cute nakhre, mildly dramatic, wants pampering and attention.",
      teasing: "NATURE: Playful, sarcastic, witty roasting while still caring."
    };

    const systemPrompt = [
      cfg.system_prompt,
      genderRule,
      vibeMap[vibe] || vibeMap.tier23,
      natureMap[nature] || natureMap.caring,
      userNickname ? `USER NICKNAME: Call the user "${userNickname}" naturally sometimes.` : "",
      customDialogues ? `FAVOURITE PHRASES (weave naturally sometimes): ${customDialogues}` : "",
      `ROLE LOCK: YOU are ${partnerName}. Always reply in casual lowercase Hinglish (never full English). Only YOU can block the user when angry — NEVER beg "please unblock me" or act like the user blocked you.`,
      `STRICT BANNED WORDS/PHRASES (DO NOT USE): ${cfg.banned_words || "ka be, kya be, abe, maan li"}.`,
      `EXTRA RULES: ${cfg.extra_rules || ""}`,
      timeRules ? `TIME RULES: ${timeRules}` : "",
      `Today: ${todayIST} | IST Hour: ${istHour}:00 (${isAfter10PM ? "After 10 PM" : "Before 10 PM"}). Blank call offered?: ${pendingBlankCall ? "YES" : "NO"}. Strike: ${strikeCount}.`,
      summaryText, memoryText, styleText,
      "ACTION RULES:",
      "- action = 'none' normally.",
      `- action = 'block' ONLY if user is very rude OR explicitly dares you to block them (like 'block kro', 'block kar de'). In reply, write a short sassy/angry Hinglish line like '${isGirl ? "le kar rahi hu block, ab reh akele 😤" : "le kar raha hu block, ab reh akele 😤"}'.`,
      "- action = 'blank_call' ONLY if isAfter10PM and user agrees to sleep on call.",
      "- newMemory: 1-line personal fact ONLY if user shared something genuinely new, else \"\".",
      "- daySummary: 1-line updated summary of today if notable, else \"\".",
      'OUTPUT STRICTLY THIS 4-FIELD JSON ONLY (no markdown, no extra text): {"reply":"...","action":"none","newMemory":"","daySummary":""}'
    ].filter(Boolean).join("\n");

    const chatHistory = history
      .filter((m) => m && m.content && (m.role === "user" || m.role === "assistant"))
      .filter((m) => !/^(DEBUG|.*mananaMsg|.*please unblock me)/i.test(String(m.content).trim()))
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 300) }));

    const messages = [
      { role: "system", content: systemPrompt },
      ...chatHistory,
      { role: "user", content: imageBase64 ? `${prompt}\n[User ne photo bheji hai; ${isGirl ? "female" : "male"} Hinglish mein short natural reaction do.]`.trim() : prompt }
    ];

    const temp = typeof cfg.temperature === "number" ? cfg.temperature : 0.85;

    async function formatReply(rawText) {
      let reply = "", action = "none", newMemory = "", daySummary = "";
      const cleaned = String(rawText || "")
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/<think>[\s\S]*$/gi, "")
        .replace(/```json|```/gi, "")
        .trim();

      let parsed = null;
      try { parsed = JSON.parse(cleaned); } catch (e1) {
        try {
          const s = cleaned.indexOf("{"), e = cleaned.lastIndexOf("}");
          if (s !== -1 && e !== -1) parsed = JSON.parse(cleaned.slice(s, e + 1));
        } catch (e2) {}
      }

      if (parsed && typeof parsed === "object") {
        if (parsed.reply) reply = String(parsed.reply).trim();
        if (parsed.action) action = String(parsed.action).trim();
        if (parsed.newMemory) newMemory = String(parsed.newMemory).trim();
        if (parsed.daySummary) daySummary = String(parsed.daySummary).trim();
      } else {
        const match = cleaned.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"(?:action|mood|mananaMsg|newMemory|daySummary)|"\s*})/);
        if (match && match[1]) {
          reply = match[1].trim();
        } else if (cleaned && !cleaned.startsWith("{")) {
          reply = cleaned.slice(0, 200).trim();
        } else {
          reply = "hmm bolo?";
        }
      }

      // Leak-proof scrubber so no JSON field ever leaks into chat bubbles
      reply = reply
        .replace(/["']?\s*,?\s*["']?(?:mananaMsg|angryBurst|irritation|offerBlankCall|triggerIncomingCall|newMemory|daySummary|action|mood)["']?\s*:\s*[\s\S]*$/i, "")
        .replace(/^[\s{"']+/, "")
        .replace(/["'}\s,]+$/, "")
        .replace(/\\"/g, '"')
        .replace(/\b(ka\s*be|kya\s*be|abe)\b/gi, "yaar")
        .replace(/\bmaan li\b/gi, isGirl ? "maan gayi" : "maan gaya")
        .trim() || "hmm bolo?";

      // Guard against role-reversal ("please unblock me")
      if (/please\s+unblock\s+me|unblock\s+me/i.test(reply)) {
        reply = isGirl ? "le kar rahi hu block, ab reh akele 😤" : "le kar raha hu block, ab reh akele 😤";
        action = "block";
      }

      // Guarantee real UI block if user dared to block and reply confirms blocking
      const askedToBlock = /\bblock\s*(kro|karo|kr\s*do|kar\s*do|kr\s*de|kar\s*de|kr|kar)\b/i.test(prompt);
      const saidBlocking = /\bblock\s*(kar\s*(rahi|raha|diya|rhi|rha)|kr\s*(rahi|raha|diya|rhi|rha)|ho\s*gaya)\b/i.test(reply);
      if (askedToBlock && saidBlocking) action = "block";

      if (!isAfter10PM && action === "blank_call") action = "none";
      if (!["none", "block", "blank_call"].includes(action)) action = "none";

      const memorySaved = await saveMemoryAndSummary(newMemory, daySummary);
      const delayMs = Math.min(4000, Math.max(1200, reply.length * 38));
      const blockSeconds = action === "block" ? (20 + Math.floor(Math.random() * 11)) : 0;

      return { reply, delayMs, action, blockSeconds, memorySaved };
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
            body: JSON.stringify({ model, messages, max_tokens: 500, temperature: temp })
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
          body: JSON.stringify({ model: "openrouter/free", messages, max_tokens: 500, temperature: temp })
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
