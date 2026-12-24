import { describe, expect, it } from 'vitest';
import {
  avroToBangla,
  banglaToBanglish,
  bijoyToUnicode,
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
    });
  });
});
