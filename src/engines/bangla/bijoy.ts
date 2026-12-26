const HASANTA = '্';
const ZWJ = '\u200D';

const UNICODE_STANDALONE_VOWELS: Record<string, string> = {
  'অ': 'A',
  'আ': 'Av',
  'ই': 'B',
  'ঈ': 'C',
  'উ': 'D',
  'ঊ': 'E',
  'ঋ': 'F',
  'এ': 'G',
  'ঐ': 'H',
  'ও': 'I',
  'ঔ': 'J',
};

const UNICODE_CONSONANTS: Record<string, string> = {
  'ক': 'K',
  'খ': 'L',
  'গ': 'M',
  'ঘ': 'N',
  'ঙ': 'O',
  'চ': 'P',
  'ছ': 'Q',
  'জ': 'R',
  'ঝ': 'S',
  'ঞ': 'T',
  'ট': 'U',
  'ঠ': 'V',
  'ড': 'W',
  'ঢ': 'X',
  'ণ': 'Y',
  'ত': 'Z',
  'থ': '_',
  'দ': '`',
  'ধ': 'a',
  'ন': 'b',
  'প': 'c',
  'ফ': 'd',
  'ব': 'e',
  'ভ': 'f',
  'ম': 'g',
  'য': 'h',
  'র': 'i',
  'ল': 'j',
  'শ': 'k',
  'ষ': 'l',
  'স': 'm',
  'হ': 'n',
  'ড়': 'o',
  'ঢ়': 'p',
  'য়': 'q',
};

const UNICODE_MODIFIERS: Record<string, string> = {
  'ৎ': 'r',
  'ং': 's',
  'ঃ': 't',
  'ঁ': 'u',
};

const UNICODE_DIGITS: Record<string, string> = {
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

const BIJOY_DIGITS: Record<string, string> = {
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

// Bijective core conjuncts (SutonnyMJ) ordered longest-first when matching
const CONJUNCT_PAIRS: Array<[string, string]> = [
  ['ক্ষ্ম', '¶¥'],
  ['ক্ষ', '¶'],
  ['জ্ঞ', 'Á'],
  ['হ্ম', 'n¥'],
  ['হ্ন', 'nœ'],
  ['হ্ব', 'n¦'],
  ['ক্ত', '³'],
  ['ক্ট', '±'],
  ['ক্ক', '°'],
  ['ক্র', 'µ'],
  ['ক্স', '·'],
  ['গ্র', 'MÖ'],
  ['গ্ধ', '»'],
  ['ঙ্ক', '¼'],
  ['ঙ্গ', '½'],
  ['চ্চ', '”P'],
  ['চ্ছ', '”Q'],
  ['জ্জ', '¾'],
  ['জ্ঝ', '¿'],
  ['জ্ব', 'À'],
  ['ঞ্চ', 'Â'],
  ['ঞ্ছ', 'Ã'],
  ['ঞ্জ', 'Ä'],
  ['ঞ্ঝ', 'Å'],
  ['ট্ট', 'Æ'],
  ['ড্ড', 'Ç'],
  ['ণ্ট', 'È'],
  ['ণ্ঠ', 'É'],
  ['ণ্ড', 'Ê'],
  ['ত্ত', 'Ë'],
  ['ত্থ', 'Ì'],
  ['ত্ম', 'Í'],
  ['ত্র', 'Î'],
  ['দ্দ', 'Ï'],
  ['দ্ধ', '×'],
  ['দ্ব', 'Ø'],
  ['দ্ম', 'Ð'],
  ['ন্ত', 'š—'],
  ['ন্দ', '›`'],
  ['ন্ধ', 'Ü'],
  ['ন্ন', 'Ú'],
  ['প্ট', 'Ý'],
  ['প্ত', 'Þ'],
  ['প্প', 'ß'],
  ['প্স', 'à'],
  ['প্র', 'cÖ'],
  ['ব্জ', 'á'],
  ['ব্দ', 'â'],
  ['ব্ধ', 'ã'],
  ['ব্ব', 'ä'],
  ['ব্র', 'eÖ'],
  ['ভ্র', 'fÖ'],
  ['ম্ন', 'å'],
  ['ম্প', 'æ'],
  ['ম্ফ', 'ç'],
  ['ম্ব', 'è'],
  ['ম্ভ', 'é'],
  ['ম্ম', 'ê'],
  ['ল্ক', 'ë'],
  ['ল্গ', 'ì'],
  ['ল্ট', 'í'],
  ['ল্ড', 'î'],
  ['ল্প', 'ï'],
  ['ল্ল', 'ð'],
  ['শ্চ', 'ñ'],
  ['শ্ছ', 'ò'],
  ['ষ্ক', 'ó'],
  ['ষ্ট', 'ô'],
  ['ষ্ঠ', 'õ'],
  ['ষ্ণ', 'ö'],
  ['ষ্প', '÷'],
  ['ষ্ফ', 'ø'],
  ['ষ্ম', 'ù'],
  ['স্ক', 'ú'],
  ['স্ট', 'û'],
  ['স্ত', 'ü'],
  ['স্থ', 'ý'],
  ['স্প', 'þ'],
  ['স্ফ', 'ÿ'],
  ['স্ব', 'm¦'],
];

const PHALA_UNICODE_TO_BIJOY: Record<string, string> = {
  'য': '¨',
  'র': 'ª',
  'ব': '¦',
  'ম': '¥',
  'ল': '¬',
  'ন': 'œ',
};

const PHALA_BIJOY_TO_UNICODE: Record<string, string> = {
  '¨': '্য',
  'ª': '্র',
  '«': '্র',
  '¦': '্ব',
  '¡': '্ব',
  '¥': '্ম',
  '¬': '্ল',
  'œ': '্ন',
};

const CONJUNCT_TO_BIJOY = new Map<string, string>(CONJUNCT_PAIRS);
const BIJOY_TO_CONJUNCT = new Map<string, string>(
  CONJUNCT_PAIRS.map(([u, b]) => [b, u]),
);

// Additional common SutonnyMJ variants accepted on Bijoy -> Unicode decode
// (must NOT overwrite existing BIJOY_TO_CONJUNCT entries to preserve lossless round-trips)
const EXTRA_BIJOY_TO_CONJUNCT: Array<[string, string]> = [
  ['Kª', 'ক্র'],
  ['Mª', 'গ্র'],
  ['Zª', 'ত্র'],
  ['cª', 'প্র'],
  ['eª', 'ব্র'],
  ['fª', 'ভ্র'],
  ['²', 'ক্ষ্ম'],
  ['šÍ', 'ন্ত'],
  ['š¿', 'ন্ত্র'],
  ['š‘', 'ন্তু'],
  ['š’', 'ন্থ'],
  ['›W', 'ন্ড'],
  ['›U', 'ন্ট'],
  ['›V', 'ন্ঠ'],
  ['›a', 'ন্ধ'],
  ['¸', 'গু'],
  ['i“', 'রু'],
  ['iƒ', 'রূ'],
  ['k“', 'শু'],
  ['n“', 'হু'],
  ['g“', 'মু'],
  ['Z¡', 'ত্ব'],
  ['m¡', 'স্ব'],
  ['`¡', 'দ্ব'],
  ['e¡', 'ব্ব'],
  ['K¡', 'ক্ব'],
];

for (const [b, u] of EXTRA_BIJOY_TO_CONJUNCT) {
  if (!BIJOY_TO_CONJUNCT.has(b)) {
    BIJOY_TO_CONJUNCT.set(b, u);
  }
}

const BIJOY_CONSONANT_TO_UNICODE: Record<string, string> = Object.fromEntries(
  Object.entries(UNICODE_CONSONANTS).map(([u, b]) => [b, u]),
);

const BIJOY_MODIFIER_TO_UNICODE: Record<string, string> = Object.fromEntries(
  Object.entries(UNICODE_MODIFIERS).map(([u, b]) => [b, u]),
);

const BIJOY_SINGLE_VOWEL_TO_UNICODE: Record<string, string> = {
  A: 'অ',
  B: 'ই',
  C: 'ঈ',
  D: 'উ',
  E: 'ঊ',
  F: 'ঋ',
  G: 'এ',
  H: 'ঐ',
  I: 'ও',
  J: 'ঔ',
};

const ALL_UNICODE_CONJUNCT_KEYS = Array.from(CONJUNCT_TO_BIJOY.keys()).sort(
  (a, b) => b.length - a.length,
);

const ALL_BIJOY_CONJUNCT_KEYS = Array.from(BIJOY_TO_CONJUNCT.keys()).sort(
  (a, b) => b.length - a.length,
);

const KAR_SET = new Set(['া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ']);

function splitKar(kar: string): { pre: string; post: string } {
  switch (kar) {
    case 'া':
      return { pre: '', post: 'v' };
    case 'ি':
      return { pre: 'w', post: '' };
    case 'ী':
      return { pre: '', post: 'x' };
    case 'ু':
      return { pre: '', post: 'y' };
    case 'ূ':
      return { pre: '', post: '~' };
    case 'ৃ':
      return { pre: '', post: '…' };
    case 'ে':
      return { pre: '†', post: '' };
    case 'ৈ':
      return { pre: '‰', post: '' };
    case 'ো':
      return { pre: '†', post: 'v' };
    case 'ৌ':
      return { pre: '†', post: 'Š' };
    default:
      return { pre: '', post: '' };
  }
}

function normalizeUnicodeKars(input: string): string {
  // Merge decomposed ে + া -> ো and ে + ৗ -> ৌ
  return input
    .replace(/\u09C7\u09BE/g, '\u09CB')
    .replace(/\u09C7\u09D7/g, '\u09CC');
}

function encodeConsonantClusterToBijoy(cluster: string): string {
  let out = '';
  let i = 0;

  while (i < cluster.length) {
    // 1. Greedy match known multi-consonant conjuncts
    let matchedConjunct = false;
    for (const key of ALL_UNICODE_CONJUNCT_KEYS) {
      if (cluster.startsWith(key, i)) {
        out += CONJUNCT_TO_BIJOY.get(key)!;
        i += key.length;
        matchedConjunct = true;
        break;
      }
    }
    if (matchedConjunct) {
      // Check if cluster continues with ্ + phala/consonant
      if (i < cluster.length && cluster[i] === HASANTA) {
        const nextChar = cluster[i + 1];
        if (nextChar && nextChar in PHALA_UNICODE_TO_BIJOY) {
          out += PHALA_UNICODE_TO_BIJOY[nextChar];
          i += 2;
        } else if (nextChar && nextChar in UNICODE_CONSONANTS) {
          out += '&';
          i += 1;
        } else {
          out += '&';
          i += 1;
        }
      }
      continue;
    }

    const ch = cluster[i];
    if (ch === ZWJ) {
      i += 1;
      continue;
    }

    if (ch === HASANTA) {
      const nextChar = cluster[i + 1];
      if (nextChar && nextChar in PHALA_UNICODE_TO_BIJOY) {
        out += PHALA_UNICODE_TO_BIJOY[nextChar];
        i += 2;
      } else {
        out += '&';
        i += 1;
      }
      continue;
    }

    if (ch in UNICODE_CONSONANTS) {
      out += UNICODE_CONSONANTS[ch];
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

export function unicodeToBijoy(input: string): string {
  if (!input) return '';
  const text = normalizeUnicodeKars(input);
  let out = '';
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (ch in UNICODE_DIGITS) {
      out += UNICODE_DIGITS[ch];
      i += 1;
      continue;
    }
    if (ch === '।') {
      out += '|';
      i += 1;
      continue;
    }
    if (ch in UNICODE_STANDALONE_VOWELS) {
      out += UNICODE_STANDALONE_VOWELS[ch];
      i += 1;
      continue;
    }
    if (ch in UNICODE_MODIFIERS) {
      out += UNICODE_MODIFIERS[ch];
      i += 1;
      continue;
    }

    // Consonant cluster (possibly starting with Reph র + ্)
    if (ch in UNICODE_CONSONANTS) {
      let hasReph = false;

      if (
        ch === 'র' &&
        text[i + 1] === HASANTA &&
        text[i + 2] !== undefined &&
        text[i + 2] in UNICODE_CONSONANTS
      ) {
        hasReph = true;
        i += 2;
      }

      // Collect base consonant + (্ + consonant)* chain
      let cluster = text[i];
      i += 1;

      while (i < text.length) {
        if (text[i] === ZWJ && text[i + 1] === HASANTA) {
          cluster += ZWJ + HASANTA;
          i += 2;
          if (i < text.length && text[i] in UNICODE_CONSONANTS) {
            cluster += text[i];
            i += 1;
          }
          continue;
        }
        if (text[i] === HASANTA) {
          if (i + 1 < text.length && text[i + 1] in UNICODE_CONSONANTS) {
            cluster += HASANTA + text[i + 1];
            i += 2;
            continue;
          } else {
            // Trailing explicit hasanta
            cluster += HASANTA;
            i += 1;
            break;
          }
        }
        break;
      }

      // Optional following kar sign
      let kar = '';
      if (i < text.length && KAR_SET.has(text[i])) {
        kar = text[i];
        i += 1;
      }

      const { pre, post } = splitKar(kar);
      const encodedCluster = encodeConsonantClusterToBijoy(cluster);
      out += pre + encodedCluster + (hasReph ? '©' : '') + post;
      continue;
    }

    // Standalone kar (edge case)
    if (KAR_SET.has(ch)) {
      const { pre, post } = splitKar(ch);
      out += pre + post;
      i += 1;
      continue;
    }

    if (ch === HASANTA) {
      out += '&';
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

const PRE_KARS = new Set(['w', '†', '‡', '‰']);
const POST_KARS = new Set(['v', 'x', 'y', 'z', '~', '„', '…', 'Š', '“', '‘', 'ƒ']);

function mergeBijoyKar(pre: string, post: string): string {
  if ((pre === '†' || pre === '‡') && post === 'v') return 'ো';
  if ((pre === '†' || pre === '‡') && post === 'Š') return 'ৌ';
  if (pre === 'w') return 'ি' + decodePostKar(post);
  if (pre === '†' || pre === '‡') return 'ে' + decodePostKar(post);
  if (pre === '‰') return 'ৈ' + decodePostKar(post);
  return decodePostKar(post);
}

function decodePostKar(post: string): string {
  switch (post) {
    case 'v':
      return 'া';
    case 'x':
      return 'ী';
    case 'y':
    case 'z':
    case '“':
    case '‘':
      return 'ু';
    case '~':
    case '„':
    case 'ƒ':
      return 'ূ';
    case '…':
      return 'ৃ';
    case 'Š':
      return 'ৌ';
    default:
      return '';
  }
}

function matchBijoyConsonantUnit(
  text: string,
  idx: number,
): { unicode: string; length: number } | null {
  for (const key of ALL_BIJOY_CONJUNCT_KEYS) {
    if (text.startsWith(key, idx)) {
      return { unicode: BIJOY_TO_CONJUNCT.get(key)!, length: key.length };
    }
  }
  const ch = text[idx];
  if (ch && ch in BIJOY_CONSONANT_TO_UNICODE) {
    return { unicode: BIJOY_CONSONANT_TO_UNICODE[ch], length: 1 };
  }
  return null;
}

export function bijoyToUnicode(input: string): string {
  if (!input) return '';
  let out = '';
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    // 1. Standalone two-char vowel আ ('Av')
    if (ch === 'A' && input[i + 1] === 'v') {
      out += 'আ';
      i += 2;
      continue;
    }

    // 2. Standalone single vowels A..J
    if (ch in BIJOY_SINGLE_VOWEL_TO_UNICODE) {
      out += BIJOY_SINGLE_VOWEL_TO_UNICODE[ch];
      i += 1;
      continue;
    }

    // 3. Digits & Dari
    if (ch in BIJOY_DIGITS) {
      out += BIJOY_DIGITS[ch];
      i += 1;
      continue;
    }
    if (ch === '|') {
      out += '।';
      i += 1;
      continue;
    }

    // 4. Modifiers (ৎ, ং, ঃ, ঁ)
    if (ch in BIJOY_MODIFIER_TO_UNICODE) {
      out += BIJOY_MODIFIER_TO_UNICODE[ch];
      i += 1;
      continue;
    }

    // 5. Cluster starting with optional Pre-Kar or directly with a Consonant/Conjunct
    let preKar = '';
    let scan = i;
    if (PRE_KARS.has(ch)) {
      preKar = ch;
      scan += 1;
    }

    const firstUnit = matchBijoyConsonantUnit(input, scan);
    if (firstUnit) {
      let clusterUnicode = firstUnit.unicode;
      scan += firstUnit.length;

      // Consume chained (& + unit) or phalas (¨, ª, «, ¦, ¥, ¬, œ, Ö)
      while (scan < len) {
        const nextCh = input[scan];
        if (nextCh in PHALA_BIJOY_TO_UNICODE) {
          clusterUnicode += PHALA_BIJOY_TO_UNICODE[nextCh];
          scan += 1;
          continue;
        }
        if (nextCh === 'Ö') {
          clusterUnicode += '্র';
          scan += 1;
          continue;
        }
        if (nextCh === '&') {
          const nextUnit = matchBijoyConsonantUnit(input, scan + 1);
          if (nextUnit) {
            clusterUnicode += HASANTA + nextUnit.unicode;
            scan += 1 + nextUnit.length;
            continue;
          } else {
            clusterUnicode += HASANTA;
            scan += 1;
            break;
          }
        }
        break;
      }

      // Optional Reph (©), Chandrabindu (u), and Post-Kar (any order supported)
      // so Unicode always places kar before chandrabindu (e.g. Kuv -> কাঁ).
      let hasReph = false;
      let hasChandrabindu = false;
      let postKar = '';

      while (scan < len) {
        const tailCh = input[scan];
        if (!hasReph && tailCh === '©') {
          hasReph = true;
          scan += 1;
          continue;
        }
        if (!hasChandrabindu && tailCh === 'u') {
          hasChandrabindu = true;
          scan += 1;
          continue;
        }
        if (!postKar && POST_KARS.has(tailCh)) {
          postKar = tailCh;
          scan += 1;
          continue;
        }
        break;
      }

      const karUnicode = mergeBijoyKar(preKar, postKar);
      out += (hasReph ? 'র্' : '') + clusterUnicode + karUnicode + (hasChandrabindu ? 'ঁ' : '');
      i = scan;
      continue;
    }

    // Fallback for standalone pre/post kars or unmapped chars
    if (PRE_KARS.has(ch)) {
      out += mergeBijoyKar(ch, '');
      i += 1;
      continue;
    }
    if (POST_KARS.has(ch)) {
      out += decodePostKar(ch);
      i += 1;
      continue;
    }
    if (ch in PHALA_BIJOY_TO_UNICODE) {
      out += PHALA_BIJOY_TO_UNICODE[ch];
      i += 1;
      continue;
    }
    if (ch === '&') {
      out += HASANTA;
      i += 1;
      continue;
    }
    if (ch === '©') {
      out += 'র্';
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

const BIJOY_FONT_PATTERNS = [
  'sutonny',
  'sulekha',
  'tonny',
  'boishakhi',
  'chitra',
  'dhansiri',
  'kanak',
  'moina',
  'purbachal',
  'rupsa',
  'shapla',
  'tista',
  'bijoy',
];

export function isBijoyFontName(fontName?: string): boolean {
  if (!fontName) return false;
  const lc = fontName.trim().toLowerCase();
  if (!lc) return false;
  // Unicode variants like SutonnyOMJ are OpenType Unicode Bangla, NOT ANSI Bijoy
  if (lc.includes('omj') || lc.includes('unicode') || lc.includes('solaiman') || lc.includes('kalpurush') || lc.includes('nikosh') || lc.includes('vrinda') || lc.includes('nirmala')) {
    return false;
  }
  if (BIJOY_FONT_PATTERNS.some((p) => lc.includes(p))) {
    return true;
  }
  // Common legacy Bijoy ANSI fonts end with "MJ" (e.g. "ArjunMJ", "SushreeMJ", "KongshaMJ")
  return /\bmj\b|mj$/i.test(lc);
}

export function hasUnicodeBangla(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export function looksLikeBijoyText(text: string): boolean {
  if (!text || hasUnicodeBangla(text)) return false;
  // Strong ANSI markers that rarely appear in normal English prose
  const specialMarkers = (text.match(/[†‡‰©ª«¨Öš›”¶Á¸¡ƒ“‘„…Š¦¥¬œÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ]/g) ?? []).length;
  if (specialMarkers >= 2) return true;
  if (specialMarkers >= 1 && /[A-Za-z`~^_|&]/.test(text)) return true;
  // Classic SutonnyMJ multi-char words
  if (/\b(evsjv|evsjv‡`k|Avwg|Avgvi|‡Zvgvi|wK|bv|n‡q|K‡i|Rb¨|ZvwiL|bvg|wVKvbv)\b/.test(text)) {
    return true;
  }
  return false;
}

export interface MixedScriptSegment {
  script: 'bangla' | 'other';
  text: string;
}

/**
 * Splits mixed Unicode Bangla + English text into script runs so English words,
 * emails, and URLs remain untouched while Bangla runs convert cleanly.
 */
export function splitMixedBanglaEnglishRuns(text: string): MixedScriptSegment[] {
  if (!text) return [];
  const segments: MixedScriptSegment[] = [];
  let currentScript: 'bangla' | 'other' | null = null;
  let buf = '';

  const isBanglaChar = (ch: string) => /[\u0980-\u09FF]/.test(ch);
  const isNeutral = (ch: string) => /[\s.,:;!?\-()[\]/'"0-9]/.test(ch);

  for (const ch of text) {
    let target: 'bangla' | 'other';
    if (isBanglaChar(ch)) {
      target = 'bangla';
    } else if (isNeutral(ch) && currentScript === 'bangla') {
      // Keep Bangla-adjacent punctuation/digits inside the Bangla run when appropriate
      target = 'bangla';
    } else {
      target = 'other';
    }

    if (currentScript === null) {
      currentScript = target;
      buf = ch;
    } else if (target === currentScript) {
      buf += ch;
    } else {
      segments.push({ script: currentScript, text: buf });
      currentScript = target;
      buf = ch;
    }
  }

  if (currentScript !== null && buf) {
    segments.push({ script: currentScript, text: buf });
  }
  return segments;
}

export function convertMixedUnicodeToBijoy(text: string, preserveEnglish = true): string {
  if (!text) return '';
  if (!preserveEnglish) {
    return unicodeToBijoy(text);
  }
  return splitMixedBanglaEnglishRuns(text)
    .map((seg) => (seg.script === 'bangla' ? unicodeToBijoy(seg.text) : seg.text))
    .join('');
}
