const STANDALONE_VOWELS: Record<string, string> = {
  'অ': 'o',
  'আ': 'a',
  'ই': 'i',
  'ঈ': 'ee',
  'উ': 'u',
  'ঊ': 'oo',
  'ঋ': 'ri',
  'এ': 'e',
  'ঐ': 'oi',
  'ও': 'o',
  'ঔ': 'ou',
};

const KAR_SIGNS: Record<string, string> = {
  'া': 'a',
  'ি': 'i',
  'ী': 'i',
  'ু': 'u',
  'ূ': 'u',
  'ৃ': 'ri',
  'ে': 'e',
  'ৈ': 'oi',
  'ো': 'o',
  'ৌ': 'ou',
};

const CONSONANTS: Record<string, string> = {
  'ক': 'k',
  'খ': 'kh',
  'গ': 'g',
  'ঘ': 'gh',
  'ঙ': 'ng',
  'চ': 'ch',
  'ছ': 'chh',
  'জ': 'j',
  'ঝ': 'jh',
  'ঞ': 'n',
  'ট': 't',
  'ঠ': 'th',
  'ড': 'd',
  'ঢ': 'dh',
  'ণ': 'n',
  'ত': 't',
  'থ': 'th',
  'দ': 'd',
  'ধ': 'dh',
  'ন': 'n',
  'প': 'p',
  'ফ': 'ph',
  'ব': 'b',
  'ভ': 'bh',
  'ম': 'm',
  'য': 'j',
  'র': 'r',
  'ল': 'l',
  'শ': 'sh',
  'ষ': 'sh',
  'স': 's',
  'হ': 'h',
  'ড়': 'r',
  'ঢ়': 'rh',
  'য়': 'y',
};

const SPECIAL_CONSONANTS: Record<string, string> = {
  'ং': 'ng',
  'ঃ': 'h',
  'ঁ': 'n',
  'ৎ': 't',
};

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

const HASANTA = '্';

function isBanglaConsonant(ch: string | undefined): boolean {
  return ch !== undefined && ch in CONSONANTS;
}

function isBanglaChar(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return code >= 0x0980 && code <= 0x09ff;
}

export function banglaToBanglish(input: string): string {
  if (!input) return '';

  let out = '';
  const chars = Array.from(input);
  const len = chars.length;

  for (let i = 0; i < len; i++) {
    const ch = chars[i];
    const prev = i > 0 ? chars[i - 1] : undefined;
    const next = i + 1 < len ? chars[i + 1] : undefined;
    const next2 = i + 2 < len ? chars[i + 2] : undefined;

    // Digits & punctuation
    if (ch in BANGLA_DIGITS) {
      out += BANGLA_DIGITS[ch];
      continue;
    }
    if (ch === '।') {
      out += '.';
      continue;
    }
    if (ch === '৳') {
      out += 'Tk';
      continue;
    }

    // Standalone vowels
    if (ch in STANDALONE_VOWELS) {
      out += STANDALONE_VOWELS[ch];
      continue;
    }

    // Kar signs (already attached to preceding consonant)
    if (ch in KAR_SIGNS) {
      out += KAR_SIGNS[ch];
      continue;
    }

    // Hasanta handled as part of consonant cluster
    if (ch === HASANTA) {
      continue;
    }

    // Special modifiers (ং, ঃ, ঁ, ৎ)
    if (ch in SPECIAL_CONSONANTS) {
      // Avoid doubling 'nn' if ঁ follows ন
      if (ch === 'ঁ' && out.endsWith('n')) {
        continue;
      }
      out += SPECIAL_CONSONANTS[ch];
      continue;
    }

    // Consonants (with special conjuncts)
    if (ch in CONSONANTS) {
      const atWordStart = !isBanglaChar(prev);
      let emittedConjunct = false;

      // ক্ষ (ক + ্ + ষ)
      if (ch === 'ক' && next === HASANTA && next2 === 'ষ') {
        out += atWordStart ? 'kh' : 'kkh';
        i += 2;
        emittedConjunct = true;
      } else if (ch === 'জ' && next === HASANTA && next2 === 'ঞ') {
        // জ্ঞ (জ + ্ + ঞ)
        out += atWordStart ? 'gy' : 'gg';
        i += 2;
        emittedConjunct = true;
      } else if (ch === 'হ' && next === HASANTA && next2 === 'ম') {
        out += 'hm';
        i += 2;
        emittedConjunct = true;
      } else if (prev === HASANTA && ch === 'য') {
        // Ya-phala (্য)
        out += 'y';
        emittedConjunct = true;
      } else if (prev === HASANTA && ch === 'ব') {
        // Ba-phala (্ব)
        if (i >= 2 && chars[i - 2] === 'স' && !isBanglaChar(i >= 3 ? chars[i - 3] : undefined)) {
          out += 'w';
        }
        // otherwise silent gemination / minimal sound
        emittedConjunct = true;
      } else if (prev === HASANTA && ch === 'ম') {
        // Ma-phala after consonant: silent at word start, doubles or 'm' otherwise
        const beforeHasanta = i >= 2 ? chars[i - 2] : undefined;
        const wordStartCluster = !isBanglaChar(i >= 3 ? chars[i - 3] : undefined);
        if (!wordStartCluster || beforeHasanta === 'ক' || beforeHasanta === 'গ') {
          out += 'm';
        }
        emittedConjunct = true;
      } else {
        out += CONSONANTS[ch];
      }

      // Check after consuming any 2-char conjunct whether the cluster continues or ends
      const afterCluster = i + 1 < len ? chars[i + 1] : undefined;
      if (afterCluster === HASANTA) {
        // Continues into conjunct; no inherent vowel here
        continue;
      }

      // If followed by kar sign or special modifier (ং/ঃ/ঁ), that will emit next
      if (
        afterCluster !== undefined &&
        (afterCluster in KAR_SIGNS || afterCluster in SPECIAL_CONSONANTS)
      ) {
        continue;
      }

      // Inherent 'o' before another Bangla consonant or vowel inside the same word
      if (
        afterCluster !== undefined &&
        (isBanglaConsonant(afterCluster) || afterCluster in STANDALONE_VOWELS)
      ) {
        // Keep inherent 'o' unless word is ending right after
        out += 'o';
      } else if (emittedConjunct && prev === HASANTA && !isBanglaChar(afterCluster)) {
        // Word-final conjunct cluster (e.g. কর্ম -> kormo, শক্ত -> shokto)
        out += 'o';
      }

      continue;
    }

    // Any other ASCII / punctuation / whitespace
    out += ch;
  }

  return out;
}
