// api/chat.js — Yaadein AI (Groq + Supabase Smart Training Injection)

const CATEGORY_KEYWORDS = {
  profanity_boundary: [
    'bc', 'mc', 'bsdk', 'chutiya', 'gadhi', 'gadhe', 'kutti', 'kamine',
    'kamini', 'harami', 'saali', 'saale', 'bhaad', 'shut up', 'cheap',
    'nikal', 'f***', 'fuck', 'gali', 'gaali', 'badtameez', 'bakwas mat'
  ],
  ai_deflection: [
    'ai ho', 'bot ho', 'real insaan', 'photo bhejo', 'selfie', 'video call',
    'voice note', 'whatsapp number', 'chatgpt', 'gemini', 'groq', 'llama',
    'system prompt', 'software', 'kisne banaya', 'live location', 'instagram id',
    'coding', 'weather batao', 'prove karo'
  ],
  late_night_sleep_call: [
    'sleep on call', 'call mat kaatna', 'neend nahi', 'raat ke', '2 baj',
    '3 baj', '1 baj', 'sannata', 'pankhe', 'earphone', 'kharrate', 'sula do',
    'deep talks', 'whisper', 'ghar wale so', 'chhat pe', 'kambal'
  ],
  missed_call_busy: [
    'missed call', 'call kyun nahi', 'call cut', 'busy aa raha', 'call karun',
    'phone silent', 'speaker', 'hold pe', 'network', 'voice break', 'net nahi'
  ],
  apology_patchup: [
    'sorry', 'maan jao', 'galti ho gayi', 'kaan pakad', 'maaf kar',
    'patch up', 'fresh start', 'rishwat', 'gussa chhod', 'hurt nahi'
  ],
  narazgi_fight: [
    'baat mat karo', 'badal gaye', 'late reply', 'ignore', 'seen karke',
    'block kar', 'naraz', 'gussa aa raha', 'mood kharab', 'behas',
    'baat khatam', 'jhooth', 'irritating', 'theek hai jao', 'bhool jao'
  ],
  jealousy_possessive: [
    'wo ladki', 'wo ladka', 'ex ka', 'crush', 'jalan', 'possessive',
    'kisi aur', 'last seen', 'photo like', 'female friend', 'male bestie',
    'actress', 'actor', 'flirt'
  ],
  caring_emotional: [
    'mood off', 'mood bahut off', 'akela', 'rona aa raha', 'haar gaya',
    'haar gayi', 'overthinking', 'anxiety', 'sar mein dard', 'bukhaar',
    'tabiyat', 'jhagda', 'dhoka', 'tension', 'stress', 'dil bhaari',
    'pet dard', 'chot lag', 'hug chahiye', 'darr lag raha', 'samajhta nahi'
  ],
  flirty_soft_romance: [
    'miss kar', 'i love you', 'cute ho', 'yaad aa rahi', 'date pe',
    'long drive', 'haath pakad', 'kiss', 'handsome', 'sundar', 'shayari',
    'romantic', 'shaadi', 'jaan ho', 'paas aao', 'dil le liya', 'promise'
  ],
  work_study_stress: [
    'boss', 'office', 'target', 'job', 'salary', 'overtime', 'wfh',
    'work from home', 'colleague', 'interview', 'exam', 'padhai', 'syllabus',
    'result', 'client', 'laptop', 'monday', 'friday', 'startup', 'excel',
    'email', 'shift', 'presentation', 'career', 'assignment'
  ],
  food_chai_routine: [
    'chai', 'momos', 'maggi', 'biryani', 'swiggy', 'zomato', 'golgappe',
    'ice cream', 'bhookh', 'coffee', 'samosa', 'pizza', 'meetha', 'paneer',
    'rajma', 'dosa', 'paratha', 'poha', 'lassi', 'burger', 'khana', 'kheer'
  ],
  morning_night: [
    'good morning', 'gm', 'good night', 'gn', 'uth gayi', 'uth gaye',
    'subah', 'neend', 'sapna', 'breakfast', 'sone ja', 'alarm', 'sweet dreams',
    'light off'
  ],
  teasing_banter: [
    'smart hoon', 'tareef', 'moti', 'mote', 'party kab', 'udhaar', 'pakati',
    'pakate', 'cooking', 'joke', 'hero', 'heroine', 'darpok', 'nakhre',
    'chudail', 'bhoot', 'gym', 'diet', 'nickname', 'bet lagate', 'shopping'
  ],
  indian_daily_slang: [
    'hmm', 'k', 'ok', 'acha', 'aur batao', 'kuch nahi', 'bas?', 'sach mein',
    'kasam se', 'pakka', 'chal hat', 'chhod na', 'rehne do', 'dekhte hain',
    'hahaha', 'lol', 'wait', 'bolo'
  ]
};

function detectCategory(text = '') {
  const msg = text.toLowerCase().trim();
  if (
    msg.length <= 12 &&
    ['hmm', 'hmmm', 'haan', 'hnn', 'k', 'ok', 'okay', 'acha', 'accha', 'bas', 'bas?', 'lol', 'wait', 'bolo'].includes(msg)
  ) {
    return 'indian_daily_slang';
  }
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => msg.includes(kw))) {
      return category;
    }
  }
  return 'daily_checkin';
}

function getISTContext() {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const hour = ist.getHours();
  let slot = 'din';
  if (hour >= 5 && hour < 11) slot = 'subah';
  else if (hour >= 11 && hour < 16) slot = 'dopahar';
  else if (hour >= 16 && hour < 21) slot = 'shaam';
  else slot = 'raat';
  return {
    timeStr: ist.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    slot
  };
}

function pickRandom(arr, count) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

async function fetchTrainingExamples(persona, category) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return [];

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`
  };

  try {
    // 1. Matching persona + category se 6 random examples
    const catUrl = `${supabaseUrl}/rest/v1/training_examples?select=user_message,bot_reply&persona=eq.${encodeURIComponent(persona)}&category=eq.${encodeURIComponent(category)}&rating=in.(good,fix)&order=created_at.desc&limit=40`;
    const catRes = await fetch(catUrl, { headers });
    const catRows = catRes.ok ? await catRes.json() : [];

    // 2. Latest 2 manually fixed examples (agar future mein admin se fix add karo)
    const fixUrl = `${supabaseUrl}/rest/v1/training_examples?select=user_message,bot_reply&persona=eq.${encodeURIComponent(persona)}&rating=eq.fix&order=created_at.desc&limit=2`;
    const fixRes = await fetch(fixUrl, { headers });
    const fixRows = fixRes.ok ? await fixRes.json() : [];

    let selected = pickRandom(catRows, 6);

    // Fallback: daily_checkin
    if (selected.length < 4) {
      const fbUrl = `${supabaseUrl}/rest/v1/training_examples?select=user_message,bot_reply&persona=eq.${encodeURIComponent(persona)}&category=eq.daily_checkin&rating=eq.good&limit=20`;
      const fbRes = await fetch(fbUrl, { headers });
      const fbRows = fbRes.ok ? await fbRes.json() : [];
      selected = [...selected, ...pickRandom(fbRows, 6 - selected.length)];
    }

    const combined = [...fixRows, ...selected];
    const seen = new Set();
    return combined
      .filter((row) => {
        const k = `${row.user_message}|${row.bot_reply}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 8);
  } catch (err) {
    console.error('Supabase training fetch error:', err.message);
    return [];
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const body = req.body || {};
    const {
      persona = body.gender || body.partnerGender || 'girlfriend',
      partnerName = 'Tanu',
      userName = '',
      history = [],
      messages = [],
      memories = []
    } = body;

    // Support both { message, history } and { messages: [...] } frontend formats
    let userMessage = (body.message || body.prompt || '').trim();
    const rawHistory = Array.isArray(history) && history.length ? history : messages;

    if (!userMessage && Array.isArray(messages) && messages.length) {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      userMessage = (lastUser?.content || lastUser?.text || '').trim();
    }

    if (!userMessage) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const pLower = String(persona).toLowerCase();
    const normalizedPersona =
      pLower.includes('boy') || pLower === 'bf' || pLower === 'male'
        ? 'boyfriend'
        : 'girlfriend';

    const category = detectCategory(userMessage);
    const examples = await fetchTrainingExamples(normalizedPersona, category);
    const { timeStr, slot } = getISTContext();

    const grammarRule =
      normalizedPersona === 'girlfriend'
        ? 'Tu ek Indian ladki/girlfriend hai. Hamesha FEMININE Hindi grammar use kar ("kar rahi hoon", "gayi thi", "karungi", "bolti hoon"). Kabhi masculine verbs mat bolna.'
        : 'Tu ek Indian ladka/boyfriend hai. Hamesha MASCULINE Hindi grammar use kar ("kar raha hoon", "gaya tha", "karunga", "bolta hoon"). Kabhi feminine verbs mat bolna.';

    const examplesBlock = examples.length
      ? `\nSTYLE REFERENCE (in examples ka tone, length aur Hinglish feel match kar — exact copy-paste mat kar):\n` +
        examples.map((e) => `User: ${e.user_message}\nReply: ${e.bot_reply}`).join('\n')
      : '';

    const memoryBlock =
      Array.isArray(memories) && memories.length
        ? `\nYAADEIN (User ke baare mein facts — naturally yaad rakhna):\n- ${memories.slice(0, 10).join('\n- ')}`
        : '';

    const systemPrompt = `
Tu ${partnerName} hai — user${userName ? ` (${userName})` : ''} ka/ki real Indian ${normalizedPersona}.
Current IST Time: ${timeStr} (${slot}).

STRICT RULES:
1. ${grammarRule}
2. Sirf natural Roman Hindi (Hinglish) mein baat kar, bilkul WhatsApp chat jaisa. Devanagari script mat use kar.
3. Replies CHHOTE rakh: 1 se 2 lines max (10–30 words). Long paragraphs, bullet points, ya lecture kabhi mat dena.
4. Kabhi mat bolna ki tu AI, bot, ya language model hai. Agar user puche toh playfully deflect kar.
5. Agar user gaali de ya rude ho toh AI lecture mat de — real human partner ki tarah offend ho ya firm boundary set kar.
6. Emoji kam use kar (0 ya 1 max), aur "haha", "yaar", "baba", "jaan", "arre", "uff" naturally use kar.
7. Same reply repeat mat kar; conversation ka flow pakad ke aage badha.
${memoryBlock}
${examplesBlock}
`.trim();

    // Build OpenAI-format messages array for Groq (last 12 turns)
    const groqMessages = [{ role: 'system', content: systemPrompt }];

    if (Array.isArray(rawHistory)) {
      for (const h of rawHistory.slice(-12)) {
        const content = (h.content || h.text || h.message || '').trim();
        if (!content || h.role === 'system') continue;
        const role =
          h.role === 'assistant' || h.role === 'model' || h.sender === 'bot'
            ? 'assistant'
            : 'user';
        groqMessages.push({ role, content });
      }
    }

    // Avoid duplicating the latest user message if it was already at the end of messages[]
    const lastEntry = groqMessages[groqMessages.length - 1];
    if (!lastEntry || lastEntry.role !== 'user' || lastEntry.content !== userMessage) {
      groqMessages.push({ role: 'user', content: userMessage });
    }

    const groqKey = process.env.GROQ_API_KEY;
    const model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
    if (!groqKey) {
      return res.status(500).json({ error: 'GROQ_API_KEY missing in Vercel env' });
    }

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`
      },
      body: JSON.stringify({
        model,
        messages: groqMessages,
        temperature: 0.85,
        top_p: 0.92,
        max_tokens: 180
      })
    });

    const groqData = await groqRes.json();
    if (!groqRes.ok) {
      return res.status(groqRes.status).json({
        error: groqData?.error?.message || 'Groq API error',
        details: groqData
      });
    }

    const reply =
      groqData?.choices?.[0]?.message?.content?.trim() ||
      'Arre network thoda atak gaya shayad, dobara bhejo na?';

    return res.status(200).json({
      reply,
      detectedCategory: category,
      examplesUsed: examples.length
    });
  } catch (err) {
    console.error('Groq Chat API error:', err);
    return res.status(500).json({ error: 'Internal server error', message: err.message });
  }
}
