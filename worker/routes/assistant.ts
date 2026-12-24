import { Hono } from 'hono';
import { TOOLS } from '../../src/data/tools';
import type {
  ApiErrorResponse,
  AssistantRecommendation,
  AssistantRequest,
  AssistantResponse,
} from '../../src/types/api';
import type { ToolMeta } from '../../src/types/tool';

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

export function recommendTools(request: AssistantRequest): AssistantResponse {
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
        'Describe what you want to do (for example: "print 4R passport photo", "compress PDF to 100KB", "convert Banglish", or "check courier fraud") and I will recommend the best free tools.',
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
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 5);

  if (scored.length === 0) {
    return {
      ok: true,
      mode: 'rule-based',
      reply: `No direct tool match found for "${request.query.trim()}". Try keywords like "passport", "NID", "PDF merge", "Avro", "background", "CV", "cash memo", or "QR".`,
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

export const assistantRoute = new Hono<{ Bindings: Cloudflare.Env }>();

assistantRoute.post('/ai/assistant', async (c) => {
  let body: AssistantRequest;
  try {
    body = (await c.req.json()) as AssistantRequest;
  } catch {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    };
    return c.json(err, 400);
  }

  if (typeof body?.query !== 'string') {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Missing "query" string in request body.',
      code: 'MISSING_QUERY',
    };
    return c.json(err, 400);
  }

  return c.json(recommendTools(body), 200);
});
