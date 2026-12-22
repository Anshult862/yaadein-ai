export default async function handler(req, res) {
  // Android / WebView / Capacitor CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { prompt, imageBase64, imageMimeType } = req.body || {};
  if (!prompt && !imageBase64) {
    return res.status(400).json({ error: "Missing prompt or image" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      reply: "Vercel par GEMINI_API_KEY set nahi hai. Project Settings -> Environment Variables mein add karo."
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

  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts }],
              generationConfig: { maxOutputTokens: 240, temperature: 0.85 }
            })
          }
        );

        if (r.ok) {
          const data = await r.json();
          const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (reply) return res.status(200).json({ reply });
        }

        if (r.status === 429 || r.status === 503) {
          await new Promise((ok) => setTimeout(ok, 800 * (attempt + 1)));
          continue;
        }
        break;
      } catch {
        await new Promise((ok) => setTimeout(ok, 600));
      }
    }
  }

  return res.status(200).json({
    reply: "Network thoda slow lag raha hai, ek second baad fir bolna?"
  });
}
