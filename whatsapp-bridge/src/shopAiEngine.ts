import type { ShopContext, ShopServiceItem } from './types';

export interface AiReplyResult {
  replyText: string;
  needsOwner: boolean;
  providerUsed: 'local' | 'gemini' | 'openai' | 'ollama';
  matchedIntent: string;
}

function buildGroundedSystemPrompt(ctx: ShopContext): string {
  const enabledList = ctx.services
    .filter((s) => s.enabled)
    .map((s) => `- ${s.name}: ${s.price}${s.notes ? ` (${s.notes})` : ''}`)
    .join('\n');
  const disabledList = ctx.services
    .filter((s) => !s.enabled)
    .map((s) => `- ${s.name} (NOT OFFERED)`)
    .join('\n');

  return [
    `You are the helpful WhatsApp assistant for "${ctx.shopName}" (Owner: ${ctx.ownerName}).`,
    `STRICT GROUNDING RULES:`,
    `1. Answer ONLY using the shop facts listed below. Never invent prices, services, delivery promises, or hours.`,
    `2. If a service is marked NOT OFFERED, politely inform the customer that this shop does not provide it.`,
    `3. If you are unsure or the question is outside these facts, reply politely that you will notify the shop owner shortly.`,
    `4. Reply concisely in the same language style the customer uses (Bangla, Banglish, or English).`,
    ``,
    `Shop Address: ${ctx.address}`,
    `Phone: ${ctx.phone}`,
    `Payment Numbers: bKash=${ctx.paymentNumbers.bkash || 'N/A'}, Nagad=${ctx.paymentNumbers.nagad || 'N/A'}, Rocket=${ctx.paymentNumbers.rocket || 'N/A'}`,
    `Opening Hours: ${ctx.openingHours}`,
    `Weekly Off-Day: ${ctx.weeklyOffDay}`,
    ``,
    `AVAILABLE SERVICES:`,
    enabledList || '(None listed)',
    ``,
    `UNAVAILABLE SERVICES:`,
    disabledList || '(None listed)',
    ``,
    `ADDITIONAL SHOP RULES / FAQ:`,
    ctx.customRules || '(None)',
  ].join('\n');
}

function detectBanglaOrBanglish(text: string): 'bn' | 'banglish' | 'en' {
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (
    /\b(bhai|vai|apni|koto|hobe|ase|ache|naki|kothay|kobe|kakhon|dam|taka|bondho|khola|lagbe|diben|korben|kore|ei|ta|plz|ekhon|print|korbo|kora|jay)\b/i.test(
      text,
    )
  ) {
    return 'banglish';
  }
  return 'en';
}

function matchService(text: string, services: ShopServiceItem[]): ShopServiceItem | null {
  const lower = text.toLowerCase();
  let best: { svc: ShopServiceItem; score: number } | null = null;

  for (const svc of services) {
    let score = 0;
    const svcNameLower = svc.name.toLowerCase();
    if (lower.includes(svcNameLower)) score += 10;

    for (const kw of svc.keywords) {
      const k = kw.trim().toLowerCase();
      if (!k) continue;
      if (lower.includes(k)) {
        score += Math.max(2, Math.min(8, k.length));
      }
    }

    const nameWords = svcNameLower.split(/\s+/).filter((w) => w.length >= 3);
    for (const w of nameWords) {
      if (lower.includes(w)) score += 2;
    }

    if (score > 0 && (!best || score > best.score)) {
      best = { svc, score };
    }
  }
  return best ? best.svc : null;
}

export function generateLocalShopReply(text: string, ctx: ShopContext): AiReplyResult {
  const clean = (text || '').trim();
  const lower = clean.toLowerCase();
  const lang = detectBanglaOrBanglish(clean);

  // Greeting
  if (/^(hi|hello|hey|assalam|salam|সালাম|হ্যালো|হাই|assalamu)/i.test(clean)) {
    const enabledNames = ctx.services.filter((s) => s.enabled).slice(0, 4).map((s) => s.name).join(', ');
    if (lang === 'bn') {
      return {
        replyText: `ওয়ালাইকুম আসসালাম / হ্যালো! ${ctx.shopName}-এ স্বাগতম। আমরা ${enabledNames || 'প্রিন্ট ও কম্পিউটার সার্ভিস'} দিয়ে থাকি। কীভাবে সাহায্য করতে পারি?`,
        needsOwner: false,
        providerUsed: 'local',
        matchedIntent: 'greeting',
      };
    }
    return {
      replyText: `Hello! Welcome to ${ctx.shopName}. We offer ${enabledNames || 'print and computer services'}. How can we help you today?`,
      needsOwner: false,
      providerUsed: 'local',
      matchedIntent: 'greeting',
    };
  }

  // Address / Location
  if (/(address|location|where|kothay|thikana|ঠিকানা|কোথায়|কোথায়|লোকেশন|দোকান কোথায়)/i.test(clean)) {
    const replyText =
      lang === 'bn'
        ? `${ctx.shopName}-এর ঠিকানা: ${ctx.address}। যোগাযোগ: ${ctx.phone}।`
        : `${ctx.shopName} is located at: ${ctx.address}. Phone: ${ctx.phone}.`;
    return { replyText, needsOwner: false, providerUsed: 'local', matchedIntent: 'address' };
  }

  // Opening hours / off day
  if (/(open|close|time|hour|schedule|off\s*day|bondho|khola|সময়|সময়|কখন খোলা|বন্ধ|ছুটি)/i.test(clean)) {
    const replyText =
      lang === 'bn'
        ? `${ctx.shopName} খোলা থাকে: ${ctx.openingHours}। সাপ্তাহিক বন্ধ: ${ctx.weeklyOffDay}।`
        : `${ctx.shopName} opening hours: ${ctx.openingHours}. Weekly off-day: ${ctx.weeklyOffDay}.`;
    return { replyText, needsOwner: false, providerUsed: 'local', matchedIntent: 'hours' };
  }

  // Payment methods
  if (/(bkash|nagad|rocket|payment|pay|send\s*money|বিকাশ|নগদ|রকেট|পেমেন্ট|টাকা পাঠাবো)/i.test(clean)) {
    const nums = [
      ctx.paymentNumbers.bkash ? `bKash: ${ctx.paymentNumbers.bkash}` : '',
      ctx.paymentNumbers.nagad ? `Nagad: ${ctx.paymentNumbers.nagad}` : '',
      ctx.paymentNumbers.rocket ? `Rocket: ${ctx.paymentNumbers.rocket}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    if (nums) {
      const replyText =
        lang === 'bn'
          ? `${ctx.shopName}-এর পেমেন্ট নম্বর: ${nums}।`
          : `You can pay ${ctx.shopName} via: ${nums}.`;
      return { replyText, needsOwner: false, providerUsed: 'local', matchedIntent: 'payment' };
    }
  }

  // Specific service inquiry (checked against BOTH enabled & disabled services!)
  const matched = matchService(clean, ctx.services);
  if (matched) {
    if (!matched.enabled) {
      const replyText =
        lang === 'bn'
          ? `দুঃখিত, বর্তমানে ${ctx.shopName}-এ "${matched.name}" সার্ভিসটি চালু নেই। অন্য কোনো সার্ভিসের জন্য জানান।`
          : `Sorry, "${matched.name}" is currently not available at ${ctx.shopName}. Please let us know if you need another service.`;
      return { replyText, needsOwner: false, providerUsed: 'local', matchedIntent: 'service_disabled' };
    }
    const note = matched.notes ? ` (${matched.notes})` : '';
    const replyText =
      lang === 'bn'
        ? `জি, ${ctx.shopName}-এ "${matched.name}" করা হয়। রেট: ${matched.price}${note}।`
        : `Yes, we offer "${matched.name}" at ${ctx.shopName}. Rate: ${matched.price}${note}.`;
    return { replyText, needsOwner: false, providerUsed: 'local', matchedIntent: 'service_enabled' };
  }

  // General services / price list request
  if (/(service|price|list|rate|what do you do|কি কি হয়|সার্ভিস|রেট|দাম কত)/i.test(lower)) {
    const lines = ctx.services
      .filter((s) => s.enabled)
      .map((s) => `• ${s.name}: ${s.price}`)
      .join('\n');
    const replyText = lines
      ? `${ctx.shopName} — Available Services:\n${lines}`
      : `${ctx.shopName}: Please ask about the specific service you need and our shop owner will confirm the rate.`;
    return { replyText, needsOwner: false, providerUsed: 'local', matchedIntent: 'service_list' };
  }

  // Unknown query -> escalate safely without hallucinating
  const replyText =
    lang === 'bn'
      ? `আপনার মেসেজটি পেয়েছি। বিষয়টি ${ctx.ownerName} ভাইকে জানিয়ে দিয়েছি, খুব দ্রুত আপনাকে রিপ্লাই দেওয়া হবে। জরুরি প্রয়োজনে কল করুন: ${ctx.phone}।`
      : `Thanks for messaging ${ctx.shopName}! I've notified ${ctx.ownerName} to reply to you shortly. For urgent help, call: ${ctx.phone}.`;
  return {
    replyText,
    needsOwner: true,
    providerUsed: 'local',
    matchedIntent: 'fallback_owner',
  };
}

export async function generateShopAiReply(text: string, ctx: ShopContext): Promise<AiReplyResult> {
  const provider = ctx.aiProvider || 'local';
  if (provider === 'local') {
    return generateLocalShopReply(text, ctx);
  }

  const systemPrompt = buildGroundedSystemPrompt(ctx);

  try {
    if (provider === 'gemini' && ctx.apiKey) {
      const model = ctx.model || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(ctx.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 300 },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const out = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (out) {
          return { replyText: out, needsOwner: false, providerUsed: 'gemini', matchedIntent: 'llm_gemini' };
        }
      }
    }

    if (provider === 'openai' && ctx.apiKey) {
      const model = ctx.model || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ctx.apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 300,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: text },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const out = data.choices?.[0]?.message?.content?.trim();
        if (out) {
          return { replyText: out, needsOwner: false, providerUsed: 'openai', matchedIntent: 'llm_openai' };
        }
      }
    }

    if (provider === 'ollama') {
      const baseUrl = (ctx.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      const model = ctx.model || 'llama3.2';
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: text },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message?: { content?: string } };
        const out = data.message?.content?.trim();
        if (out) {
          return { replyText: out, needsOwner: false, providerUsed: 'ollama', matchedIntent: 'llm_ollama' };
        }
      }
    }
  } catch {
    // Gracefully fall back to grounded local engine on network/provider errors
  }

  return generateLocalShopReply(text, ctx);
}
