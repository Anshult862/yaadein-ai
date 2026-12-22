export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  let body = req.body || {};
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const { prompt, imageBase64, imageMimeType } = body;
  if (!prompt && !imageBase64) {
    return res.status(400).json({ reply: "DEBUG: Message khali gaya hai (missing prompt)." });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(200).json({
      reply: "DEBUG: Vercel par GEMINI_API_KEY nahi mili. Settings -> Environment Variables mein add karke Redeploy karo."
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
    for (let attempt = 0; attempt < 2; attempt++) {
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
          const cand = data?.candidates?.[0];
          const text = (cand?.content?.parts || [])
            .filter((p) => !p.thought && typeof p.text === "string")
            .map((p) => p.text)
            .join("")
            .trim();

          if (text) return { ok: true, reply: text };

          const reason = cand?.finishReason || data?.promptFeedback?.blockReason || "empty response";
          return { ok: false, fatal: false, error: `HTTP 200 but no text (${reason})` };
        }

        const errMsg = data?.error?.message || `HTTP ${r.status}`;
        if (r.status === 429 || r.status === 503) {
          if (attempt === 0) {
            await new Promise((ok) => setTimeout(ok, 700));
            continue;
          }
          return { ok: false, fatal: false, error: `${r.status}: ${errMsg}` };
        }

        if ((r.status === 400 && /api key/i.test(errMsg)) || r.status === 403) {
          return { ok: false, fatal: true, error: `${r.status}: ${errMsg}` };
        }

        return { ok: false, fatal: false, error: `${r.status}: ${errMsg}` };
      } catch (err) {
        if (attempt === 0) {
          await new Promise((ok) => setTimeout(ok, 500));
          continue;
        }
        return { ok: false, fatal: false, error: err?.message || "Network error" };
      }
    }
    return { ok: false, fatal: false, error: "Unknown error" };
  }

  const modelsToTry = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastError = "";
  let lastModel = "";
  const tried = new Set();

  for (const model of modelsToTry) {
    tried.add(model);
    lastModel = model;
    const out = await tryModel(model);
    if (out.ok) return res.status(200).json({ reply: out.reply });
    lastError = out.error;
    if (out.fatal) {
      return res.status(200).json({ reply: `DEBUG [${model}]: ${lastError}` });
    }
  }

  try {
    const lr = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
    );
    const ldata = await lr.json().catch(() => ({}));
    if (lr.ok && Array.isArray(ldata.models)) {
      const liveModels = ldata.models
        .filter(
          (m) =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes("generateContent") &&
            /flash/i.test(m.name) &&
            !/image|tts|audio|live|embed|thinking|robotics|computer-use|exp/i.test(m.name)
        )
        .map((m) => m.name.replace(/^models\//, ""))
        .filter((name) => !tried.has(name))
        .sort()
        .reverse()
        .slice(0, 3);

      for (const model of liveModels) {
        lastModel = model;
        const out = await tryModel(model);
        if (out.ok) return res.status(200).json({ reply: out.reply });
        lastError = out.error;
        if (out.fatal) break;
      }
    } else if (!lr.ok) {
      lastError = `${lr.status}: ${ldata?.error?.message || lastError}`;
    }
  } catch (err) {
    lastError = err?.message || lastError;
  }

  return res.status(200).json({
    reply: `DEBUG [${lastModel}]: ${lastError}`
  });
}
