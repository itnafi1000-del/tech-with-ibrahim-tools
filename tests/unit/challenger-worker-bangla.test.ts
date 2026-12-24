import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../../worker/index';
import { validatePublicHttpUrl } from '../../worker/lib/ssrf';
import {
  avroToBangla,
  banglaToBanglish,
  bijoyToUnicode,
  unicodeToBijoy,
} from '../../src/engines/bangla';
import { parseBdNidText } from '../../src/tools/bd/bd-nid-reader';
import { calculateSscHscGpa } from '../../src/tools/utils/gpa-cgpa-calculator';
import type { ShortenResponse } from '../../src/types/api';

describe('Challenger Probe 1: Worker SSRF & Security Edge Cases', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const ssrfBypassVectors = [
    'http://2130706433/',
    'http://0177.0.0.1/',
    'http://0x7f000001/',
    'http://0177.0000.0000.0001/',
    'http://0x7f.0x0.0x0.0x1/',
    'http://127.1/',
    'http://127.0.1/',
    'http://2852039166/', // 169.254.169.254 in decimal
    'http://0xa9fea9fe/', // 169.254.169.254 in hex
    'http://[::ffff:169.254.169.254]',
    'http://[::ffff:a9fe:a9fe]',
    'http://[0:0:0:0:0:ffff:127.0.0.1]',
    'http://[::127.0.0.1]',
    'http://[fe80::1]',
    'http://[fe80::1%25eth0]',
    'http://[fc00::1]',
    'http://[fd12:3456::1]',
    'http://[ff02::1]',
    'http://[::]',
    'http://[0:0:0:0:0:0:0:0]',
    'http://[0:0:0:0:0:0:0:1]',
    'http://[2002:7f00:0001::1]', // 6to4 -> 127.0.0.1
    'http://[64:ff9b::127.0.0.1]', // NAT64 -> 127.0.0.1
    'http://[64:ff9b:1::127.0.0.1]', // NAT64 local-use RFC 8215 -> 127.0.0.1
    'http://[64:ff9b:1::169.254.169.254]', // NAT64 local-use RFC 8215 -> metadata IP
    'http://LOCALHOST/',
    'http://localhost.localdomain/',
    'http://localhost./',
    '  http://LOCALHOST/admin  ',
    'HTTP://127.0.0.1/',
    'http://127.0.0.1./',
    'http://foo.localhost./',
    'http://foo.internal/',
    'http://100.64.0.1/',
    'http://198.18.0.1/',
    'http://224.0.0.1/',
    'http://255.255.255.255/',
    'http://user@example.com/',
    'http://:pass@example.com/',
  ];

  it.each(ssrfBypassVectors)('blocks SSRF bypass vector: %s', (url) => {
    const res = validatePublicHttpUrl(url);
    expect(res.ok, `Expected ${url} to be blocked, got ok=${res.ok}`).toBe(false);
  });

  it('blocks redirect-to-localhost and protocol-relative internal redirects in /api/expand', async () => {
    // 1. Direct redirect to localhost
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: 'http://127.0.0.1:8787/internal' },
      }),
    );

    const r1 = await app.request('/api/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/go' }),
    });
    expect(r1.status).toBe(400);
    const j1 = (await r1.json()) as { ok: boolean; code?: string };
    expect(j1.ok).toBe(false);
    expect(j1.code).toBe('SSRF_BLOCKED');

    // 2. Protocol-relative redirect to //localhost/admin
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 301,
        headers: { Location: '//localhost/admin' },
      }),
    );

    const r2 = await app.request('/api/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/go2' }),
    });
    expect(r2.status).toBe(400);
    const j2 = (await r2.json()) as { ok: boolean; code?: string };
    expect(j2.code).toBe('SSRF_BLOCKED');

    // 3. Redirect to IPv4-mapped metadata IP
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 307,
        headers: { Location: 'http://[::ffff:169.254.169.254]/latest/meta-data/' },
      }),
    );

    const r3 = await app.request('/api/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/go3' }),
    });
    expect(r3.status).toBe(400);
  });

  it('escapes SVG injection payloads in /api/screenshot?format=svg and sets CSP sandbox', async () => {
    const xssTitle = '"><script>alert(1)</script><svg onload="alert(2)">';
    const xssDesc = '</text><foreignObject><body onload=alert(3)></body></foreignObject><text>';
    const html = `<!doctype html><html><head>
      <title>${xssTitle}</title>
      <meta name="description" content="${xssDesc.replace(/"/g, '&quot;')}">
    </head><body></body></html>`;

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );

    const res = await app.request(
      '/api/screenshot?url=https://example.com/?q=%22%3E%3Cscript%3E&format=svg',
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/svg+xml');
    expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');

    const svg = await res.text();
    expect(svg).not.toContain('<script>');
    expect(svg).not.toContain('<foreignObject>');
    expect(svg).not.toContain('<body');
    expect(svg).not.toContain('onload="alert(2)"');
  });

  it('handles /api/shortener invalid codes and bounded Map FIFO eviction (max 1000)', async () => {
    const invalidCodes = ['ab', 'abc', '12345678901234567', 'bad-code', 'bad_code'];
    for (const code of invalidCodes) {
      const r = await app.request(`/s/${code}`);
      expect(r.status).toBe(404);
    }

    const codes: string[] = [];
    for (let i = 0; i < 1005; i++) {
      const r = await app.request('/api/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: `https://example.com/item/${i}` }),
      });
      expect(r.status).toBe(200);
      const j = (await r.json()) as ShortenResponse;
      codes.push(j.code);
    }

    // First 5 codes must have been evicted
    for (let i = 0; i < 5; i++) {
      const evicted = await app.request(`/s/${codes[i]}`);
      expect(evicted.status).toBe(404);
    }

    // Latest code must still redirect
    const latest = await app.request(`/s/${codes[codes.length - 1]}`);
    expect(latest.status).toBe(302);
    expect(latest.headers.get('location')).toBe('https://example.com/item/1004');
  });
});

describe('Challenger Probe 2: Bangla Avro & Unicode <-> Bijoy Edge Cases', () => {
  it('avroToBangla handles complex conjuncts, reph, kars, and modifiers', () => {
    expect(avroToBangla('kShetro')).toBe('ক্ষেত্র');
    expect(avroToBangla('jNGan')).toBe('জ্ঞান');
    expect(avroToBangla('rokto')).toBe('রক্ত');
    expect(avroToBangla('prothom')).toBe('প্রথম');
    expect(avroToBangla('kormo')).toBe('কর্ম');
    expect(avroToBangla('sUrZo')).toBe('সূর্য');
    expect(avroToBangla('kO kOU')).toBe('কো কৌ');
    expect(avroToBangla('ca^d ha^s ba^shi')).toBe('চাঁদ হাঁস বাঁশি');
    expect(avroToBangla('ut`sob')).toBe('উৎসব');
    expect(avroToBangla('tIkShNo')).toBe('তীক্ষ্ণ');
    expect(avroToBangla('shikkha')).toBe('শিক্ষা');
  });

  it('unicodeToBijoy & bijoyToUnicode round-trip complex conjuncts, reph, o/ou-kars, and chandrabindu', () => {
    const complexWords = [
      'ক্ষেত্র',
      'জ্ঞান',
      'রক্ত',
      'ত্রাণ',
      'প্রথম',
      'কর্ম',
      'কর্মে',
      'কার্তিক',
      'সূর্য',
      'সর্বোত্তম',
      'সৌন্দর্য',
      'চাঁদ',
      'হ্যাঁ',
      'পৌঁছা',
      'গোঁফ',
      'যন্ত্রণা',
      'স্বাস্থ্য',
      'স্বাধীনতা',
      'দায়িত্ব',
      'উজ্জ্বল',
      'উচ্ছ্বাস',
      'আকাঙ্ক্ষা',
      'তীক্ষ্ণ',
      'স্ত্রী',
      'স্ক্রিপ্ট',
      'কৌতূহল',
      'উৎসব',
      'শ্রমিক',
      'শ্রেণী',
      'ভদ্রলোক',
      'প্রেম',
      'গ্রাম',
      'ব্রাহ্মণ',
      'সংস্কৃতি',
    ];

    for (const word of complexWords) {
      const bijoy = unicodeToBijoy(word);
      expect(bijoy.length, `Bijoy empty for ${word}`).toBeGreaterThan(0);
      expect(bijoyToUnicode(bijoy), `Round-trip failed for "${word}" (bijoy="${bijoy}")`).toBe(word);
    }

    // Decomposed ো (\u09C7\u09BE) and ৌ (\u09C7\u09D7)
    expect(unicodeToBijoy('ক\u09C7\u09BE')).toBe('†Kv');
    expect(unicodeToBijoy('ক\u09C7\u09D7')).toBe('†KŠ');
    expect(bijoyToUnicode('‡KŠZK')).toBe('কৌতক');
    expect(bijoyToUnicode('‡KŠZyK')).toBe('কৌতুক');

    // Reph + conjunct + kar
    expect(bijoyToUnicode(unicodeToBijoy('দুর্ভাগ্য'))).toBe('দুর্ভাগ্য');
    expect(bijoyToUnicode(unicodeToBijoy('আশীর্বাদ'))).toBe('আশীর্বাদ');
    expect(bijoyToUnicode(unicodeToBijoy('কর্তৃপক্ষ'))).toBe('কর্তৃপক্ষ');
    expect(bijoyToUnicode(unicodeToBijoy('পার্শ্ববর্তী'))).toBe('পার্শ্ববর্তী');
  });

  it('banglaToBanglish handles complex inputs cleanly', () => {
    expect(banglaToBanglish('চাঁদ')).toBe('chand');
    expect(banglaToBanglish('কর্ম')).toBe('kormo');
    expect(banglaToBanglish('জ্ঞান')).toBe('gyan');
    expect(banglaToBanglish('ক্ষমা')).toBe('khoma');
  });
});

describe('Challenger Probe 3: BD NID & SSC/HSC GPA Edge Cases', () => {
  it('parses noisy OCR NID text across Smart 10-digit, Old 13-digit, Old 17-digit, and Bangla digits', () => {
    // 1. Multi-line Smart NID with labels separated from values
    const multiLineSmart = `গণপ্রজাতন্ত্রী বাংলাদেশ সরকার
জাতীয় পরিচয় পত্র
নাম:
সাদিয়া আফরিন
Name:
SADIA AFRIN
পিতা:
মোঃ রফিকুল ইসলাম
মাতা:
নাসরিন আক্তার
Date of Birth: ১৫ Oct ১৯৯৯
ID NO: ৫৫২ ৩৪১ ৯০৮৭`;
    const p1 = parseBdNidText(multiLineSmart);
    expect(p1.nidNumber).toBe('5523419087');
    expect(p1.nidType).toBe('Smart Card (10-digit)');
    expect(p1.nameBangla).toBe('সাদিয়া আফরিন');
    expect(p1.nameEnglish).toBe('SADIA AFRIN');
    expect(p1.fatherName).toBe('মোঃ রফিকুল ইসলাম');
    expect(p1.motherName).toBe('নাসরিন আক্তার');
    expect(p1.dateOfBirth).toBe('15 Oct 1999');

    // 2. Noisy unlabeled OCR with 17-digit NID and Bangla digits
    const noisy17 = `Some random header noise
MD TARIQUL ISLAM
Father: ABDUS SALAM
Mother: FATEMA KHATUN
০১/০৫/১৯৮৮
১৯৮৮২৬৯৫৪৩২১০৯৮৭৬`;
    const p2 = parseBdNidText(noisy17);
    expect(p2.nidNumber).toBe('19882695432109876');
    expect(p2.nidType).toBe('Old NID (17-digit)');
    expect(p2.dateOfBirth).toBe('01/05/1988');
    expect(p2.nameEnglish).toBe('MD TARIQUL ISLAM');

    // 3. Old 13-digit with hyphens and "National ID Card No:" label
    const old13Hyphen = `Name: HASAN MAHMUD
Date of Birth: 12-12-1982
National ID Card No: 269-543-210-9876`;
    const p3 = parseBdNidText(old13Hyphen);
    expect(p3.nidNumber).toBe('2695432109876');
    expect(p3.nidType).toBe('Old NID (13-digit)');
  });

  it('enforces BD SSC/HSC GPA 4th subject and compulsory F rules', () => {
    // Optional <= 2.00 gives 0 bonus
    const opt200 = calculateSscHscGpa([
      { name: 'Bangla', gradePoint: 4.0 },
      { name: 'English', gradePoint: 3.5 },
      { name: 'ICT', gradePoint: 4.0 },
      { name: 'Biology', gradePoint: 2.0, isOptional: true },
    ]);
    expect(opt200.passed).toBe(true);
    expect(opt200.bonusPoints).toBe(0);
    expect(opt200.gpa).toBe(3.83);

    const opt100 = calculateSscHscGpa([
      { name: 'Bangla', gradePoint: 4.0 },
      { name: 'English', gradePoint: 4.0 },
      { name: 'Biology', gradePoint: 1.0, isOptional: true },
    ]);
    expect(opt100.passed).toBe(true);
    expect(opt100.bonusPoints).toBe(0);
    expect(opt100.gpa).toBe(4.0);

    // Optional F (0.0) still passes if compulsory subjects pass
    const optFail = calculateSscHscGpa([
      { name: 'Bangla', gradePoint: 4.0 },
      { name: 'English', gradePoint: 4.0 },
      { name: 'Biology', gradePoint: 0.0, isOptional: true },
    ]);
    expect(optFail.passed).toBe(true);
    expect(optFail.bonusPoints).toBe(0);
    expect(optFail.gpa).toBe(4.0);

    // Compulsory F yields 0.00 / F even with 4th subject A+ (5.0)
    const compFail = calculateSscHscGpa([
      { name: 'Bangla', gradePoint: 5.0 },
      { name: 'English', gradePoint: 5.0 },
      { name: 'Math', gradePoint: 0.0 },
      { name: 'Biology', gradePoint: 5.0, isOptional: true },
    ]);
    expect(compFail.passed).toBe(false);
    expect(compFail.gpa).toBe(0);
    expect(compFail.letterGrade).toBe('F');
    expect(compFail.bonusPoints).toBe(0);
  });
});
