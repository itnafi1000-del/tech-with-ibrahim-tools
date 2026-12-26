import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  avroToBangla,
  banglaToBanglish,
  bijoyToUnicode,
  convertDocxEncoding,
  convertMixedUnicodeToBijoy,
  isBijoyFontName,
  looksLikeBijoyText,
  parseDocxWithFontAwareness,
  unicodeToBijoy,
} from '../../src/engines/bangla';

describe('Bangla Engines (Avro Phonetic, Reverse & Unicode ↔ Bijoy)', () => {
  describe('avroToBangla', () => {
    it('converts standalone vowels, consonants, and kars', () => {
      expect(avroToBangla('ami bangla')).toBe('আমি বাংলা');
      expect(avroToBangla('a i I u U e OI O OU rri')).toBe(
        'আ ই ঈ উ ঊ এ ঐ ও ঔ ঋ',
      );
      expect(avroToBangla('ka ki kI ku kU krri ke kOI kO kOU')).toBe(
        'কা কি কী কু কূ কৃ কে কৈ কো কৌ',
      );
    });

    it('converts conjuncts, clusters, and special modifiers', () => {
      expect(avroToBangla('bangladesh')).toBe('বাংলাদেশ');
      expect(avroToBangla('shikkha')).toBe('শিক্ষা');
      expect(avroToBangla('jNGan')).toBe('জ্ঞান');
      expect(avroToBangla('ShTh')).toBe('ষ্ঠ');
      expect(avroToBangla('t`')).toBe('ৎ');
      expect(avroToBangla('ca^d')).toBe('চাঁদ');
    });

    it('handles digits, decimal points, dari, and backtick separation', () => {
      expect(avroToBangla('2026.')).toBe('২০২৬।');
      expect(avroToBangla('3.14')).toBe('৩.১৪');
      expect(avroToBangla('b`r')).toBe('বর');
      expect(avroToBangla('')).toBe('');
    });
  });

  describe('banglaToBanglish', () => {
    it('transliterates Unicode Bangla words, kars, conjuncts, and digits to Romanized Banglish', () => {
      expect(banglaToBanglish('আমি বাংলা')).toBe('ami bangla');
      expect(banglaToBanglish('বাংলাদেশ ২০২৬।')).toBe('bangladesh 2026.');
      expect(banglaToBanglish('শিক্ষা ও বিজ্ঞান')).toBe('shikkha o biggan');
      expect(banglaToBanglish('৳১০০')).toBe('Tk100');
      expect(banglaToBanglish('')).toBe('');
    });
  });

  describe('unicodeToBijoy & bijoyToUnicode', () => {
    it('converts standalone vowels, digits, and dari', () => {
      expect(unicodeToBijoy('অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ')).toBe('A Av B C D E F G H I J');
      expect(bijoyToUnicode('A Av B C D E F G H I J')).toBe('অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ');
      expect(unicodeToBijoy('২০২৬।')).toBe('2026|');
      expect(bijoyToUnicode('2026|')).toBe('২০২৬।');
    });

    it('reorders pre-kars (ি, ে, ৈ) and split-kars (ো, ৌ) accurately', () => {
      expect(unicodeToBijoy('কি কে কৈ কো কৌ')).toBe('wK †K ‰K †Kv †KŠ');
      expect(bijoyToUnicode('wK †K ‰K †Kv †KŠ')).toBe('কি কে কৈ কো কৌ');
    });

    it('handles conjuncts, phalas, and reph with clean round-trips', () => {
      const samples = [
        'বাংলাদেশ আমার সোনার বাংলা।',
        'শিক্ষা, বিজ্ঞান, প্রযুক্তি এবং কর্মসংস্থান।',
        'কথা, প্রীতি, ত্রাণ, জ্ঞান, ক্ষমা ও স্বদেশ।',
        '২০২৬ সালের নতুন অফিসের ঠিকানা: ঢাকা-১২০৭।',
      ];

      for (const sample of samples) {
        const bijoy = unicodeToBijoy(sample);
        expect(bijoy.length).toBeGreaterThan(0);
        expect(bijoy).not.toBe(sample);
        expect(bijoyToUnicode(bijoy)).toBe(sample);
      }
    });

    it('handles common SutonnyMJ variants on decode', () => {
      expect(bijoyToUnicode('Kg©')).toBe('কর্ম');
      expect(bijoyToUnicode('cÖwZ')).toBe('প্রতি');
      expect(bijoyToUnicode('cªwZ')).toBe('প্রতি');
      expect(bijoyToUnicode('wKš‘')).toBe('কিন্তু');
      expect(bijoyToUnicode('gš¿Yvjq')).toBe('মন্ত্রণালয়');
      expect(bijoyToUnicode('`vwqZ¡')).toBe('দায়িত্ব');
      expect(bijoyToUnicode('¸i“Z¡c~Y©')).toBe('গুরুত্বপূর্ণ');
      expect(bijoyToUnicode('iƒc')).toBe('রূপ');
    });

    it('detects Bijoy font names vs Unicode Bangla fonts and preserves English in mixed text', () => {
      expect(isBijoyFontName('SutonnyMJ')).toBe(true);
      expect(isBijoyFontName('Sulekha')).toBe(true);
      expect(isBijoyFontName('SutonnyOMJ')).toBe(false);
      expect(isBijoyFontName('Nirmala UI')).toBe(false);
      expect(isBijoyFontName('Calibri')).toBe(false);
      expect(looksLikeBijoyText('evsjv‡`k Avgvi †`k')).toBe(true);
      expect(looksLikeBijoyText('Date: 26 December 2026')).toBe(false);

      const mixed = 'বাংলাদেশ Date: 2026';
      const converted = convertMixedUnicodeToBijoy(mixed, true);
      expect(converted).toContain('Date: 2026');
      expect(converted).not.toContain('বাংলাদেশ');
    });

    it('parses and converts a mixed SutonnyMJ + Nikosh + Calibri .docx ZIP losslessly', async () => {
      const zip = new JSZip();
      zip.file(
        'word/styles.xml',
        `<?xml version="1.0" encoding="UTF-8"?>
        <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri"/></w:rPr></w:rPrDefault></w:docDefaults>
        </w:styles>`,
      );
      zip.file(
        'word/document.xml',
        `<?xml version="1.0" encoding="UTF-8"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:r>
                <w:rPr><w:rFonts w:ascii="SutonnyMJ" w:hAnsi="SutonnyMJ"/></w:rPr>
                <w:t>evsjv‡\`k </w:t>
              </w:r>
              <w:r>
                <w:rPr><w:rFonts w:ascii="Nikosh" w:hAnsi="Nikosh"/></w:rPr>
                <w:t>শিক্ষা </w:t>
              </w:r>
              <w:r>
                <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr>
                <w:t>Date: 2026</w:t>
              </w:r>
            </w:p>
          </w:body>
        </w:document>`,
      );
      const buf = await zip.generateAsync({ type: 'arraybuffer' });

      const parsed = await parseDocxWithFontAwareness(buf);
      expect(parsed.stats.bijoyRuns).toBe(1);
      expect(parsed.stats.unicodeBanglaRuns).toBe(1);
      expect(parsed.stats.englishRuns).toBe(1);
      const para = parsed.blocks[0];
      expect(para.kind).toBe('p');
      if (para.kind === 'p') {
        expect(para.runs[0].displayUnicodeText).toBe('বাংলাদেশ ');
        expect(para.runs[0].rawText).toBe('evsjv‡`k ');
        expect(para.runs[1].displayUnicodeText).toBe('শিক্ষা ');
        expect(para.runs[2].displayUnicodeText).toBe('Date: 2026');
      }

      const toUnicodeBuf = await convertDocxEncoding(buf, 'bijoy-to-unicode');
      const reopened = await parseDocxWithFontAwareness(
        toUnicodeBuf.buffer.slice(toUnicodeBuf.byteOffset, toUnicodeBuf.byteOffset + toUnicodeBuf.byteLength) as ArrayBuffer,
      );
      expect(reopened.stats.bijoyRuns).toBe(0);
      expect(reopened.stats.unicodeBanglaRuns).toBe(2);
      expect(reopened.stats.englishRuns).toBe(1);
      const p2 = reopened.blocks[0];
      if (p2.kind === 'p') {
        expect(p2.runs[0].rawText).toBe('বাংলাদেশ ');
        expect(p2.runs[1].rawText).toBe('শিক্ষা ');
        expect(p2.runs[2].rawText).toBe('Date: 2026');
      }
    });

    it('merges split MS Word Bijoy runs (with proofErr siblings) and fixes chandrabindu+kar order', async () => {
      // Chandrabindu before post-kar in Bijoy ANSI must place Unicode kar before chandrabindu
      expect(bijoyToUnicode('Kuv')).toBe('কাঁ');

      const zip = new JSZip();
      zip.file(
        'word/document.xml',
        `<?xml version="1.0" encoding="UTF-8"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p>
              <w:r><w:rPr><w:rFonts w:ascii="SutonnyMJ"/></w:rPr><w:t>w</w:t></w:r>
              <w:proofErr w:type="spellStart"/>
              <w:r><w:rPr><w:rFonts w:ascii="SutonnyMJ"/></w:rPr><w:t>Kš</w:t></w:r>
              <w:r><w:rPr><w:rFonts w:ascii="SutonnyMJ"/></w:rPr><w:t>‘</w:t></w:r>
              <w:proofErr w:type="spellEnd"/>
            </w:p>
          </w:body>
        </w:document>`,
      );
      const buf = await zip.generateAsync({ type: 'arraybuffer' });

      const parsed = await parseDocxWithFontAwareness(buf);
      const para = parsed.blocks[0];
      expect(para.kind).toBe('p');
      if (para.kind === 'p') {
        expect(para.runs).toHaveLength(1);
        expect(para.runs[0].displayUnicodeText).toBe('কিন্তু');
      }

      const converted = await convertDocxEncoding(buf, 'bijoy-to-unicode');
      const reopened = await parseDocxWithFontAwareness(
        converted.buffer.slice(converted.byteOffset, converted.byteOffset + converted.byteLength) as ArrayBuffer,
      );
      const p2 = reopened.blocks[0];
      if (p2.kind === 'p') {
        expect(p2.runs.map((r) => r.rawText).join('')).toBe('কিন্তু');
      }
    });
  });
});
