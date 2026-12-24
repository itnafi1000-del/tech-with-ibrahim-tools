type PrevKind = 'start' | 'vowel' | 'consonant' | 'nonconjunct';

interface Rule {
  key: string;
  handle: (prev: PrevKind, nextChar: string) => { out: string; nextPrev: PrevKind } | null;
}

const VOWELS_RULES: Array<{
  keys: string[];
  standalone: string;
  kar: string;
  inherent?: boolean;
}> = [
  { keys: ['rri'], standalone: 'ঋ', kar: 'ৃ' },
  { keys: ['OI'], standalone: 'ঐ', kar: 'ৈ' },
  { keys: ['OU'], standalone: 'ঔ', kar: 'ৌ' },
  { keys: ['a', 'A'], standalone: 'আ', kar: 'া' },
  { keys: ['i'], standalone: 'ই', kar: 'ি' },
  { keys: ['I'], standalone: 'ঈ', kar: 'ী' },
  { keys: ['u'], standalone: 'উ', kar: 'ু' },
  { keys: ['U'], standalone: 'ঊ', kar: 'ূ' },
  { keys: ['e', 'E'], standalone: 'এ', kar: 'ে' },
  { keys: ['O'], standalone: 'ও', kar: 'ো' },
  { keys: ['o'], standalone: 'অ', kar: '', inherent: true },
];

const CONSONANT_MAP: Array<[string, string, PrevKind?]> = [
  // Multi-char special conjuncts & clusters first (longest match)
  ['nggh', 'ঙ্ঘ'],
  ['ngkh', 'ঙ্খ'],
  ['kShN', 'ক্ষ্ণ'],
  ['kShm', 'ক্ষ্ম'],
  ['kkh', 'ক্ষ'],
  ['kSh', 'ক্ষ'],
  ['ngg', 'ঙ্গ'],
  ['ngk', 'ঙ্ক'],
  ['ShTh', 'ষ্ঠ'],
  ['ShT', 'ষ্ট'],
  ['chh', 'ছ'],
  ['jNG', 'জ্ঞ'],
  ['Gyn', 'জ্ঞ'],
  ['kh', 'খ'],
  ['gh', 'ঘ'],
  ['Ng', 'ঙ'],
  ['ch', 'ছ'],
  ['jh', 'ঝ'],
  ['NG', 'ঞ'],
  ['Th', 'ঠ'],
  ['Dh', 'ঢ'],
  ['th', 'থ'],
  ['dh', 'ধ'],
  ['ph', 'ফ'],
  ['bh', 'ভ'],
  ['sh', 'শ'],
  ['Sh', 'ষ'],
  ['Rh', 'ঢ়'],
  ['ng', 'ং', 'nonconjunct'],
  ['t`', 'ৎ', 'nonconjunct'],
  ['k', 'ক'],
  ['g', 'গ'],
  ['c', 'চ'],
  ['j', 'জ'],
  ['T', 'ট'],
  ['D', 'ড'],
  ['N', 'ণ'],
  ['t', 'ত'],
  ['d', 'দ'],
  ['n', 'ন'],
  ['p', 'প'],
  ['f', 'ফ'],
  ['b', 'ব'],
  ['v', 'ভ'],
  ['m', 'ম'],
  ['z', 'য'],
  ['r', 'র'],
  ['l', 'ল'],
  ['S', 'ষ'],
  ['s', 'স'],
  ['h', 'হ'],
  ['R', 'ড়'],
  ['Y', 'য়', 'nonconjunct'],
];

const DIGIT_MAP: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

const RULES: Rule[] = (() => {
  const list: Rule[] = [];

  // Special non-post-consonant diphthongs oi / ou
  list.push({
    key: 'oi',
    handle: (prev) => {
      if (prev === 'consonant') return null; // let 'o' be inherent and 'i' be ই
      return { out: 'ঐ', nextPrev: 'vowel' };
    },
  });
  list.push({
    key: 'ou',
    handle: (prev) => {
      if (prev === 'consonant') return null; // let 'o' be inherent and 'u' be উ
      return { out: 'ঔ', nextPrev: 'vowel' };
    },
  });

  // Vowels
  for (const v of VOWELS_RULES) {
    for (const key of v.keys) {
      list.push({
        key,
        handle: (prev) => {
          if (prev === 'consonant') {
            return { out: v.kar, nextPrev: 'vowel' };
          }
          return { out: v.standalone, nextPrev: 'vowel' };
        },
      });
    }
  }

  // Semivowels y, Z, w
  list.push({
    key: 'y',
    handle: (prev) => {
      if (prev === 'consonant') {
        return { out: '্য', nextPrev: 'consonant' };
      }
      return { out: 'য়', nextPrev: 'consonant' };
    },
  });
  list.push({
    key: 'Z',
    handle: (prev) => {
      if (prev === 'consonant') {
        return { out: '্য', nextPrev: 'consonant' };
      }
      return { out: 'য', nextPrev: 'consonant' };
    },
  });
  list.push({
    key: 'w',
    handle: (prev) => {
      if (prev === 'consonant') {
        return { out: '্ব', nextPrev: 'consonant' };
      }
      return { out: 'ও', nextPrev: 'vowel' };
    },
  });

  // Consonants
  for (const [key, char, kind] of CONSONANT_MAP) {
    list.push({
      key,
      handle: (prev) => {
        if (kind === 'nonconjunct') {
          return { out: char, nextPrev: 'nonconjunct' };
        }
        if (prev === 'consonant') {
          return { out: '্' + char, nextPrev: 'consonant' };
        }
        return { out: char, nextPrev: 'consonant' };
      },
    });
  }

  // Escaped / multi-char punctuation
  list.push({
    key: ',,',
    handle: () => ({ out: '্', nextPrev: 'nonconjunct' }),
  });
  list.push({
    key: '..',
    handle: () => ({ out: '.', nextPrev: 'start' }),
  });
  list.push({
    key: '::',
    handle: () => ({ out: ':', nextPrev: 'start' }),
  });
  list.push({
    key: '^',
    handle: () => ({ out: 'ঁ', nextPrev: 'nonconjunct' }),
  });
  list.push({
    key: ':',
    handle: () => ({ out: 'ঃ', nextPrev: 'nonconjunct' }),
  });
  list.push({
    key: '$',
    handle: () => ({ out: '৳', nextPrev: 'start' }),
  });

  // Sort strictly by descending key length so longest match wins
  list.sort((a, b) => b.key.length - a.key.length);
  return list;
})();

const MAX_RULE_LEN = RULES.reduce((max, r) => Math.max(max, r.key.length), 1);

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

export function avroToBangla(input: string): string {
  if (!input) return '';

  let result = '';
  let prev: PrevKind = 'start';
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    // Backtick acts as an explicit cluster separator in Avro
    if (ch === '`') {
      prev = 'start';
      i += 1;
      continue;
    }

    // Digits
    if (ch in DIGIT_MAP) {
      result += DIGIT_MAP[ch];
      prev = 'start';
      i += 1;
      continue;
    }

    // Whitespace resets word/syllable state
    if (/\s/.test(ch)) {
      result += ch;
      prev = 'start';
      i += 1;
      continue;
    }

    // Single dot: keep decimal point between digits, otherwise Bangla dari '।'
    if (ch === '.' && input[i + 1] !== '.') {
      const prevCh = i > 0 ? input[i - 1] : undefined;
      const nextCh = input[i + 1];
      if (isDigit(prevCh) && isDigit(nextCh)) {
        result += '.';
      } else {
        result += '।';
      }
      prev = 'start';
      i += 1;
      continue;
    }

    let matched = false;
    const maxTry = Math.min(MAX_RULE_LEN, len - i);

    for (let tryLen = maxTry; tryLen >= 1; tryLen--) {
      const slice = input.slice(i, i + tryLen);
      for (const rule of RULES) {
        if (rule.key.length !== tryLen || rule.key !== slice) continue;
        const nextChar = i + tryLen < len ? input[i + tryLen] : '';
        const applied = rule.handle(prev, nextChar);
        if (applied) {
          result += applied.out;
          prev = applied.nextPrev;
          i += tryLen;
          matched = true;
          break;
        }
      }
      if (matched) break;
    }

    if (!matched) {
      result += ch;
      prev = 'start';
      i += 1;
    }
  }

  return result;
}
