import { TOOLS } from '../data/tools';
import type {
  AssistantRecommendation,
  AssistantRequest,
  AssistantResponse,
} from '../types/api';
import type { CustomerIndexEntry, ShopContextData } from './desktop';
import type { ToolMeta } from '../types/tool';

const INTENT_SYNONYMS: Array<{ patterns: string[]; boostTools: string[]; hint: string }> = [
  {
    patterns: ['passport', 'visa', 'studio', '4r', 'suit', 'tie', 'stamp'],
    boostTools: ['photo-print-sheet', 'passport-photo-maker', 'govt-job-pack'],
    hint: 'Studio photo sizing, suit overlays & printable 4R/A4 grids',
  },
  {
    patterns: ['nid', 'smart card', 'id card', 'cr80', 'front back'],
    boostTools: ['id-print-studio', 'nid-to-pdf', 'bd-nid-reader'],
    hint: 'NID front+back alignment, A4 PDF layout, or field extraction',
  },
  {
    patterns: ['govt', 'teletalk', '300x300', '300x80', 'signature', 'bcs'],
    boostTools: ['govt-job-pack', 'bd-govt-job-photo-resizer'],
    hint: 'Exact 300x300 <=100KB photo & 300x80 <=60KB signature sizing',
  },
  {
    patterns: ['bangla', 'avro', 'banglish', 'bijoy', 'sutonnymj', 'unicode', 'voice'],
    boostTools: ['banglish-to-bangla', 'unicode-bijoy', 'bangla-compose-pad', 'bangla-form-templates'],
    hint: 'Bangla phonetic typing, Bijoy conversion & editable templates',
  },
  {
    patterns: ['pdf', 'merge', 'split', 'compress', 'word', 'docx', 'rotate'],
    boostTools: [
      'pdf-merger',
      'pdf-splitter',
      'pdf-compressor',
      'pdf-page-organizer',
      'pdf-to-word',
      'word-to-pdf',
    ],
    hint: '100% offline PDF manipulation & Word conversion',
  },
  {
    patterns: ['background', 'transparent', 'cutout', 'remove bg'],
    boostTools: ['img-bg-remover', 'passport-photo-maker'],
    hint: 'Browser-side background removal & backdrop replacement',
  },
  {
    patterns: ['scan', 'camscanner', 'shadow', 'toner', 'photocopy', 'perspective'],
    boostTools: ['document-scanner', 'toner-saver-enhancer'],
    hint: 'Perspective document cropping & pure-white toner-saving cleanup',
  },
  {
    patterns: ['ocr', 'extract text', 'read image'],
    boostTools: ['img-text-extractor', 'bd-nid-reader'],
    hint: 'Offline English & Bangla OCR extraction',
  },
  {
    patterns: ['cv', 'resume', 'ats', 'job', 'invoice', 'certificate', 'visiting'],
    boostTools: ['cv-maker', 'resume-ats-checker', 'invoice-generator', 'certificate-maker', 'visiting-card'],
    hint: 'Career & business document builders',
  },
  {
    patterns: ['memo', 'receipt', 'cash', 'due', 'ledger', 'pos', 'bkash', 'nagad', 'standee'],
    boostTools: ['shop-cash-memo', 'shop-qr-standee', 'invoice-generator'],
    hint: 'Counter billing, thermal receipt printing & payment QR standees',
  },
  {
    patterns: ['courier', 'fraud', 'pathao', 'steadfast', 'redx', 'parcel', 'train', 'bdix'],
    boostTools: ['courier-fraud-checker', 'bd-train-info', 'bdix-tester'],
    hint: 'Bangladesh local utility & delivery verification tools',
  },
  {
    patterns: ['qr', 'youtube', 'thumbnail', 'speed', 'whois', 'shorten', 'expand', 'screenshot'],
    boostTools: ['qr-maker', 'qr-scanner', 'yt-thumb-dl', 'speedtest', 'whois', 'url-shortener', 'url-expander', 'web-screenshot'],
    hint: 'QR, media & network diagnostics utilities',
  },
  {
    patterns: ['gpa', 'cgpa', 'ssc', 'hsc', 'bmi', 'age', 'password', 'excel', 'csv'],
    boostTools: ['gpa-cgpa-calculator', 'bmi-calculator', 'age-calculator', 'password-generator', 'csv-xls-viewer'],
    hint: 'Calculators, security & spreadsheet tools',
  },
];

function scoreTool(
  tool: ToolMeta,
  tokens: string[],
  rawQuery: string,
  shopMode?: boolean,
): { score: number; reason: string } {
  let score = 0;
  const reasons: string[] = [];
  const titleLower = tool.title.toLowerCase();
  const descLower = tool.description.toLowerCase();
  const idLower = tool.id.toLowerCase();

  if (rawQuery.length >= 2 && (titleLower.includes(rawQuery) || idLower.includes(rawQuery))) {
    score += 40;
    reasons.push('Exact name match');
  }

  for (const token of tokens) {
    if (titleLower.includes(token)) {
      score += 18;
      if (!reasons.includes('Matches title')) reasons.push('Matches title');
    }
    if (tool.keywords.some((kw) => kw.toLowerCase().includes(token))) {
      score += 12;
      if (!reasons.includes('Matches capability keyword')) {
        reasons.push('Matches capability keyword');
      }
    }
    if (descLower.includes(token)) {
      score += 6;
    }
    if (tool.suite.toLowerCase() === token) {
      score += 8;
    }
  }

  for (const intent of INTENT_SYNONYMS) {
    const matchedIntent = intent.patterns.some((p) => rawQuery.includes(p));
    if (matchedIntent && intent.boostTools.includes(tool.id)) {
      score += 22;
      reasons.push(intent.hint);
    }
  }

  if (shopMode && tool.suite === 'studio') {
    score += 5;
  }

  return {
    score,
    reason: reasons[0] ?? tool.description.slice(0, 90),
  };
}

export function findToolsOffline(request: AssistantRequest): AssistantResponse {
  const rawQuery = (request.query || '').trim().toLowerCase();
  const tokens = rawQuery
    .split(/[^a-z0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  if (!rawQuery) {
    const defaults = TOOLS.filter((t) => t.pinDefault).slice(0, 5);
    return {
      ok: true,
      mode: 'rule-based',
      reply:
        'Describe what you need or run a quick command: /price 10 bw pages 2 copies, /find 017..., /draft order ready, /workflow govt job, or /security.',
      recommendations: defaults.map((t, idx) => ({
        id: t.id,
        title: t.title,
        slug: t.slug,
        suite: t.suite,
        executionMode: t.executionMode,
        score: 50 - idx * 5,
        reason: 'Popular Shop Mode quick-counter tool',
      })),
    };
  }

  const scored: AssistantRecommendation[] = TOOLS.filter(
    (t) => t.id !== request.currentToolId,
  )
    .map((tool) => {
      const { score, reason } = scoreTool(tool, tokens, rawQuery, request.shopMode);
      return {
        id: tool.id,
        title: tool.title,
        slug: tool.slug,
        suite: tool.suite,
        executionMode: tool.executionMode,
        score,
        reason,
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (scored.length === 0) {
    return {
      ok: true,
      mode: 'rule-based',
      reply: `No direct tool match found for "${request.query.trim()}". Try /price, /find, /draft, /workflow, or keywords like "passport", "NID", "PDF merge", "Avro", "CV", or "cash memo".`,
      recommendations: TOOLS.filter((t) => t.pinDefault)
        .slice(0, 4)
        .map((t) => ({
          id: t.id,
          title: t.title,
          slug: t.slug,
          suite: t.suite,
          executionMode: t.executionMode,
          score: 10,
          reason: 'Quick-access counter favorite',
        })),
    };
  }

  const top = scored[0];
  return {
    ok: true,
    mode: 'rule-based',
    reply: `Top match for "${request.query.trim()}" is ${top.title} (${top.executionMode === 'online' ? 'Online Required' : 'Offline Ready'}). Here are the best matching tools:`,
    recommendations: scored,
  };
}

export interface CopilotResult {
  reply: string;
  recommendations: AssistantRecommendation[];
  matchedCustomers: CustomerIndexEntry[];
  actionLinks: Array<{ label: string; to: string }>;
  command: 'price' | 'find' | 'draft' | 'workflow' | 'security' | 'clear' | 'tools';
  draftMessage?: string;
}

function parseFirstNumber(text: string, regex: RegExp, fallback = 1): number {
  const m = regex.exec(text);
  if (!m) return fallback;
  const val = Number(m[1]);
  return Number.isFinite(val) && val > 0 ? val : fallback;
}

function extractRate(priceStr: string, fallback: number): number {
  const m = /(\d+(?:\.\d+)?)/.exec(priceStr);
  return m ? Number(m[1]) : fallback;
}

export function runAdvancedShopCopilot(input: {
  query: string;
  currentToolId?: string;
  shopMode?: boolean;
  shopContext?: ShopContextData | null;
  customers?: CustomerIndexEntry[];
  activeCustomer?: CustomerIndexEntry | null;
}): CopilotResult {
  const raw = (input.query || '').trim();
  const lower = raw.toLowerCase();
  const ctx = input.shopContext;
  const customers = input.customers ?? [];

  if (lower === '/clear' || lower === 'clear chat') {
    return {
      reply: 'Chat history cleared. Ready for your next counter request!',
      recommendations: [],
      matchedCustomers: [],
      actionLinks: [],
      command: 'clear',
    };
  }

  // /security command
  if (lower.startsWith('/security') || /\b(encrypt|vault|pin lock|security status)\b/.test(lower)) {
    return {
      reply:
        'Security Vault uses AES-256-GCM authenticated encryption with Argon2id key derivation. API tokens live inside shop-vault.enc, sensitive customer files can be encrypted as .twienc, and the localhost WhatsApp bridge enforces timing-safe auth, loopback-only host/origin checks, rate limits, and HMAC-SHA256 webhooks.',
      recommendations: [],
      matchedCustomers: [],
      actionLinks: [{ label: 'Open Security Vault', to: '/security' }],
      command: 'security',
    };
  }

  // /price calculator command
  if (lower.startsWith('/price') || /\b(quote|calculate cost|how much|total bill|price for)\b/.test(lower)) {
    const pages = parseFirstNumber(
      lower,
      /(?:^|\s)(\d+)\s*(?:(?:bw|b&w|black\s*(?:&|and)?\s*white|color|colour|a4|legal|rongin|sadakalo)\s+)*(?:page|pages|pg|pata)/,
      1,
    );
    const copies = parseFirstNumber(lower, /(\d+)\s*(?:copy|copies|cop)/, 1);
    const isColor = /\b(color|colour|rongin)\b/.test(lower);
    const isPassport = /\b(passport|photo|stamp)\b/.test(lower);
    const isCv = /\b(cv|resume|biodata)\b/.test(lower);

    const bwRate = extractRate(
      ctx?.services.find((s) => s.id === 'bw-print')?.price ?? 'BDT 3',
      3,
    );
    const colorRate = extractRate(
      ctx?.services.find((s) => s.id === 'color-print')?.price ?? 'BDT 10',
      10,
    );
    const passportRate = extractRate(
      ctx?.services.find((s) => s.id === 'passport-photo')?.price ?? 'BDT 50',
      50,
    );
    const cvRate = extractRate(
      ctx?.services.find((s) => s.id === 'cv-compose')?.price ?? 'BDT 80',
      80,
    );

    const lines: string[] = [];
    let total = 0;
    if (isPassport) {
      const sets = Math.max(1, Math.ceil(copies / 4));
      const sub = sets * passportRate;
      total += sub;
      lines.push(`Passport Photo (${sets} sheet(s) x BDT ${passportRate}) = BDT ${sub}`);
    } else if (isCv) {
      const sub = cvRate * copies;
      total += sub;
      lines.push(`CV Compose & Print (${copies} x BDT ${cvRate}) = BDT ${sub}`);
    } else {
      const rate = isColor ? colorRate : bwRate;
      const sub = pages * copies * rate;
      total += sub;
      lines.push(
        `${isColor ? 'Color' : 'B&W'} Print (${pages} page(s) x ${copies} copy/copies x BDT ${rate}) = BDT ${sub}`,
      );
    }

    const shopName = ctx?.shopName || 'our shop';
    const draft = `Hi! Your estimated bill at ${shopName} is BDT ${total} (${lines.join('; ')}). Reply to confirm!`;
    return {
      reply: `Instant Quote:\n- ${lines.join('\n- ')}\nTotal Estimate: BDT ${total}`,
      recommendations: [
        {
          id: 'shop-cash-memo',
          title: 'Shop Cash Memo & POS Receipt',
          slug: 'shop-cash-memo',
          suite: 'studio',
          executionMode: 'offline',
          score: 99,
          reason: 'Print a thermal/A4 receipt for this quote',
        },
      ],
      matchedCustomers: [],
      actionLinks: [{ label: 'Open WhatsApp Hub', to: '/whatsapp' }],
      command: 'price',
      draftMessage: draft,
    };
  }

  // /find customer lookup
  if (lower.startsWith('/find') || /\b(find customer|search customer|customer folder)\b/.test(lower)) {
    const term = raw.replace(/^\/find\s*/i, '').replace(/^(find|search)\s+customer\s*/i, '').trim().toLowerCase();
    const matches = customers
      .filter((c) => !term || c.name.toLowerCase().includes(term) || c.phone.includes(term.replace(/\D/g, '')))
      .slice(0, 5);
    return {
      reply:
        matches.length > 0
          ? `Found ${matches.length} matching customer profile(s)${term ? ` for "${term}"` : ''}:`
          : `No saved customer matched "${term}". You can create a new customer folder in Customers & Files.`,
      recommendations: [],
      matchedCustomers: matches,
      actionLinks: [{ label: 'Open Customer Archive', to: '/customers' }],
      command: 'find',
    };
  }

  // /draft ready-to-send customer message
  if (lower.startsWith('/draft') || /\b(draft reply|write message|whatsapp draft)\b/.test(lower)) {
    const shop = ctx?.shopName || 'Tech With Ibrahim Studio';
    const phone = ctx?.phone || 'our shop number';
    const bkash = ctx?.paymentNumbers.bkash;
    let draft = '';
    if (lower.includes('pay') || lower.includes('bkash') || lower.includes('due')) {
      draft = `Hello from ${shop}! Your order is complete. Please clear payment via ${bkash ? `bKash: ${bkash}` : `cash at the counter`}. Call ${phone} if you have any questions.`;
    } else if (lower.includes('not available') || lower.includes('unavailable') || lower.includes('sorry')) {
      draft = `Sorry, that service is currently unavailable at ${shop}. Please let us know if you need printing, photocopy, passport photos, or CV services. Call: ${phone}.`;
    } else {
      draft = `Hello! Your order at ${shop} is ready for pickup. Shop hours: ${ctx?.openingHours || '9:00 AM - 10:00 PM'}. Address: ${ctx?.address || 'visit our counter'}.`;
    }
    return {
      reply: `Ready-to-send WhatsApp draft:\n"${draft}"`,
      recommendations: [],
      matchedCustomers: [],
      actionLinks: [{ label: 'Open WhatsApp Hub', to: '/whatsapp' }],
      command: 'draft',
      draftMessage: draft,
    };
  }

  // /workflow multi-step checklist
  if (lower.startsWith('/workflow') || /\b(checklist|workflow|step by step)\b/.test(lower)) {
    let ids = ['photo-print-sheet', 'id-print-studio', 'shop-cash-memo'];
    let label = 'Daily Studio Counter Workflow';
    if (lower.includes('job') || lower.includes('govt') || lower.includes('teletalk')) {
      ids = ['img-bg-remover', 'govt-job-pack', 'bd-govt-job-photo-resizer', 'shop-cash-memo'];
      label = 'BD Govt Job Application Checklist';
    } else if (lower.includes('nid') || lower.includes('scan') || lower.includes('pdf')) {
      ids = ['document-scanner', 'toner-saver-enhancer', 'nid-to-pdf', 'pdf-compressor'];
      label = 'Clean NID Scan & Print Pack';
    }
    const recs: AssistantRecommendation[] = ids
      .map((id) => TOOLS.find((t) => t.id === id))
      .filter((t): t is ToolMeta => Boolean(t))
      .map((t, i) => ({
        id: t.id,
        title: t.title,
        slug: t.slug,
        suite: t.suite,
        executionMode: t.executionMode,
        score: 100 - i * 5,
        reason: `Step ${i + 1} in ${label}`,
      }));
    return {
      reply: `${label} — click each tool in order to complete the job smoothly:`,
      recommendations: recs,
      matchedCustomers: [],
      actionLinks: [],
      command: 'workflow',
    };
  }

  // Fallback to smart offline tool finder
  const toolRes = findToolsOffline({
    query: raw,
    currentToolId: input.currentToolId,
    shopMode: input.shopMode,
  });
  return {
    reply: toolRes.reply,
    recommendations: toolRes.recommendations,
    matchedCustomers: [],
    actionLinks: [],
    command: 'tools',
  };
}
