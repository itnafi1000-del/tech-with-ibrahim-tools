import type { ParsedPrintOrder, PrintJobKind, ShopContext } from './types';

const BANGLA_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BANGLA_DIGITS[ch] ?? ch);
}

export function normalizeBdPhone(raw: string): string {
  const digits = normalizeDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return '0' + digits.slice(3);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return digits;
  }
  return digits;
}

export function parsePageList(rangeStr: string, totalPages?: number): number[] {
  const clean = normalizeDigits(rangeStr).toLowerCase().trim();
  if (!clean || clean === 'all') {
    if (totalPages && totalPages > 0) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    return [];
  }

  const out = new Set<number>();
  const parts = clean.split(/[,&+\s]+and\s+|[,]+/).map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const dashMatch = /^(\d+)\s*(?:-|–|to|theke|থেকে)\s*(\d+)$/i.exec(part);
    if (dashMatch) {
      const a = Math.max(1, Number(dashMatch[1]));
      const b = Math.max(1, Number(dashMatch[2]));
      const start = Math.min(a, b);
      const end = totalPages ? Math.min(Math.max(a, b), totalPages) : Math.max(a, b);
      for (let p = start; p <= end && out.size < 500; p++) {
        out.add(p);
      }
      continue;
    }
    const single = /^(\d+)$/.exec(part);
    if (single) {
      const p = Number(single[1]);
      if (p >= 1 && (!totalPages || p <= totalPages)) {
        out.add(p);
      }
    }
  }
  return Array.from(out).sort((a, b) => a - b);
}

function extractNumericPrice(priceStr?: string): number | null {
  if (!priceStr) return null;
  const match = normalizeDigits(priceStr).match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

function detectColorMode(lower: string): 'bw' | 'color' {
  if (
    /\b(color|colour|colur|rongin|ròngin)\b/i.test(lower) ||
    lower.includes('রঙিন') ||
    lower.includes('রঙ্গিন') ||
    lower.includes('কালার')
  ) {
    return 'color';
  }
  return 'bw';
}

function detectJobKind(lower: string, fileMeta?: { fileName: string; mimeType: string }): PrintJobKind {
  if (
    /\b(passport|pp\s*size|stamp\s*size|visa\s*photo)\b/i.test(lower) ||
    lower.includes('পাসপোর্ট') ||
    lower.includes('স্ট্যাম্প')
  ) {
    return 'passport_photo';
  }
  if (
    /\b(nid|smart\s*card|id\s*card|birth\s*cert|jonmo\s*nibondhon|photocopy)\b/i.test(lower) ||
    lower.includes('এনআইডি') ||
    lower.includes('ভোটার') ||
    lower.includes('আইডি কার্ড') ||
    lower.includes('ফটোকপি')
  ) {
    return 'nid_photocopy';
  }
  if (/\b(cv|resume|biodata)\b/i.test(lower) || lower.includes('সিভি')) {
    return 'cv_compose';
  }
  if (fileMeta?.mimeType?.startsWith('image/') && /\b(photo|pic|image|ছবি)\b/i.test(lower)) {
    return 'photo_print';
  }
  return 'document_print';
}

function extractCopies(normalized: string, jobKind: PrintJobKind): number {
  const patterns = [
    /(\d{1,3})\s*(?:copies|copy|copi|kopy|kopy|pcs|pc|piece|pieces|ta|ti|টি|টা|কপি|পিস)/i,
    /(?:copies|copy|কপি)\s*[:=-]?\s*(\d{1,3})/i,
    /\bx\s*(\d{1,3})\b/i,
  ];
  for (const re of patterns) {
    const m = re.exec(normalized);
    if (m) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 500) return n;
    }
  }
  if (jobKind === 'passport_photo') return 4;
  return 1;
}

function extractPageRange(normalized: string, totalPages?: number): { pageRange: string; pages: number[] } {
  const firstMatch = /\b(?:first|prothom|প্রথম)\s*(\d{1,3})\s*(?:pages?|page|pg|পৃষ্ঠা|পেজ|পাতা)/i.exec(normalized);
  if (firstMatch) {
    const end = totalPages ? Math.min(Number(firstMatch[1]), totalPages) : Number(firstMatch[1]);
    const range = `1-${Math.max(1, end)}`;
    return { pageRange: range, pages: parsePageList(range, totalPages) };
  }

  const rangeMatch =
    /(?:pages?|page|pg|p\.?|পৃষ্ঠা|পেজ|পাতা)?\s*(\d{1,4})\s*(?:-|–|to|theke|থেকে)\s*(\d{1,4})(?:\s*(?:pages?|page|pg|পৃষ্ঠা|পেজ|পাতা|porjonto|পর্যন্ত))?/i.exec(
      normalized,
    );
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (a >= 1 && b >= 1 && (!totalPages || a <= totalPages || b <= totalPages)) {
      const range = `${Math.min(a, b)}-${totalPages ? Math.min(Math.max(a, b), totalPages) : Math.max(a, b)}`;
      return { pageRange: range, pages: parsePageList(range, totalPages) };
    }
  }

  const listMatch =
    /(?:pages?|page|pg|পেজ|পৃষ্ঠা|পাতা)\s*[:=-]?\s*(\d+(?:\s*,\s*\d+)+)/i.exec(normalized);
  if (listMatch) {
    const cleaned = listMatch[1].replace(/\s+/g, '');
    return { pageRange: cleaned, pages: parsePageList(cleaned, totalPages) };
  }

  const singleMatch =
    /(?:only\s*)?(?:page|pg|পেজ|পৃষ্ঠা|পাতা)\s*[:=-]?\s*(\d{1,4})\b/i.exec(normalized);
  if (singleMatch) {
    const p = Number(singleMatch[1]);
    if (p >= 1) {
      return { pageRange: String(p), pages: parsePageList(String(p), totalPages) };
    }
  }

  const numPageMatch = /\b(\d{1,4})\s*(?:no|num|number|নাম্বার|নম্বর)?\s*(?:page|pg|পেজ|পৃষ্ঠা|পাতা)\b/i.exec(normalized);
  if (numPageMatch) {
    const p = Number(numPageMatch[1]);
    if (p >= 1) {
      return { pageRange: String(p), pages: parsePageList(String(p), totalPages) };
    }
  }

  return { pageRange: 'all', pages: parsePageList('all', totalPages) };
}

function estimateCost(
  jobKind: PrintJobKind,
  colorMode: 'bw' | 'color',
  copies: number,
  pageCount: number,
  shopContext?: ShopContext,
): number | null {
  if (!shopContext?.services?.length) return null;
  const enabled = shopContext.services.filter((s) => s.enabled);

  const findUnitPrice = (matchers: RegExp[]): number | null => {
    for (const svc of enabled) {
      const hay = `${svc.name} ${svc.keywords.join(' ')}`.toLowerCase();
      if (matchers.some((r) => r.test(hay))) {
        const val = extractNumericPrice(svc.price);
        if (val !== null) return val;
      }
    }
    return null;
  };

  if (jobKind === 'passport_photo') {
    const packPrice = findUnitPrice([/passport/i]);
    if (packPrice !== null) {
      const packs = Math.max(1, Math.ceil(copies / 4));
      return Math.round(packPrice * packs);
    }
  }

  if (jobKind === 'nid_photocopy') {
    const unit = findUnitPrice([/photocopy|nid/i]);
    if (unit !== null) return Math.round(unit * copies);
  }

  if (jobKind === 'document_print') {
    const unit =
      colorMode === 'color'
        ? findUnitPrice([/color\s*print|colour\s*print|color/i])
        : findUnitPrice([/b&w|black.*white|print|photocopy/i]);
    if (unit !== null) {
      return Math.round(unit * Math.max(1, pageCount) * copies);
    }
  }

  return null;
}

export function parsePrintOrder(
  rawText: string,
  fileMeta?: { fileName: string; mimeType: string; pageCount?: number },
  shopContext?: ShopContext,
): ParsedPrintOrder | null {
  const text = (rawText || '').trim();
  const normalized = normalizeDigits(text);
  const lower = normalized.toLowerCase();

  const hasPrintIntent =
    Boolean(fileMeta) ||
    /\b(print|prnt|xerox|photocopy|passport|pp\s*size|stamp|nid|color|colour|bw|b&w|copies|copy|pcs|ta|cv|resume)\b/i.test(
      lower,
    ) ||
    /(প্রিন্ট|ফটোকপি|পাসপোর্ট|স্ট্যাম্প|কপি|পিস|রঙিন|রঙ্গিন|সাদাকালো|কালার|এনআইডি|ছবি|সিভি|পেজ|পৃষ্ঠা)/.test(
      normalized,
    );

  if (!hasPrintIntent) return null;

  const jobKind = detectJobKind(lower, fileMeta);
  const colorMode = jobKind === 'passport_photo' || jobKind === 'photo_print' ? 'color' : detectColorMode(lower);
  const copies = extractCopies(normalized, jobKind);
  const { pageRange, pages } =
    jobKind === 'passport_photo' || jobKind === 'photo_print'
      ? { pageRange: 'all', pages: [1] }
      : extractPageRange(normalized, fileMeta?.pageCount);

  const paperSize: 'A4' | '4R' | '5R' =
    /\b5r\b/i.test(lower)
      ? '5R'
      : jobKind === 'passport_photo' || jobKind === 'photo_print' || /\b4r\b/i.test(lower)
        ? '4R'
        : 'A4';

  const effectivePages =
    pages.length > 0 ? pages.length : fileMeta?.pageCount && fileMeta.pageCount > 0 ? fileMeta.pageCount : 1;

  const estimatedCostBdt = estimateCost(jobKind, colorMode, copies, effectivePages, shopContext);

  let confidence = fileMeta ? 0.65 : 0.45;
  if (/(print|prnt|photocopy|passport|প্রিন্ট|ফটোকপি|পাসপোর্ট)/i.test(normalized)) confidence += 0.2;
  if (pageRange !== 'all') confidence += 0.08;
  if (copies > 1) confidence += 0.05;
  confidence = Math.min(0.99, Number(confidence.toFixed(2)));

  const jobLabelMap: Record<PrintJobKind, string> = {
    document_print: 'Document Print',
    passport_photo: 'Passport Photo',
    nid_photocopy: 'NID Photocopy',
    cv_compose: 'CV Print / Compose',
    photo_print: 'Photo Print',
  };

  const parts = [
    jobLabelMap[jobKind],
    fileMeta?.fileName ? `— ${fileMeta.fileName}` : '',
    jobKind === 'document_print' ? `(Pages: ${pageRange}` : `(${paperSize}`,
    `${copies} ${copies === 1 ? 'copy' : 'copies'}`,
    `${colorMode === 'color' ? 'Color' : 'B&W'})`,
  ].filter(Boolean);

  return {
    jobKind,
    pageRange,
    pages,
    copies,
    colorMode,
    paperSize,
    confidence,
    summary: parts.join(' ').replace('( ', '('),
    estimatedCostBdt,
    rawText: text,
  };
}
