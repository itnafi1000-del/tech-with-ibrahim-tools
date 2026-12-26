import type { ShopContext, ShopServiceItem, VaultBridgeConfig } from './types';

export interface AiReplyResult {
  replyText: string;
  needsOwner: boolean;
  providerUsed: 'local' | 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama';
  matchedIntent: string;
  smartSuggestions: string[];
}

export interface SmartSuggestionOptions {
  matchedIntent?: string;
  hasFile?: boolean;
  orderSummary?: string;
  estimatedCostBdt?: number | null;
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

export function detectBanglaOrBanglish(text: string): 'bn' | 'banglish' | 'en' {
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

function formatPaymentHint(ctx: ShopContext): string {
  const items = [
    ctx.paymentNumbers.bkash ? `bKash: ${ctx.paymentNumbers.bkash}` : '',
    ctx.paymentNumbers.nagad ? `Nagad: ${ctx.paymentNumbers.nagad}` : '',
    ctx.paymentNumbers.rocket ? `Rocket: ${ctx.paymentNumbers.rocket}` : '',
  ].filter(Boolean);
  return items.join(', ');
}

function uniqueThree(candidates: string[], fallbackPool: string[]): string[] {
  const out: string[] = [];
  for (const raw of [...candidates, ...fallbackPool]) {
    const clean = raw.trim();
    if (!clean) continue;
    if (!out.includes(clean)) {
      out.push(clean);
    }
    if (out.length === 3) break;
  }
  return out;
}

export function generateSmartSuggestions(
  text: string,
  ctx: ShopContext,
  opts: SmartSuggestionOptions = {},
): string[] {
  const clean = (text || '').trim();
  const lang = detectBanglaOrBanglish(clean);
  const payHint = formatPaymentHint(ctx);
  const topServices = ctx.services
    .filter((s) => s.enabled)
    .slice(0, 3)
    .map((s) => s.name)
    .join(', ');

  const bnFallback = [
    `${ctx.shopName}-এ মেসেজের জন্য ধন্যবাদ! প্রয়োজনীয় ফাইল বা বিস্তারিত এখানে পাঠিয়ে দিন।`,
    `আমাদের ঠিকানা: ${ctx.address} (খোলা: ${ctx.openingHours})। কল: ${ctx.phone}।`,
    payHint
      ? `পেমেন্ট করতে পারেন — ${payHint}।`
      : `জরুরি প্রয়োজনে ${ctx.ownerName}-কে কল করুন: ${ctx.phone}।`,
  ];
  const banglishFallback = [
    `Dhonnobad! ${ctx.shopName}-e file ba details pathiye din, ami ekhoni check kore janacchi.`,
    `Amader thikana: ${ctx.address} (Open: ${ctx.openingHours}). Call: ${ctx.phone}.`,
    payHint
      ? `Payment korte paren — ${payHint}.`
      : `Emergency hole call korun: ${ctx.phone} (${ctx.ownerName}).`,
  ];
  const enFallback = [
    `Thanks for messaging ${ctx.shopName}! Please share your file or details and we will assist right away.`,
    `Location: ${ctx.address} (Hours: ${ctx.openingHours}). Phone: ${ctx.phone}.`,
    payHint
      ? `Payment options: ${payHint}.`
      : `For urgent assistance, call ${ctx.ownerName} at ${ctx.phone}.`,
  ];

  const fallback = lang === 'bn' ? bnFallback : lang === 'banglish' ? banglishFallback : enFallback;

  if (opts.hasFile || opts.orderSummary) {
    const costBit =
      opts.estimatedCostBdt !== null && opts.estimatedCostBdt !== undefined
        ? ` BDT ${opts.estimatedCostBdt}`
        : '';
    if (lang === 'bn') {
      return uniqueThree(
        [
          `ফাইল পেয়েছি! ${opts.orderSummary ? `(${opts.orderSummary})` : ''}${costBit ? ` আনুমানিক বিল:${costBit}।` : ''} প্রিন্ট শুরু করছি, কিছুক্ষণের মধ্যেই রেডি হবে।`,
          `দয়া করে নিশ্চিত করুন: কয় কপি লাগবে এবং সাদাকালো নাকি রঙিন প্রিন্ট দেবো?`,
          payHint
            ? `কাজ রেডি হলে ${payHint}-এ পেমেন্ট করে দোকান থেকে নিয়ে যেতে পারবেন।`
            : `রেডি হলে আপনাকে মেসেজ দিয়ে জানিয়ে দেবো। দোকান খোলা: ${ctx.openingHours}।`,
        ],
        fallback,
      );
    }
    if (lang === 'banglish') {
      return uniqueThree(
        [
          `File peyechi! ${opts.orderSummary ? `(${opts.orderSummary})` : ''}${costBit ? ` Estimated bill:${costBit}.` : ''} Print shuru korchi, kichukkhoner moddhe ready hobe.`,
          `Confirm korun please: koy copy lagbe ar B&W naki Color print dibo?`,
          payHint
            ? `Bill ${payHint}-e pathate paren. Ready hole ami janacchi.`
            : `Ready hole message diye janabo. Shop open: ${ctx.openingHours}.`,
        ],
        fallback,
      );
    }
    return uniqueThree(
      [
        `File received! ${opts.orderSummary ? `(${opts.orderSummary})` : ''}${costBit ? ` Estimated total:${costBit}.` : ''} Starting your job now and will notify you when ready.`,
        `Please confirm: how many copies do you need, and should we print in B&W or Color?`,
        payHint
          ? `Once ready, you can pick it up or pay via ${payHint}.`
          : `We will message you once ready for pickup at ${ctx.address}.`,
      ],
      fallback,
    );
  }

  const intent = opts.matchedIntent || '';
  if (intent === 'greeting') {
    if (lang === 'bn') {
      return uniqueThree(
        [
          `ওয়ালাইকুম আসসালাম! ${ctx.shopName}-এ স্বাগতম। আজ কীভাবে সাহায্য করতে পারি?`,
          `প্রিন্ট, ফটোকপি বা পাসপোর্ট ছবির জন্য ফাইল সরাসরি এখানে পাঠিয়ে দিন।`,
          `আমাদের সার্ভিসসমূহ: ${topServices || 'প্রিন্ট ও কম্পিউটার সার্ভিস'}।`,
        ],
        fallback,
      );
    }
    if (lang === 'banglish') {
      return uniqueThree(
        [
          `Walaikum Assalam! ${ctx.shopName}-e shagotom. Aj ki help korte pari?`,
          `Print, photocopy ba passport photo lagle file direct ekhane pathiye din.`,
          `Available services: ${topServices || 'Print & studio services'}.`,
        ],
        fallback,
      );
    }
    return uniqueThree(
      [
        `Hello! Welcome to ${ctx.shopName}. How can we help you today?`,
        `Send your PDF or photo right here and we will prepare your order.`,
        `Popular services: ${topServices || 'Print & computer studio services'}.`,
      ],
      fallback,
    );
  }

  if (intent === 'service_disabled') {
    if (lang === 'bn') {
      return uniqueThree(
        [
          `দুঃখিত, এই সার্ভিসটি বর্তমানে আমাদের দোকানে চালু নেই। অন্য কোনো সাহায্যের জন্য জানান।`,
          `আমাদের চালু সার্ভিস: ${topServices || 'প্রিন্ট ও কম্পিউটার সার্ভিস'}।`,
          `কোনো পরামর্শ লাগলে ${ctx.phone} নম্বরে কল করতে পারেন।`,
        ],
        fallback,
      );
    }
    return uniqueThree(
      [
        `Sorry, we do not currently offer that service at ${ctx.shopName}. Let us know if you need anything else.`,
        `Available services right now: ${topServices || 'Print, photocopy & studio tools'}.`,
        `Feel free to call ${ctx.ownerName} at ${ctx.phone} if you need guidance.`,
      ],
      fallback,
    );
  }

  if (intent === 'service_enabled' || intent === 'service_list') {
    if (lang === 'bn') {
      return uniqueThree(
        [
          `জি, এই সার্ভিসটি এখনই করা যাবে! আপনার ফাইল বা তথ্য এখানে পাঠিয়ে দিন।`,
          `কাজটি সাধারণত দ্রুত সময়েই শেষ করে দেওয়া হয়। আসতে চাইলে ঠিকানা: ${ctx.address}।`,
          payHint ? `অগ্রিম বা বিল পরিশোধ: ${payHint}।` : `বিস্তারিত জানতে কল করুন: ${ctx.phone}।`,
        ],
        fallback,
      );
    }
    return uniqueThree(
      [
        `Yes, we can complete this for you today! Send the file or details here to get started.`,
        `Visit us at ${ctx.address} (${ctx.openingHours}) for quick counter service.`,
        payHint ? `Payment accepted via ${payHint}.` : `Call ${ctx.phone} to confirm before visiting.`,
      ],
      fallback,
    );
  }

  return uniqueThree([], fallback);
}

export function generateLocalShopReply(text: string, ctx: ShopContext): AiReplyResult {
  const clean = (text || '').trim();
  const lower = clean.toLowerCase();
  const lang = detectBanglaOrBanglish(clean);

  // Greeting
  if (/^(hi|hello|hey|assalam|salam|সালাম|হ্যালো|হাই|assalamu)/i.test(clean)) {
    const enabledNames = ctx.services
      .filter((s) => s.enabled)
      .slice(0, 4)
      .map((s) => s.name)
      .join(', ');
    const replyText =
      lang === 'bn'
        ? `ওয়ালাইকুম আসসালাম / হ্যালো! ${ctx.shopName}-এ স্বাগতম। আমরা ${enabledNames || 'প্রিন্ট ও কম্পিউটার সার্ভিস'} দিয়ে থাকি। কীভাবে সাহায্য করতে পারি?`
        : `Hello! Welcome to ${ctx.shopName}. We offer ${enabledNames || 'print and computer services'}. How can we help you today?`;
    return {
      replyText,
      needsOwner: false,
      providerUsed: 'local',
      matchedIntent: 'greeting',
      smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'greeting' }),
    };
  }

  // Address / Location
  if (/(address|location|where|kothay|thikana|ঠিকানা|কোথায়|কোথায়|লোকেশন|দোকান কোথায়)/i.test(clean)) {
    const replyText =
      lang === 'bn'
        ? `${ctx.shopName}-এর ঠিকানা: ${ctx.address}। যোগাযোগ: ${ctx.phone}।`
        : `${ctx.shopName} is located at: ${ctx.address}. Phone: ${ctx.phone}.`;
    return {
      replyText,
      needsOwner: false,
      providerUsed: 'local',
      matchedIntent: 'address',
      smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'address' }),
    };
  }

  // Opening hours / off day
  if (/(open|close|time|hour|schedule|off\s*day|bondho|khola|সময়|সময়|কখন খোলা|বন্ধ|ছুটি)/i.test(clean)) {
    const replyText =
      lang === 'bn'
        ? `${ctx.shopName} খোলা থাকে: ${ctx.openingHours}। সাপ্তাহিক বন্ধ: ${ctx.weeklyOffDay}।`
        : `${ctx.shopName} opening hours: ${ctx.openingHours}. Weekly off-day: ${ctx.weeklyOffDay}.`;
    return {
      replyText,
      needsOwner: false,
      providerUsed: 'local',
      matchedIntent: 'hours',
      smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'hours' }),
    };
  }

  // Payment methods
  if (/(bkash|nagad|rocket|payment|pay|send\s*money|বিকাশ|নগদ|রকেট|পেমেন্ট|টাকা পাঠাবো)/i.test(clean)) {
    const nums = formatPaymentHint(ctx);
    if (nums) {
      const replyText =
        lang === 'bn'
          ? `${ctx.shopName}-এর পেমেন্ট নম্বর: ${nums}।`
          : `You can pay ${ctx.shopName} via: ${nums}.`;
      return {
        replyText,
        needsOwner: false,
        providerUsed: 'local',
        matchedIntent: 'payment',
        smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'payment' }),
      };
    }
  }

  // Specific service inquiry (checked against BOTH enabled & disabled services)
  const matched = matchService(clean, ctx.services);
  if (matched) {
    if (!matched.enabled) {
      const replyText =
        lang === 'bn'
          ? `দুঃখিত, বর্তমানে ${ctx.shopName}-এ "${matched.name}" সার্ভিসটি চালু নেই। অন্য কোনো সার্ভিসের জন্য জানান।`
          : `Sorry, "${matched.name}" is currently not available at ${ctx.shopName}. Please let us know if you need another service.`;
      return {
        replyText,
        needsOwner: false,
        providerUsed: 'local',
        matchedIntent: 'service_disabled',
        smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'service_disabled' }),
      };
    }
    const note = matched.notes ? ` (${matched.notes})` : '';
    const replyText =
      lang === 'bn'
        ? `জি, ${ctx.shopName}-এ "${matched.name}" করা হয়। রেট: ${matched.price}${note}।`
        : `Yes, we offer "${matched.name}" at ${ctx.shopName}. Rate: ${matched.price}${note}.`;
    return {
      replyText,
      needsOwner: false,
      providerUsed: 'local',
      matchedIntent: 'service_enabled',
      smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'service_enabled' }),
    };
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
    return {
      replyText,
      needsOwner: false,
      providerUsed: 'local',
      matchedIntent: 'service_list',
      smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'service_list' }),
    };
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
    smartSuggestions: generateSmartSuggestions(clean, ctx, { matchedIntent: 'fallback_owner' }),
  };
}

export async function generateShopAiReply(
  text: string,
  ctx: ShopContext,
  vaultSecrets?: VaultBridgeConfig,
): Promise<AiReplyResult> {
  const provider = ctx.aiProvider || 'local';
  if (provider === 'local') {
    return generateLocalShopReply(text, ctx);
  }

  const systemPrompt = buildGroundedSystemPrompt(ctx);
  const geminiKey = vaultSecrets?.geminiApiKey || ctx.apiKey || '';
  const openaiKey = vaultSecrets?.openaiApiKey || ctx.apiKey || '';
  const anthropicKey = vaultSecrets?.anthropicApiKey || '';
  const openrouterKey = vaultSecrets?.openrouterApiKey || '';
  const ollamaUrl = vaultSecrets?.ollamaUrl || ctx.ollamaUrl || 'http://127.0.0.1:11434';

  const attachSuggestions = (reply: string, p: AiReplyResult['providerUsed'], intent: string): AiReplyResult => {
    const base = generateSmartSuggestions(text, ctx, { matchedIntent: intent });
    return {
      replyText: reply,
      needsOwner: false,
      providerUsed: p,
      matchedIntent: intent,
      smartSuggestions: uniqueThree([reply, ...base], base),
    };
  };

  try {
    if (provider === 'gemini' && geminiKey) {
      const model = ctx.model || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 320 },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const out = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (out) return attachSuggestions(out, 'gemini', 'llm_gemini');
      }
    }

    if ((provider === 'openai' || provider === 'openrouter') && (provider === 'openai' ? openaiKey : openrouterKey)) {
      const key = provider === 'openai' ? openaiKey : openrouterKey;
      const endpoint =
        provider === 'openrouter'
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
      const model = ctx.model || (provider === 'openrouter' ? 'openai/gpt-4o-mini' : 'gpt-4o-mini');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 320,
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
        if (out) return attachSuggestions(out, provider, `llm_${provider}`);
      }
    }

    if (provider === 'anthropic' && anthropicKey) {
      const model = ctx.model || 'claude-3-5-haiku-latest';
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 320,
          system: systemPrompt,
          messages: [{ role: 'user', content: text }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { content?: Array<{ text?: string }> };
        const out = data.content?.[0]?.text?.trim();
        if (out) return attachSuggestions(out, 'anthropic', 'llm_anthropic');
      }
    }

    if (provider === 'ollama') {
      const baseUrl = ollamaUrl.replace(/\/+$/, '');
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
        if (out) return attachSuggestions(out, 'ollama', 'llm_ollama');
      }
    }
  } catch {
    // Gracefully fall back to grounded local engine on network/provider errors
  }

  return generateLocalShopReply(text, ctx);
}
