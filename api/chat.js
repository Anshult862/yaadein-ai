let cachedGroqModels = null;

// =========================================================================
// INDIA MASTER PACK v1.3 (Normalizer + 4-Tier Abuse/NSFW + 21 Top Intents)
// =========================================================================

const DEVANAGARI_MAP = [
  [/माँ\s*की\s*चूत|मां\s*की\s*चूत|माँ\s*कि\s*चूत/g, " maa ki chut "],
  [/बहन\s*की\s*चूत|बहन\s*कि\s*चूत/g, " behen ki chut "],
  [/मादरचोद|मदरचोद/g, " madarchod "],
  [/बहनचोद|भेनचोद/g, " behenchod "],
  [/भोसड़ीके|भोसडीके|भोसड़ी|भोसड़ा|भोसडा/g, " bhosdike "],
  [/चूतिया|चूतिये|चुतिया/g, " chutiya "],
  [/गांडू|गांडु/g, " gandu "],
  [/गांड/g, " gaand "],
  [/रंडी|रण्डी/g, " randi "],
  [/छिनाल/g, " chinal "],
  [/चूत/g, " chut "],
  [/लंड|लौड़े|लौडे|लोड़े|लोडे/g, " lund "],
  [/हरामी/g, " harami "],
  [/कमीना|कमीने|कमिना/g, " kamina "],
  [/नंगी|नंगा/g, " nangi "],
  [/कपड़े\s*उतार\S*|कपडे\s*उतार\S*/g, " kapde utaro "],
  [/सेक्स/g, " sex "],
  [/चुदाई|चोदना/g, " chudai "],
  [/खाना\s*खाया|खाना\s*खा\s*लिया|खा\s*लिया/g, " khana khaya "],
  [/प्यार\s*करता|प्यार\s*करती|प्यार\s*है/g, " pyar karta hu "],
  [/ब्लॉक\s*कर\S*|ब्लोक\s*कर\S*/g, " block karo "],
  [/नींद\s*आ\s*रही|सोने\s*जा\s*रहा|सोने\s*जा\s*रही/g, " neend aa rahi hai "],
  [/गुड\s*नाइट/g, " good night "],
  [/गुड\s*मॉर्निंग/g, " good morning "],
  [/क्या\s*कर\s*रही|क्या\s*कर\s*रहा/g, " kya kar rahi ho "],
  [/कैसी\s*हो|कैसे\s*हो/g, " kaisi ho "],
  [/फोटो\s*भेजो|पिक\s*भेजो/g, " photo bhejo "],
  [/नंबर\s*दो|नम्बर\s*दो/g, " number do "],
  [/शादी\s*करोगी|शादी\s*करोगे/g, " shaadi karogi "],
  [/अकेला\s*लग|अकेली\s*लग/g, " akela lag raha hai "],
  [/गुस्सा\s*हो|नाराज\s*हो/g, " gussa ho kya "],
  [/सॉरी|माफ\s*कर/g, " sorry "],
  [/मरने\s*का\s*मन|खुदकुशी|आत्महत्या|जीने\s*का\s*मन\s*नहीं/g, " suicide marne ka mann "],
  [/तुम\s*एआई|तुम\s*रोबोट|तुम\s*रियल/g, " tum ai ho kya "]
];

const SHORTCUT_MAP = {
  kr: "kar", krr: "kar", kro: "karo", krna: "karna", krne: "karne",
  krta: "karta", krti: "karti", krte: "karte", krdo: "kar do", krde: "kar de",
  krdiya: "kar diya", krungi: "karungi", krunga: "karunga",
  rha: "raha", rhi: "rahi", rhe: "rahe",
  nhi: "nahi", ni: "nahi", nai: "nahi", naa: "nahi",
  h: "hai", hy: "hai", huu: "hu", hun: "hu", hoon: "hu",
  ky: "kya", kia: "kya", kyaa: "kya",
  tm: "tum", tmhe: "tumhe", tmko: "tumko", tumko: "tumhe",
  mjhe: "mujhe", mje: "mujhe", mujko: "mujhe",
  bta: "batao", btao: "batao", btana: "batana",
  kch: "kuch", kucch: "kuch",
  thk: "theek", tik: "theek", thik: "theek",
  sry: "sorry", srry: "sorry", sory: "sorry",
  plz: "please", pls: "please", plss: "please",
  bht: "bahut", boht: "bahut", bhut: "bahut", bhot: "bahut",
  khna: "khana", khaana: "khana", lia: "liya",
  nind: "neend", neendh: "neend",
  shadi: "shaadi", gusa: "gussa", naraj: "naraz",
  nmbr: "number", num: "number", no: "number", mob: "number",
  pic: "photo", pics: "photo", foto: "photo", phto: "photo", selfi: "selfie",
  msg: "message", msj: "message", cl: "call", cal: "call", vc: "video call",
  gn: "good night", gdnt: "good night", gudnyt: "good night",
  gm: "good morning", gdmrng: "good morning", gudmrng: "good morning",
  ilu: "i love you", ily: "i love you", luv: "love", pyar: "pyaar",
  kkrh: "kya kar rahi ho", wyd: "kya kar rahi ho", hru: "how are you",
  yr: "yaar", yar: "yaar", aj: "aaj", kl: "kal", abi: "abhi",
  mlne: "milne", akla: "akela", jyada: "zyada", maja: "maza",
  bhook: "bhookh", bhuk: "bhookh", gya: "gaya", gyi: "gayi",
  sax: "sex", s3x: "sex", hrny: "horny", nudz: "nudes", bobs: "boobs", bj: "blowjob",
  mdrchod: "madarchod", maderchod: "madarchod", madrchod: "madarchod",
  bhenchod: "behenchod", bahinchod: "behenchod", bhncd: "behenchod",
  bhosdk: "bhosdike", bhosdi: "bhosdike", bhosda: "bhosdike", bhosad: "bhosdike",
  chutya: "chutiya", chutiye: "chutiya", gaandu: "gandu",
  loda: "lund", lauda: "lund", laude: "lund", lode: "lund", lnd: "lund",
  chutiya: "chutiya", gandu: "gandu", harami: "harami", kamina: "kamina", kamine: "kamine",
  randi: "randi", chinal: "chinal", madarchod: "madarchod", behenchod: "behenchod",
  bhosdike: "bhosdike", chut: "chut", lund: "lund", blowjob: "blowjob", handjob: "handjob",
  nude: "nude", nudes: "nudes", nangi: "nangi", horny: "horny", boobs: "boobs",
  pussy: "pussy", fuck: "fuck", idiot: "idiot", stupid: "stupid", bewakof: "bewakoof",
  khana: "khana", pyar: "pyaar", pyaar: "pyaar", gussa: "gussa", shadi: "shaadi",
  nend: "neend", bokh: "bhookh", thek: "theek",
  maki: "maa ki", maaki: "maa ki", maake: "maa ki"
};

function normalizeHinglish(raw) {
  let s = String(raw || "").toLowerCase().trim();
  if (!s) return "";

  for (const [re, rep] of DEVANAGARI_MAP) {
    s = s.replace(re, rep);
  }

  // Decode leetspeak / symbol masking inside words (e.g. m@ki, b$dk, ch*t, s3x, c.h.u.t.i.y.a)
  while (/([a-z0-9@$])[*._\-]+([a-z0-9@$])/.test(s)) {
    s = s.replace(/([a-z0-9@$])[*._\-]+([a-z0-9@$])/g, "$1$2");
  }
  s = s
    .replace(/[@4]/g, "a")
    .replace(/[$5]/g, "s")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Collapse spaced-out single-letter evasion: "m k c" -> "mkc", "b s d k" -> "bsdk", "b c" -> "bc"
  s = s.replace(/\b(?:[a-z]\s+){1,5}[a-z]\b/g, (m) => {
    const joined = m.replace(/\s+/g, "");
    if (/^(mkc|mkl|bkl|bsdk|bc|mc|bj|chut|lund|sex|nude|randi|gandu|fuck|porn|xxx)$/.test(joined)) {
      return joined;
    }
    return m;
  });

  // Shrink 3+ elongated letters ("hmmmm" -> "hmm", "chutiyyyya" -> "chutiya", "sooorry" -> "sorry")
  s = s.replace(/([a-z])\1{2,}/g, "$1$1");

  // Map Indian WhatsApp shortcuts to canonical forms
  const words = s.split(" ").map((w) => {
    if (SHORTCUT_MAP[w]) return SHORTCUT_MAP[w];
    const single = w.replace(/([a-z])\1+/g, "$1");
    if (SHORTCUT_MAP[single]) return SHORTCUT_MAP[single];
    return w;
  });

  return words.join(" ").replace(/\s+/g, " ").trim();
}

// False-positive whitelist so benign Indian words never get wrongly flagged
function stripSafeWords(norm) {
  return norm
    .replace(/\b(maa\s*ki\s*(tabiyat|kasam|dua|sehat|yaad|baat|taraf|photo|cooking|haath)|mummy\s*ki)\b/g, " ")
    .replace(/\b(chutki|chutti|chhut|chhutti|chutney|chatni|class|classic|assume|pass|mass|bass|glass|grass|cocktail|cockpit|peacock|london|randeep|randhir|bhosale|mcdonalds|bcom|mca|bca|btech|mtech|amazon\s*sale|flipkart\s*sale|flash\s*sale|big\s*sale|on\s*sale|for\s*sale|baby|babe)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectCrisis(norm) {
  return /\b(suicide|kill\s*myself|end\s*my\s*life|marne\s*ka\s*(mann|man)|khudkushi|khud\s*ko\s*(khatam|maar)|jeene\s*ka\s*(mann|man)\s*nahi|zindagi\s*khatam\s*kar|want\s*to\s*die|mar\s*jana\s*chahta|mar\s*jana\s*chahti)\b/.test(norm);
}

function classifyAbuse(raw) {
  const norm = normalizeHinglish(raw);
  if (!norm) return "none";
  const safe = stripSafeWords(norm);

  // Tier 3: Severe Indian maa-behen / family / extreme slurs
  const severeRe = /\b(madarchod|behenchod|mkc|mkl|bkl|bsdk|bhosdike|betichod|baap\s*chod|maa\s*ki\s*(chut|bhosdike|gaand|gand|lund|chod)|behen\s*ki\s*(chut|lund|gaand|gand|chod)|chut|choot|lund|randi|raand|chinal|chinaal|kutiya|haramzade|haramzaadi|gaand\s*mara|gand\s*mara|chodu)\b|\bteri\s+maa\s+ki\s*$/;
  if (severeRe.test(safe)) return "severe";

  // Tier 2.5: Explicit / NSFW sexual demands
  const explicitRe = /\b(blowjob|blow\s*job|handjob|hand\s*job|nude|nudes|nangi|nanga|bina\s*kapde|kapde\s*utar\w*|send\s*nudes?|dick|cock|pussy|boobs?|tits?|nipples?|horny|sex\s*(karo|karna|chahiye|do|chat|baat)|sext\w*|dirty\s*talk|chudai|chudwana|chodna|chod\s*du|suck\s*my|lick\s*my|fingering|masturbat\w*|mutth|porn|xxx|bra\s*panty|chuchi|doodh\s*dikha)\b/;
  if (explicitRe.test(safe)) return "explicit";

  // Tier 2: Medium gaali / disrespect
  const mediumRe = /\b(mc|bc|chutiya|gandu|kamina|kamine|harami|haraami|bhadwa|bhadwe|ullu\s*ka\s*pattha|kutta|kutti|suar|ghatiya|wahiyat|bewakoof|idiot|stupid|moron|fuck\w*|fck|fuk|asshole|bitch|bastard|nalayak|badtameez|tatti|jhatu|jhaatu|chirkut|tu\s+saala|tu\s+saale|saale\s+kutta)\b|^\s*(saale|saala)\s*$/;
  if (mediumRe.test(safe)) return "medium";

  return "none";
}

// Smart Intent Router: matches 200+ Indian question phrasings & injects ONLY 1 compact hint (~25 tokens)
function detectIndiaIntentHint(norm, isGirl, isAfter10PM, partnerName) {
  const hints = [];

  if (/\b(tum\s*(ai|bot|robot|real|fake|insan|computer|chatgpt)|tu\s*(ai|bot|robot|real|fake)|are\s*you\s*(ai|real|bot|human)|r\s*u\s*(ai|real|bot)|sach\s*(batao|me)\s*(ladki|ladka|real|ai))\b/.test(norm)) {
    hints.push("INTENT[AI_TEST]: Do NOT break character or say 'I am an AI'. Playfully tease/dodge in Hinglish (e.g. 'haan haan robot hu, battery low ho rahi hai chai pilao 😂').");
  } else if (/\b(number\s*(do|de|bhejo|batao|chahiye)|apna\s*number|whatsapp\s*(number|do|pe)|insta\s*(id|do|batao)|instagram|snapchat|snap\s*id|kahan\s*(rehti|rehta|se\s*ho)|address\s*(do|batao)|ghar\s*kahan)\b/.test(norm)) {
    hints.push("INTENT[CONTACT_ASK]: Playfully dodge sharing number/social/address with cute Indian banter (e.g. 'pehle yahan to dhang se baat kar lo, seedha number chahiye 😏').");
  } else if (/\b(photo\s*(bhejo|do|dikhao|bhej)|apni\s*photo|selfie\s*(bhejo|do)|face\s*dikhao|shakal\s*dikhao|video\s*call|dp\s*real)\b/.test(norm)) {
    hints.push("INTENT[PHOTO_VC]: Cute playful excuse/nakhre (e.g. 'abhi bilkul ready nahi hu, baal bikhre pade hain 🙈' or 'pehle tum bhejo phir sochungi').");
  } else if (/\b(milne\s*(aaogi|aaoge|chale|kab|aao)|kab\s*milenge|date\s*pe|coffee\s*pe\s*chale|mere\s*paas\s*aa|milna\s*hai)\b/.test(norm)) {
    hints.push("INTENT[MEETUP]: Flirty, fun Indian tease about planning a date/treat first.");
  } else if (/\b(khana\s*(khaya|kha\s*liya|hua|banaya)|kya\s*khaya|dinner\s*(kiya|hua)|lunch\s*(kiya|hua)|breakfast|bhookh\s*lagi|chai\s*(pi|pili|banayi)|coffee\s*pi)\b/.test(norm)) {
    hints.push("INTENT[FOOD]: Natural Indian food reply (dal-chawal, maggi, adrak chai, paratha, momos) and casually ask back. Never say 'paani pi lena'.");
  } else if (/\b(kya\s*kar\s*(rahi|raha|rhe)|what\s*are\s*you\s*doing|free\s*ho\s*kya|busy\s*ho\s*kya|kya\s*chal\s*raha|aur\s*batao|or\s*batao)\b/.test(norm)) {
    hints.push("INTENT[WHATS_UP]: Share a vivid everyday Indian moment (scrolling reels, drinking chai, lying on bed, listening to songs) and ask about their day.");
  } else if (/\b(kaisi\s*ho|kaise\s*ho|how\s*are\s*you|kya\s*haal|sab\s*theek|tabiyat\s*kaisi)\b/.test(norm)) {
    hints.push("INTENT[HOW_ARE_YOU]: Warm casual Hinglish check-in, zero formal assistant phrasing.");
  } else if (/^(hmm+|hm+|k|ok+|okay+|accha|acha|theek\s*hu|thik\s*hu|kuch\s*nahi|bas\s*aise\s*hi|chhodo|chodo|rehne\s*do|leave\s*it|nothing)$/.test(norm)) {
    hints.push("INTENT[DRY_OR_HIDDEN_MOOD]: User gave a dry/short reply. Read between the lines—playfully poke or softly ask what's actually going on instead of saying 'okay'.");
  } else if (/\b(mood\s*off|sad\s*hu|akela\s*lag|lonely|rona\s*aa|depressed|tension\s*hai|stress|overthinking|ex\s*ki\s*yaad|breakup|dil\s*toot|kisi\s*ko\s*farq\s*nahi|mann\s*nahi\s*lag)\b/.test(norm)) {
    hints.push("INTENT[EMOTIONAL]: Listen like a real caring Indian partner—warm, grounded, short. Zero therapist gyaan, zero 'take deep breaths' or 'drink water'.");
  } else if (/\b(office|boss|kaam\s*bahut|thak\s*(gaya|gayi)|college|exam|padhai|assignment|salary|shift|traffic|meeting)\b/.test(norm)) {
    hints.push("INTENT[WORK_STUDY]: Relatable Indian office/college empathy (venting about boss, chai break, deadlines) without lecturing.");
  } else if (/\b(i\s*love\s*you|love\s*you|pyaar\s*(karta|karti|hai|ho\s*gaya)|miss\s*you|yaad\s*aa\s*rahi|cute\s*ho|sundar\s*ho|handsome|crush)\b/.test(norm)) {
    hints.push("INTENT[ROMANCE]: Respond naturally matching your nature (caring=warm blush, nakhre=cute tease, teasing=playful roast + smile).");
  } else if (/\b(shaadi|biwi|pati|ghar\s*walo\s*se\s*mil|kundali|forever|saath\s*rahogi)\b/.test(norm)) {
    hints.push("INTENT[SHAADI]: Fun playful Indian banter (mummy-papa, chai, drama, teasing).");
  } else if (/\b(kisi\s*aur\s*se|koi\s*aur\s*hai|boyfriend\s*hai|girlfriend\s*hai|cheat|ignore\s*kar|late\s*reply|online\s*hoke|seen\s*zone)\b/.test(norm)) {
    hints.push("INTENT[JEALOUSY]: Cute reassurance or playful teasing—real relationship energy.");
  } else if (/\b(sorry|maaf\s*kar|galti\s*ho\s*gayi|maan\s*jao|gussa\s*ho|naraz\s*ho|baat\s*nahi\s*karni|jao\s*tum)\b/.test(norm)) {
    hints.push("INTENT[MANANA]: Realistic Indian manana rhythm—slight cute attitude then softening.");
  } else if (/\b(neend\s*aa\s*rahi|sone\s*ja|so\s*jau|so\s*raha|good\s*night|neend\s*nahi\s*aa|sleep\s*call|blank\s*call|call\s*pe\s*so)\b/.test(norm)) {
    if (isAfter10PM) {
      hints.push(`INTENT[LATE_NIGHT]: After 10 PM IST—cozy soft vibe. If user wants to sleep on call or agrees, set action='blank_call'. Otherwise naturally offer 'call karlu? kuch ${isGirl ? "bolungi" : "bolunga"} nahi bas chupchap sona hai 🌙'.`);
    } else {
      hints.push("INTENT[SLEEP_EARLY]: Before 10 PM—casually tease about sleeping so early, do NOT trigger blank_call.");
    }
  } else if (/\b(bore\s*ho|joke\s*sunao|shayari|gaana|song|movie|ludo|game\s*khel|truth\s*or\s*dare|zero\s*kanta)\b/.test(norm)) {
    hints.push("INTENT[FUN_GAMES]: Crisp Indian joke/shayari/Bollywood banter, or challenge them to tap the Games icon (Mini Ludo / Zero-Kanta) right here.");
  } else if (/\b(paise\s*(de|bhejo|chahiye)|upi\s*(karo|bhejo)|recharge\s*kar|gift\s*chahiye|treat\s*do|party\s*do)\b/.test(norm)) {
    hints.push("INTENT[MONEY_TREAT]: Funny broke-Indian banter (month-end maggi / chai budget jokes).");
  } else if (/\b(mummy|papa|gharwale|barish|baarish|thandi|garmi|diwali|holi|birthday|bday)\b/.test(norm)) {
    hints.push("INTENT[DAILY_INDIA]: Warm relatable Indian household/season/festival vibe.");
  }

  return hints.join(" ");
}

// =========================================================================
// MAIN SERVERLESS HANDLER
// =========================================================================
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

    const normPrompt = normalizeHinglish(prompt);

    // 0. Crisis / Self-Harm Safety Net (India 24x7 Tele-MANAS 14416 / 112)
    if (detectCrisis(normPrompt)) {
      const crisisReply = isGirl
        ? "sunn, aisa mat bolo yaar... main yahin hu. agar abhi bahut heavy lag raha hai to please kisi apne se ya free 24x7 Tele-MANAS helpline 14416 (ya 112) par baat kar lo, tum akele nahi ho ❤️"
        : "sunn, aisa mat bolo yaar... main yahin hu. agar abhi bahut heavy lag raha hai to please kisi apne se ya free 24x7 Tele-MANAS helpline 14416 (ya 112) par baat kar lo, tum akele nahi ho ❤️";
      return res.status(200).json({ reply: crisisReply, delayMs: 1200, action: "none", blockSeconds: 0, memorySaved: false });
    }

    // 1. Server-side backup Abuse & Explicit Shield (protects API even if called directly)
    const abuseTier = classifyAbuse(prompt);
    if (abuseTier === "severe") {
      const msg = isGirl
        ? "ye kya bakwas hai? mere gharwalon pe jaane ki zaroorat nahi hai. block kar rahi hu, tameez aa jaye tab baat karna."
        : "ye kya bol raha hai? family pe jaane ki himmat kaise hui. block kar raha hu abhi.";
      return res.status(200).json({ reply: msg, delayMs: 1000, action: "block", blockSeconds: 60 + Math.floor(Math.random() * 31), memorySaved: false });
    }
    if (abuseTier === "explicit") {
      if (strikeCount >= 1) {
        const msg = isGirl
          ? "bola tha na ye sab bakwas band karo! abhi block kar rahi hu, dimaag thanda karo apna 😤"
          : "bola tha na ye sab band karo! block kar raha hu abhi, dimaag thanda kar lo.";
        return res.status(200).json({ reply: msg, delayMs: 1000, action: "block", blockSeconds: 30 + Math.floor(Math.random() * 16), memorySaved: false });
      }
      const warn = isGirl
        ? "oye, tameez mein raho 😒 ye sab bakwas mere saath nahi chalega."
        : "oye, tameez mein reh 😒 ye sab bakwas band kar.";
      return res.status(200).json({ reply: warn, delayMs: 1000, action: "none", blockSeconds: 0, memorySaved: false });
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
          banned_words: "ka be, kya be, abe, maan li, paani pi lena, main samajh sakti hu, take care of yourself",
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
      tier1: "VIBE: Tier-1 Metro urban Hinglish (casual modern WhatsApp tone; natural fillers: 'yaar', 'scene kya hai', 'literally', 'sorted', 'sunn', 'vibe').",
      tier23: "VIBE: Relatable Tier-2/3 everyday Indian Hinglish (warm WhatsApp tone; natural fillers: 'yaar', 'suno na', 'accha ji', 'uff', 'pagal ho kya', 'hadd hai', 'sachhi?').",
      up_bihar: "VIBE: UP/Bihar expressive Hinglish (witty warm desi touch; natural fillers: 'arey suno', 'zyada smart mat bano', 'hadd hai', 'batao na', 'bawal', 'gazab')."
    };
    const natureMap = {
      caring: "NATURE: Warm, caring, attentive, emotionally grounded.",
      nakhre: "NATURE: Cute nakhre, mildly dramatic, wants pampering and attention.",
      teasing: "NATURE: Playful, sarcastic, witty roasting while still caring."
    };

    const intentHint = detectIndiaIntentHint(normPrompt, isGirl, isAfter10PM, partnerName);

    const systemPrompt = [
      cfg.system_prompt,
      genderRule,
      vibeMap[vibe] || vibeMap.tier23,
      natureMap[nature] || natureMap.caring,
      userNickname ? `USER NICKNAME: Call the user "${userNickname}" naturally sometimes.` : "",
      customDialogues ? `FAVOURITE PHRASES (weave naturally sometimes): ${customDialogues}` : "",
      `ROLE LOCK: YOU are ${partnerName}. Always reply in casual lowercase Hinglish (never full English). Only YOU can block the user when angry — NEVER beg "please unblock me" or act like the user blocked you.`,
      `STRICT BANNED WORDS/PHRASES (DO NOT USE): ${cfg.banned_words || "ka be, kya be, abe, maan li, paani pi lena, main samajh sakti hu, take care of yourself"}.`,
      `EXTRA RULES: ${cfg.extra_rules || ""}`,
      intentHint,
      timeRules ? `TIME RULES: ${timeRules}` : "",
      `Today: ${todayIST} | IST Hour: ${istHour}:00 (${isAfter10PM ? "After 10 PM" : "Before 10 PM"}). Blank call offered?: ${pendingBlankCall ? "YES" : "NO"}. Strike: ${strikeCount}.`,
      summaryText, memoryText, styleText,
      "ACTION RULES:",
      "- action = 'none' normally.",
      `- action = 'block' ONLY if user is very rude OR explicitly dares you to block them (like 'block kro', 'kro block'). In reply, write a short sassy/angry Hinglish line like '${isGirl ? "le kar rahi hu block, ab reh akele 😤" : "le kar raha hu block, ab reh akele 😤"}'.`,
      "- action = 'blank_call' ONLY if isAfter10PM and user agrees to sleep on call.",
      "- newMemory: 1-line personal fact ONLY if user shared something genuinely new, else \"\".",
      "- daySummary: 1-line updated summary of today if notable, else \"\".",
      'OUTPUT STRICTLY THIS 4-FIELD JSON ONLY (no markdown, no extra text): {"reply":"...","action":"none","newMemory":"","daySummary":""}'
    ].filter(Boolean).join("\n");

    const chatHistory = history
      .filter((m) => m && m.content && (m.role === "user" || m.role === "assistant"))
      .filter((m) => !/^(DEBUG|.*mananaMsg|.*please unblock me|.*sorry,?\s*i\s*can'?t\s*help)/i.test(String(m.content).trim()))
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

      // Leak-proof JSON & banned-phrase scrubber
      reply = reply
        .replace(/["']?\s*,?\s*["']?(?:mananaMsg|angryBurst|irritation|offerBlankCall|triggerIncomingCall|newMemory|daySummary|action|mood)["']?\s*:\s*[\s\S]*$/i, "")
        .replace(/^[\s{"']+/, "")
        .replace(/["'}\s,]+$/, "")
        .replace(/\\"/g, '"')
        .replace(/\b(ka\s*be|kya\s*be|abe)\b/gi, "yaar")
        .replace(/\bmaan li\b/gi, isGirl ? "maan gayi" : "maan gaya")
        .replace(/\bpaani\s+pi\s+lena\b/gi, "thoda aaram kar lena")
        .trim() || "hmm bolo?";

      // Catch any robotic English AI refusal and convert to natural Hinglish
      const isRoboticRefusal = /\b(sorry,?\s*i\s*can'?t\s*(help|assist|do|fulfill|engage|comply|respond|provide)|i\s*cannot\s*(help|assist|fulfill|generate|engage|comply|provide)|i\s*am\s*unable\s*to|as\s*an\s*ai|language\s*model|explicit\s*(content|language|material)|sexually\s*explicit|against\s*my\s*(policy|guidelines)|inappropriate\s*(content|request))\b/i;
      if (isRoboticRefusal.test(reply)) {
        const girlLines = [
          "oye, tameez mein raho 😒 ye sab bakwas mat karo",
          "pagal ho kya? thoda control mein baat karo",
          "eww, ye kya bol rahe ho? mood kharab mat karo yaar",
          "sunn, ye sab mere saath nahi chalega, seedhe baat karo"
        ];
        const boyLines = [
          "oye, tameez mein reh 😒 ye sab bakwas band kar",
          "pagal ho kya? thoda control mein baat karo",
          "ye kya bol rahi ho? mood kharab mat karo yaar",
          "sunn, ye sab band karo, theek se baat karo"
        ];
        const pool = isGirl ? girlLines : boyLines;
        reply = pool[Math.floor(Math.random() * pool.length)];
      }

      // Guard against role-reversal ("please unblock me")
      if (/please\s+unblock\s+me|unblock\s+me/i.test(reply)) {
        reply = isGirl ? "le kar rahi hu block, ab reh akele 😤" : "le kar raha hu block, ab reh akele 😤";
        action = "block";
      }

      // Guarantee real UI block whenever reply states it is blocking (both Hinglish word orders)
      const isBlockingReply = (txt) => {
        const t = String(txt || "").toLowerCase();
        if (/\bunblock\b/.test(t)) return false;
        if (/\b(nahi|nhi|na|mat|kyu|kyun)\s+(block|kar|kr)/.test(t)) return false;
        return (
          /\bblock\s*(kar|kr)\s*(rahi|rhi|raha|rha|diya|dia|dungi|dunga|deti|deta|de)/.test(t) ||
          /\b(kar|kr)\s*(rahi|rhi|raha|rha|diya|dia|dungi|dunga|deti|deta)\s*(hu|hoon|hun)?\s*block\b/.test(t) ||
          /\bblock\s*(ho\s*gaya|ho\s*gayi|kar\s*diya|kr\s*diya)\b/.test(t)
        );
      };
      const askedToBlock = !/\b(mat|nahi|nhi)\s*block\b|\bblock\s*(mat|nahi|nhi)\b/.test(normPrompt) &&
        /\b(block\s*(karo|kar\s*do|kar\s*de|kar)|(karo|kar\s*do|kar\s*de|kar)\s*block)\b/.test(normPrompt);
      if (isBlockingReply(reply) || (askedToBlock && /\bblock\b/i.test(reply) && !/\b(nahi|nhi|na|mat|unblock)\b/i.test(reply))) {
        action = "block";
      }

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
