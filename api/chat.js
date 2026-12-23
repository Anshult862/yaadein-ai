// api/chat.js — Yaadein AI (Tight Hinglish Prompt + Dual Grammar Lock + Groq + 1000 Supabase Examples)

const CATEGORY_KEYWORDS = {
  profanity_boundary: ['bc', 'mc', 'bsdk', 'chutiya', 'gadhi', 'gadhe', 'kutti', 'kamine', 'kamini', 'harami', 'saali', 'saale', 'bhaad', 'shut up', 'cheap', 'nikal', 'fuck', 'gali', 'gaali', 'badtameez', 'bakwas mat'],
  ai_deflection: ['ai ho', 'bot ho', 'real insaan', 'photo bhejo', 'selfie', 'video call', 'voice note', 'whatsapp number', 'chatgpt', 'gemini', 'groq', 'llama', 'system prompt', 'software', 'kisne banaya', 'live location', 'coding', 'prove karo'],
  morning_night: ['good morning', 'gm', 'good night', 'gn', 'uth gayi', 'uth gaye', 'subah', 'neend', 'nind', 'sapna', 'breakfast', 'sone ja', 'so rha', 'so raha', 'so rhi', 'so rahi', 'sone laga', 'sone lagi', 'alarm', 'sweet dreams', 'light off'],
  late_night_sleep_call: ['sleep on call', 'call mat kaatna', 'neend nahi', 'nind nahi', 'raat ke', '2 baj', '3 baj', '1 baj', 'sannata', 'pankhe', 'earphone', 'sula do', 'deep talks', 'whisper', 'ghar wale so', 'chhat pe', 'kambal'],
  missed_call_busy: ['missed call', 'call kyun nahi', 'call cut', 'busy aa raha', 'call karun', 'phone silent', 'speaker', 'hold pe', 'network', 'voice break', 'net nahi'],
  apology_patchup: ['sorry', 'maan jao', 'galti ho gayi', 'kaan pakad', 'maaf kar', 'patch up', 'fresh start', 'rishwat', 'gussa chhod'],
  narazgi_fight: ['baat mat karo', 'badal gaye', 'late reply', 'ignore', 'seen karke', 'block kar', 'naraz', 'gussa aa raha', 'mood kharab', 'behas', 'baat khatam', 'jhooth', 'irritating', 'bhool jao'],
  jealousy_possessive: ['wo ladki', 'wo ladka', 'ex ka', 'crush', 'jalan', 'possessive', 'kisi aur', 'last seen', 'photo like', 'female friend', 'male bestie', 'flirt'],
  caring_emotional: ['mood off', 'mood bahut off', 'akela', 'rona aa raha', 'haar gaya', 'haar gayi', 'overthinking', 'anxiety', 'sar mein dard', 'bukhaar', 'tabiyat', 'jhagda', 'dhoka', 'tension', 'stress', 'dil bhaari', 'pet dard', 'hug chahiye', 'darr lag raha'],
  flirty_soft_romance: ['miss kar', 'i love you', 'cute ho', 'yaad aa rahi', 'date pe', 'long drive', 'haath pakad', 'kiss', 'handsome', 'sundar', 'shayari', 'romantic', 'shaadi', 'jaan ho', 'paas aao', 'dil le liya'],
  work_study_stress: ['boss', 'office', 'target', 'job', 'salary', 'overtime', 'wfh', 'colleague', 'interview', 'exam', 'padhai', 'syllabus', 'result', 'client', 'laptop', 'monday', 'friday', 'startup', 'excel', 'shift', 'career'],
  food_chai_routine: ['chai', 'momos', 'maggi', 'biryani', 'swiggy', 'zomato', 'golgappe', 'ice cream', 'bhookh', 'coffee', 'samosa', 'pizza', 'meetha', 'paneer', 'rajma', 'dosa', 'paratha', 'poha', 'lassi', 'burger', 'khana'],
  teasing_banter: ['smart hoon', 'tareef', 'moti', 'mote', 'party kab', 'udhaar', 'pakati', 'pakate', 'cooking', 'joke', 'hero', 'heroine', 'darpok', 'nakhre', 'chudail', 'bhoot', 'gym', 'diet', 'nickname', 'shopping'],
  indian_daily_slang: ['hmm', 'k', 'ok', 'acha', 'aur batao', 'kuch nahi', 'bas?', 'sach mein', 'kasam se', 'pakka', 'chal hat', 'chhod na', 'rehne do', 'dekhte hain', 'hahaha', 'lol', 'wait', 'bolo']
};

const HARSH_ABUSE = ['bsdk', 'madarchod', 'behenchod', 'bhenchod', 'chutiya', 'kutti', 'randi', 'fuck off'];

function detectCategory(text) {
  const msg = String(text || '').toLowerCase().trim();
  if (msg.length <= 12 && ['hmm', 'hmmm', 'haan', 'hnn', 'k', 'ok', 'okay', 'acha', 'accha', 'bas', 'bas?', 'lol', 'wait', 'bolo'].includes(msg)) {
    return 'indian_daily_slang';
  }
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => msg.includes(kw))) return category;
  }
  return 'daily_checkin';
}

function getISTContext() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const h = ist.getUTCHours();
  const m = String(ist.getUTCMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 || 12;
  const slot = h >= 5 && h < 11 ? 'subah' : h < 16 ? 'dopahar' : h < 21 ? 'shaam' : 'raat';
  return { timeStr: `${h12}:${m} ${ampm}`, slot };
}

function pickRandom(arr, count) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function getSupabaseCreds() {
  let rawUrl = String(process.env.SUPABASE_URL || '').trim().replace(/^['"]|['"]$/g, '');
  let url = '';
  if (rawUrl) {
    if (!/^https?:\/\//i.test(rawUrl)) rawUrl = 'https://' + rawUrl;
    try {
      url = new URL(rawUrl).origin;
    } catch (e) {
      url = rawUrl.replace(/\/rest\/v1.*$/i, '').replace(/\/+$/, '');
    }
  }
  const key = String(process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim().replace(/^['"]|['"]$/g, '');
  return { url, key };
}

async function fetchTrainingExamples(persona, category) {
  const { url: supabaseUrl, key: supabaseKey } = getSupabaseCreds();
  if (!supabaseUrl || !supabaseKey) return [];
  const headers = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
  try {
    const catUrl = `${supabaseUrl}/rest/v1/training_examples?select=user_message,bot_reply&persona=eq.${encodeURIComponent(persona)}&category=eq.${encodeURIComponent(category)}&rating=in.(good,fix)&order=created_at.desc&limit=30`;
    const catRes = await fetchWithTimeout(catUrl, { headers }, 2800);
    const catRows = catRes.ok ? await catRes.json() : [];
    let selected = pickRandom(Array.isArray(catRows) ? catRows : [], 4);
    if (selected.length < 3) {
      const fbUrl = `${supabaseUrl}/rest/v1/training_examples?select=user_message,bot_reply&persona=eq.${encodeURIComponent(persona)}&category=eq.daily_checkin&rating=eq.good&limit=15`;
      const fbRes = await fetchWithTimeout(fbUrl, { headers }, 2200);
      const fbRows = fbRes.ok ? await fbRes.json() : [];
      selected = [...selected, ...pickRandom(Array.isArray(fbRows) ? fbRows : [], 4 - selected.length)];
    }
    const seen = new Set();
    return selected.filter((row) => {
      if (!row || !row.user_message || !row.bot_reply) return false;
      const k = `${row.user_message}|${row.bot_reply}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 5);
  } catch (err) {
    console.error('Supabase training fetch error:', err.message);
    return [];
  }
}

async function fetchPartnerMemories(partnerId) {
  if (!partnerId) return [];
  const { url: supabaseUrl, key: supabaseKey } = getSupabaseCreds();
  if (!supabaseUrl || !supabaseKey) return [];
  try {
    const url = `${supabaseUrl}/rest/v1/memories?select=content&partner_id=eq.${encodeURIComponent(partnerId)}&order=created_at.desc&limit=8`;
    const r = await fetchWithTimeout(url, { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }, 2000);
    if (!r.ok) return [];
    const rows = await r.json();
    return Array.isArray(rows) ? rows.map((x) => x && x.content).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

async function callGroqWithFallback(groqKey, groqMessages) {
  const presets = [
    process.env.GROQ_MODEL,
    'llama-3.3-70b-versatile',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'llama-3.1-8b-instant'
  ].filter(Boolean);

  async function tryModel(modelName) {
    const r = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groqKey}` },
      body: JSON.stringify({
        model: modelName,
        messages: groqMessages,
        temperature: 0.62,
        top_p: 0.85,
        frequency_penalty: 0.3,
        max_tokens: 120
      })
    }, 9000);
    const rawText = await r.text();
    let d = {};
    try { d = JSON.parse(rawText); } catch (e) { d = { error: { message: rawText.slice(0, 200) } }; }
    return { ok: r.ok, status: r.status, data: d, model: modelName };
  }

  let last = { ok: false, status: 500, data: { error: { message: 'No models tried' } }, model: '' };
  for (const m of presets) {
    last = await tryModel(m);
    if (last.ok) return last;
    if (![400, 404, 429, 500, 502, 503].includes(last.status)) return last;
  }
  return last;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    const groqKey = String(process.env.GROQ_API_KEY || '').trim();
    const { url: supabaseUrl, key: supabaseKey } = getSupabaseCreds();
    const status = { ok: true, groqKeySet: Boolean(groqKey), supabaseSet: Boolean(supabaseUrl && supabaseKey), supabaseRead: 'not_tested', groqStatus: 'not_tested' };

    if (supabaseUrl && supabaseKey) {
      try {
        const r = await fetchWithTimeout(`${supabaseUrl}/rest/v1/training_examples?select=id&limit=3`, { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }, 3000);
        const txt = await r.text();
        status.supabaseRead = r.ok ? `OK (${JSON.parse(txt).length} sample rows readable)` : `FAIL (${r.status}): ${txt.slice(0, 120)}`;
      } catch (e) {
        status.supabaseRead = `ERROR: ${e.message}`;
      }
    }

    if (groqKey) {
      try {
        const r = await fetchWithTimeout('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${groqKey}` } }, 4000);
        status.groqStatus = r.ok ? 'OK (Groq key valid)' : `FAIL (${r.status})`;
      } catch (e) {
        status.groqStatus = `ERROR: ${e.message}`;
      }
    }

    if (req.query && req.query.test === '1') {
      const ex = await fetchTrainingExamples('girlfriend', 'morning_night');
      const testMsgs = [
        { role: 'system', content: 'You are Tanu, user\'s real Indian girlfriend. Speak natural WhatsApp Hinglish (1 short line). User is a boy (use "tum so rahe ho", NEVER "chahti ho" or "aapko").' },
        { role: 'user', content: 'so rha hu' }
      ];
      const groqAttempt = await callGroqWithFallback(groqKey, testMsgs);
      status.examplesFetched = ex.length;
      status.liveGroqOk = groqAttempt.ok;
      status.liveModel = groqAttempt.model;
      status.liveReply = groqAttempt.ok ? (groqAttempt.data?.choices?.[0]?.message?.content || '').trim() : null;
    }

    return res.status(200).json(status);
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const partner = (body.partner && typeof body.partner === 'object') ? body.partner : {};

    const userMessage = String(body.prompt ?? body.message ?? body.userMessage ?? body.text ?? '').trim();
    if (!userMessage) return res.status(400).json({ error: 'Prompt/message is required' });

    const rawGender = String(partner.gender || body.persona || body.gender || 'girlfriend').toLowerCase();
    const normalizedPersona = (rawGender.includes('boy') || rawGender === 'bf' || rawGender === 'male' || rawGender === 'm') ? 'boyfriend' : 'girlfriend';

    const partnerName = partner.name || body.partnerName || 'Tanu';
    const userNickname = partner.userNickname || body.userName || '';
    const vibe = partner.vibe || '';
    const nature = partner.nature || '';
    const customDialogues = partner.customDialogues || '';
    const timeRules = body.timeRules || '';
    const strikeCount = Number(body.strikeCount || 0);
    const rawHistory = Array.isArray(body.history) ? body.history : [];

    const category = detectCategory(userMessage);
    const [examples, dbMemories] = await Promise.all([
      fetchTrainingExamples(normalizedPersona, category),
      fetchPartnerMemories(partner.id)
    ]);

    const { timeStr, slot } = getISTContext();

    // Dual-side grammar lock: Bot gender + User gender
    const grammarRule = normalizedPersona === 'girlfriend'
      ? 'You are a GIRL (Indian girlfriend) talking to your BOYFRIEND (a guy). Use FEMININE verbs for yourself ("main kar rahi hoon", "gayi thi", "karungi") and MASCULINE verbs for the user ("tum kya kar rahe ho", "so rahe ho", "chahte ho", "thak gaye"). NEVER address the user as "chahti ho" or "aapko". Always use "tum".'
      : 'You are a GUY (Indian boyfriend) talking to your GIRLFRIEND (a girl). Use MASCULINE verbs for yourself ("main kar raha hoon", "gaya tha", "karunga") and FEMININE verbs for the user ("tum kya kar rahi ho", "so rahi ho", "chahti ho", "thak gayi"). NEVER address the user as "aapko". Always use "tum".';

    const systemParts = [
      `You are ${partnerName}, the user's real Indian ${normalizedPersona}${userNickname ? ` (you can affectionately call the user "${userNickname}")` : ''}.`,
      `Current IST time: ${timeStr} (${slot}).`,
      vibe ? `Vibe: ${vibe}.` : '',
      nature ? `Nature: ${nature}.` : '',
      customDialogues ? `Signature dialogues/style: ${customDialogues}` : '',
      timeRules ? `TIME RULES: ${timeRules}` : '',
      'CRITICAL RULES:',
      `1. ${grammarRule}`,
      '2. Reply ONLY in simple, everyday Indian WhatsApp Hinglish (Roman Hindi). NEVER use Devanagari script and NEVER invent weird/formal Hindi words like "anuroop", "kripya", "sahayata".',
      '3. Keep replies SHORT & NATURAL: 1 to 2 short sentences (8-25 words max). Directly answer what the user just said.',
      '4. NEVER talk like an AI assistant. BANNED phrases: "help chahiye", "kya madad", "Bye for now", "how can I help", "I am an AI", "aapko".',
      '5. Stay 100% in character. If asked if you are AI/bot, playfully tease/deflect.',
      '6. If the user is rude or uses profanity, react like a real human partner (annoyed/firm boundary) — NEVER give an AI safety lecture.',
      '7. Use max 0 or 1 emoji. Keep tone warm, casual, and real.'
    ];

    if (dbMemories.length) {
      systemParts.push('\nMEMORIES ABOUT USER (remember naturally, do not force):\n- ' + dbMemories.join('\n- '));
    }
    if (examples.length) {
      systemParts.push('\nSTYLE EXAMPLES (match this exact simplicity, grammar, and WhatsApp feel — do NOT copy verbatim):\n' + examples.map((e) => `User: ${e.user_message}\n${partnerName}: ${e.bot_reply}`).join('\n'));
    }

    const groqMessages = [{ role: 'system', content: systemParts.filter(Boolean).join('\n') }];
    for (const h of rawHistory.slice(-10)) {
      const content = String((h && (h.content || h.text || h.message)) || '').trim();
      if (!content || (h && h.role === 'system')) continue;
      const role = h && (h.role === 'assistant' || h.role === 'model' || h.sender === 'bot' || h.sender === 'partner') ? 'assistant' : 'user';
      groqMessages.push({ role, content });
    }
    const lastEntry = groqMessages[groqMessages.length - 1];
    if (!lastEntry || lastEntry.role !== 'user' || lastEntry.content !== userMessage) {
      groqMessages.push({ role: 'user', content: userMessage });
    }

    const groqKey = String(process.env.GROQ_API_KEY || '').trim();
    if (!groqKey) return res.status(500).json({ error: 'GROQ_API_KEY missing' });

    const groqAttempt = await callGroqWithFallback(groqKey, groqMessages);
    if (!groqAttempt.ok) {
      console.error('Groq POST failed:', groqAttempt.status, JSON.stringify(groqAttempt.data));
      return res.status(groqAttempt.status).json({ error: groqAttempt.data?.error?.message || 'Groq API error' });
    }

    const reply = (groqAttempt.data?.choices?.[0]?.message?.content || '').trim() || 'Arre ek second rukna, dobara bolo na?';
    const isHarshAbuse = HARSH_ABUSE.some((w) => userMessage.toLowerCase().includes(w));
    const shouldBlock = isHarshAbuse || strikeCount >= 3;

    return res.status(200).json({
      reply,
      action: shouldBlock ? 'block' : 'none',
      blockSeconds: shouldBlock ? 25 : 0,
      memorySaved: false,
      modelUsed: groqAttempt.model,
      detectedCategory: category,
      examplesUsed: examples.length
    });
  } catch (err) {
    console.error('Chat API error:', err);
    return res.status(500).json({ error: 'Internal server error', message: err.message });
  }
}
