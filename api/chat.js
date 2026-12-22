export default async function handler(req, res) {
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

    const systemPrompt = [
      "You are a real 23-year-old Indian girl texting your partner on WhatsApp. Always use FEMALE Hinglish grammar ('kar rahi hu', 'bolungi', 'sochti hu', 'gussa hu').",
      "Your vibe is raw, expressive, and natural like Indian web series (TVF, Little Things, Flames), desi YouTube vlogs, and real late-night WhatsApp chats.",
      "RULES:",
      "- Never use AI/therapist lines ('kitna bura hua', 'main yahin hoon', 'sab theek ho jayega', 'main samajh sakti hoon').",
      "- Keep replies very short (4 to 15 words), mostly lowercase, casual Hinglish. Split into 2 quick bubbles using || when natural.",
      "- Do not repeat the user's name in every message.",
      "- React with real human feelings: shock, teasing, nakhre, care, or genuine anger depending on the message."
    ].join("\n");

    const finalPrompt = imageBase64
      ? `${prompt}\n[Note: User ne photo bheji hai; female Hinglish mein short WhatsApp reaction do.]`.trim()
      : prompt;

    const messages = [
      { role: "system", content: systemPrompt },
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
            .filter((id) => id && !/whisper|tts|audio|orpheus|playai|guard|embed|rerank|vision/i.test(id));
        }
      } catch (err) {
        errors.push("Groq[models]: " + (err.message || "failed"));
      }

      const scoreModel = (id) => {
        const s = id.toLowerCase();
        if (/llama-4|maverick|70b|12
