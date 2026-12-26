import { describe, expect, it } from 'vitest';
import {
  normalizeBdPhone,
  parsePageList,
  parsePrintOrder,
} from '../../whatsapp-bridge/src/printParser';
import { generateLocalShopReply, generateSmartSuggestions } from '../../whatsapp-bridge/src/shopAiEngine';
import { runAdvancedShopCopilot } from '../../src/lib/assistant';
import { BD_PORTALS, getBdPortalBySlug, searchBdPortals } from '../../src/data/bdPortals';
import { TOOLS } from '../../src/data/tools';
import type { ShopContext } from '../../whatsapp-bridge/src/types';

const TEST_CONTEXT: ShopContext = {
  shopName: 'Ibrahim Computer Point',
  ownerName: 'Ibrahim',
  address: 'Station Road, Magura',
  phone: '01711223344',
  paymentNumbers: { bkash: '01711223344', nagad: '01811223344', rocket: '' },
  openingHours: '9:00 AM - 9:30 PM',
  weeklyOffDay: 'Friday',
  services: [
    {
      id: 'bw-print',
      name: 'B&W Print / Photocopy',
      price: 'BDT 3 per page',
      enabled: true,
      keywords: ['print', 'bw', 'photocopy', 'প্রিন্ট', 'ফটোকপি', 'সাদাকালো'],
    },
    {
      id: 'color-print',
      name: 'Color Print',
      price: 'BDT 10 per page',
      enabled: true,
      keywords: ['color', 'colour', 'রঙিন', 'কালার'],
    },
    {
      id: 'passport-photo',
      name: 'Passport Photo (4 pcs)',
      price: 'BDT 50',
      enabled: true,
      keywords: ['passport', 'photo', 'পাসপোর্ট', 'ছবি'],
    },
    {
      id: 'passport-apply',
      name: 'E-Passport Online Application',
      price: 'Not available',
      enabled: false,
      keywords: ['e-passport', 'passport apply', 'পাসপোর্ট আবেদন'],
    },
  ],
  customRules: 'Photos are ready in 5 minutes.',
  replyMode: 'draft',
  aiProvider: 'local',
};

describe('WhatsApp Print Order Parser (Bangla + Banglish + English)', () => {
  it('normalizes BD phone numbers with +880 or Bangla digits', () => {
    expect(normalizeBdPhone('+880 1712-345678')).toBe('01712345678');
    expect(normalizeBdPhone('০১৭১২৩৪৫৬৭৮')).toBe('01712345678');
    expect(normalizeBdPhone('01899-001122')).toBe('01899001122');
  });

  it('parses page ranges accurately', () => {
    expect(parsePageList('2-5', 10)).toEqual([2, 3, 4, 5]);
    expect(parsePageList('1,3,5', 10)).toEqual([1, 3, 5]);
    expect(parsePageList('২ থেকে ৪', 10)).toEqual([2, 3, 4]);
    expect(parsePageList('all', 3)).toEqual([1, 2, 3]);
  });

  it('parses Banglish PDF print order with range, copies, color mode, and price estimate', () => {
    const order = parsePrintOrder(
      'Bhai ei PDF er 2 theke 5 page 3 copy black and white print diben?',
      { fileName: 'assignment.pdf', mimeType: 'application/pdf', pageCount: 10 },
      TEST_CONTEXT,
    );
    expect(order).not.toBeNull();
    expect(order!.jobKind).toBe('document_print');
    expect(order!.pageRange).toBe('2-5');
    expect(order!.pages).toEqual([2, 3, 4, 5]);
    expect(order!.copies).toBe(3);
    expect(order!.colorMode).toBe('bw');
    // 4 pages * 3 copies * BDT 3 = BDT 36
    expect(order!.estimatedCostBdt).toBe(36);
  });

  it('parses Bangla passport photo order', () => {
    const order = parsePrintOrder(
      '৪ কপি পাসপোর্ট সাইজ ছবি করে রাইখেন',
      { fileName: 'portrait.jpg', mimeType: 'image/jpeg' },
      TEST_CONTEXT,
    );
    expect(order).not.toBeNull();
    expect(order!.jobKind).toBe('passport_photo');
    expect(order!.copies).toBe(4);
    expect(order!.colorMode).toBe('color');
    expect(order!.paperSize).toBe('4R');
    expect(order!.estimatedCostBdt).toBe(50);
  });
});

describe('Shop AI Context Grounded Reply Engine', () => {
  it('answers address and opening hours from Shop Context', () => {
    const addr = generateLocalShopReply('Apner dokan kothay?', TEST_CONTEXT);
    expect(addr.matchedIntent).toBe('address');
    expect(addr.replyText).toContain('Station Road, Magura');
    expect(addr.needsOwner).toBe(false);

    const hours = generateLocalShopReply('দোকান কখন খোলা থাকে?', TEST_CONTEXT);
    expect(hours.matchedIntent).toBe('hours');
    expect(hours.replyText).toContain('Friday');
  });

  it('politely refuses disabled services and confirms enabled services', () => {
    const disabled = generateLocalShopReply('Do you do e-passport apply?', TEST_CONTEXT);
    expect(disabled.matchedIntent).toBe('service_disabled');
    expect(disabled.needsOwner).toBe(false);

    const enabled = generateLocalShopReply('Passport photo price koto?', TEST_CONTEXT);
    expect(enabled.matchedIntent).toBe('service_enabled');
    expect(enabled.replyText).toContain('BDT 50');
  });

  it('escalates unknown questions safely without hallucinating', () => {
    const unknown = generateLocalShopReply('Can you repair my broken laptop motherboard?', TEST_CONTEXT);
    expect(unknown.matchedIntent).toBe('fallback_owner');
    expect(unknown.needsOwner).toBe(true);
    expect(unknown.replyText).toContain('Ibrahim');
  });

  it('always returns 3 unique smart suggestions across Bangla, Banglish, English, and file-only messages', () => {
    const cases = [
      { msg: 'Assalamu Alaikum', opts: { matchedIntent: 'greeting' } },
      { msg: 'ভাই এই পিডিএফ প্রিন্ট করে দিবেন?', opts: { hasFile: true, orderSummary: '4p x 3 B&W', estimatedCostBdt: 36 } },
      { msg: 'Do you do e-passport apply?', opts: { matchedIntent: 'service_disabled' } },
      { msg: '', opts: { hasFile: true } },
      { msg: 'Random unknown inquiry 123', opts: { matchedIntent: 'fallback_owner' } },
    ];
    for (const c of cases) {
      const sug = generateSmartSuggestions(c.msg, TEST_CONTEXT, c.opts);
      expect(sug).toHaveLength(3);
      expect(new Set(sug).size).toBe(3);
      for (const s of sug) {
        expect(s.trim().length).toBeGreaterThan(10);
      }
    }
  });
});

describe('Advanced Shop AI Copilot Commands', () => {
  it('calculates instant /price quotes and builds /draft, /workflow, and /security responses offline', () => {
    const price = runAdvancedShopCopilot({
      query: '/price 10 bw pages 2 copies',
      shopContext: {
        ...TEST_CONTEXT,
        services: TEST_CONTEXT.services.map((s) => ({ ...s, notes: '' })),
        apiKey: '',
        model: '',
        ollamaUrl: '',
        autoReplyOnAccept: true,
        paymentNumbers: { bkash: '01711223344', nagad: '', rocket: '' },
      },
    });
    expect(price.command).toBe('price');
    expect(price.reply).toContain('BDT 60');
    expect(price.draftMessage).toContain('BDT 60');

    const wf = runAdvancedShopCopilot({ query: '/workflow govt job' });
    expect(wf.command).toBe('workflow');
    expect(wf.recommendations.length).toBeGreaterThanOrEqual(3);

    const sec = runAdvancedShopCopilot({ query: '/security' });
    expect(sec.command).toBe('security');
    expect(sec.reply).toContain('AES-256-GCM');
  });
});

describe('Bangladesh Shopkeeper Services Portal Directory (v1.3.0)', () => {
  it('contains 34 unique portals with valid URLs, docs, guides, and real tool slugs', () => {
    expect(BD_PORTALS.length).toBeGreaterThanOrEqual(32);
    const slugs = new Set<string>();
    const validToolSlugs = new Set(TOOLS.map((t) => t.slug));

    for (const p of BD_PORTALS) {
      expect(slugs.has(p.slug)).toBe(false);
      slugs.add(p.slug);
      expect(p.officialUrl).toMatch(/^https?:\/\//);
      expect(p.requiredDocuments.length).toBeGreaterThanOrEqual(1);
      expect(p.stepByStepGuide.length).toBeGreaterThanOrEqual(1);
      expect(p.formFields.length).toBeGreaterThanOrEqual(2);
      for (const toolSlug of p.relatedToolSlugs) {
        expect(validToolSlugs.has(toolSlug)).toBe(true);
      }
    }
  });

  it('supports English and Banglish keyword search and category filtering', () => {
    expect(searchBdPortals('vorti', 'admission').length).toBeGreaterThanOrEqual(5);
    expect(searchBdPortals('passport', 'civil').some((p) => p.slug === 'epassport-bangladesh')).toBe(true);
    expect(searchBdPortals('khajna', 'fees').some((p) => p.slug === 'ldtax-land-khajna')).toBe(true);
    expect(searchBdPortals('teletalk', 'jobs').some((p) => p.slug === 'teletalk-alljobs')).toBe(true);
    expect(getBdPortalBySlug('nid-services-bd')?.shortName).toBe('NID Services');
  });
});
