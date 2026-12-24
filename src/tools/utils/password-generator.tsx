import { useCallback, useMemo, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?/';
const AMBIGUOUS = /[0O1lI]/g;

const WORD_LIST = [
  'alpha', 'anchor', 'atlas', 'aurora', 'bamboo', 'beacon', 'bengal', 'binary',
  'breeze', 'bridge', 'canyon', 'carbon', 'cipher', 'cloud', 'cobalt', 'comet',
  'coral', 'cosmos', 'crystal', 'delta', 'dhaka', 'echo', 'ember', 'emerald',
  'falcon', 'fiber', 'fjord', 'forest', 'fusion', 'galaxy', 'glacier', 'granite',
  'harbor', 'horizon', 'indigo', 'ivory', 'jade', 'jasmine', 'jupiter', 'karma',
  'kestrel', 'lagoon', 'lantern', 'laser', 'lemon', 'lotus', 'lunar', 'magnet',
  'mango', 'matrix', 'meadow', 'mercury', 'meteor', 'mirage', 'monsoon', 'nebula',
  'nimbus', 'oak', 'oasis', 'obsidian', 'ocean', 'onyx', 'orbit', 'orchid',
  'oxygen', 'padma', 'panda', 'pebble', 'phoenix', 'pixel', 'planet', 'prism',
  'pulse', 'python', 'quartz', 'quantum', 'quest', 'river', 'rocket', 'ruby',
  'saffron', 'sapphire', 'saturn', 'shadow', 'signal', 'silver', 'solar', 'spark',
  'spectrum', 'spirit', 'sprint', 'starlight', 'storm', 'summit', 'sundar', 'sunrise',
  'sylhet', 'tempo', 'terra', 'thunder', 'tiger', 'timber', 'titan', 'topaz',
  'torrent', 'trident', 'tulip', 'turbo', 'umbra', 'unity', 'vector', 'velvet',
  'vertex', 'vortex', 'wave', 'willow', 'winter', 'zenith', 'zephyr', 'zinc',
];

function getRandomInt(maxExclusive: number): number {
  const array = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
  while (true) {
    crypto.getRandomValues(array);
    if (array[0] < limit) {
      return array[0] % maxExclusive;
    }
  }
}

function formatCrackTime(entropyBits: number): string {
  // Assume 10^11 guesses/sec offline GPU cluster
  const seconds = Math.pow(2, Math.max(0, entropyBits - 1)) / 1e11;
  if (seconds < 1) return 'Instant (< 1 sec)';
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  if (seconds < 86400 * 365) return `${Math.round(seconds / 86400)} days`;
  const years = seconds / (86400 * 365.25);
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1e6) return `${Math.round(years / 1000)}K years`;
  if (years < 1e9) return `${Math.round(years / 1e6)}M years`;
  return 'Centuries (Trillions+ years)';
}

export default function PasswordGeneratorTool() {
  const [mode, setMode] = useState<'password' | 'passphrase'>('password');
  const [length, setLength] = useState(16);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useDigits, setUseDigits] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);

  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState('-');
  const [capitalizeWords, setCapitalizeWords] = useState(true);
  const [includeNumberWord, setIncludeNumberWord] = useState(true);

  const [seedNonce, setSeedNonce] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const buildPassword = useCallback((): { value: string; poolSize: number } => {
    let pool = '';
    const guaranteed: string[] = [];

    const clean = (s: string) => (excludeAmbiguous ? s.replace(AMBIGUOUS, '') : s);

    if (useUpper) {
      const c = clean(UPPER);
      pool += c;
      if (c.length) guaranteed.push(c[getRandomInt(c.length)]);
    }
    if (useLower) {
      const c = clean(LOWER);
      pool += c;
      if (c.length) guaranteed.push(c[getRandomInt(c.length)]);
    }
    if (useDigits) {
      const c = clean(DIGITS);
      pool += c;
      if (c.length) guaranteed.push(c[getRandomInt(c.length)]);
    }
    if (useSymbols) {
      pool += SYMBOLS;
      guaranteed.push(SYMBOLS[getRandomInt(SYMBOLS.length)]);
    }

    if (!pool) {
      pool = LOWER;
      guaranteed.push(LOWER[getRandomInt(LOWER.length)]);
    }

    const chars: string[] = [...guaranteed.slice(0, length)];
    while (chars.length < length) {
      chars.push(pool[getRandomInt(pool.length)]);
    }

    // Fisher-Yates shuffle using CSPRNG
    for (let i = chars.length - 1; i > 0; i--) {
      const j = getRandomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return { value: chars.join(''), poolSize: pool.length };
  }, [length, useUpper, useLower, useDigits, useSymbols, excludeAmbiguous]);

  const buildPassphrase = useCallback((): string => {
    const words: string[] = [];
    for (let i = 0; i < wordCount; i++) {
      let w = WORD_LIST[getRandomInt(WORD_LIST.length)];
      if (capitalizeWords) {
        w = w[0].toUpperCase() + w.slice(1);
      }
      words.push(w);
    }
    if (includeNumberWord && words.length > 0) {
      const target = getRandomInt(words.length);
      words[target] = `${words[target]}${getRandomInt(100)}`;
    }
    return words.join(separator);
  }, [wordCount, separator, capitalizeWords, includeNumberWord]);

  const generatedList = useMemo(() => {
    void seedNonce;
    if (mode === 'password') {
      const first = buildPassword();
      const rest = Array.from({ length: 4 }, () => buildPassword().value);
      const entropy = Math.round(length * Math.log2(Math.max(2, first.poolSize)));
      return { items: [first.value, ...rest], entropy };
    } else {
      const items = Array.from({ length: 5 }, () => buildPassphrase());
      const entropy = Math.round(wordCount * Math.log2(WORD_LIST.length) + (includeNumberWord ? 6.6 : 0));
      return { items, entropy };
    }
  }, [mode, seedNonce, buildPassword, buildPassphrase, length, wordCount, includeNumberWord]);

  const strength = useMemo(() => {
    const bits = generatedList.entropy;
    if (bits < 45) return { label: 'Weak', color: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400', pct: 25 };
    if (bits < 65) return { label: 'Fair', color: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', pct: 50 };
    if (bits < 85) return { label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', pct: 80 };
    return { label: 'Very Strong', color: 'bg-indigo-600', text: 'text-indigo-600 dark:text-indigo-400', pct: 100 };
  }, [generatedList.entropy]);

  const copyItem = async (idx: number, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setMode('password')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'password'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Random Password
          </button>
          <button
            type="button"
            onClick={() => setMode('passphrase')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'passphrase'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Memorable Passphrase
          </button>
        </div>

        {mode === 'password' ? (
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="pw-length">Password Length</label>
                <span className="font-mono text-indigo-600 dark:text-indigo-400">{length} chars</span>
              </div>
              <input
                id="pw-length"
                type="range"
                min={8}
                max={64}
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
                className="mt-2 w-full accent-indigo-600"
              />
            </div>

            <div className="space-y-2">
              {[
                { label: 'Uppercase (A-Z)', checked: useUpper, set: setUseUpper },
                { label: 'Lowercase (a-z)', checked: useLower, set: setUseLower },
                { label: 'Numbers (0-9)', checked: useDigits, set: setUseDigits },
                { label: 'Symbols (!@#$...)', checked: useSymbols, set: setUseSymbols },
                { label: 'Exclude Ambiguous (0, O, 1, l, I)', checked: excludeAmbiguous, set: setExcludeAmbiguous },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300"
                >
                  <span>{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                </label>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="pw-words">Word Count</label>
                <span className="font-mono text-indigo-600 dark:text-indigo-400">{wordCount} words</span>
              </div>
              <input
                id="pw-words"
                type="range"
                min={3}
                max={10}
                value={wordCount}
                onChange={(e) => setWordCount(Number(e.target.value))}
                className="mt-2 w-full accent-indigo-600"
              />
            </div>

            <div>
              <label htmlFor="pw-sep" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Separator
              </label>
              <select
                id="pw-sep"
                value={separator}
                onChange={(e) => setSeparator(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="-">Hyphen (-)</option>
                <option value="_">Underscore (_)</option>
                <option value=".">Dot (.)</option>
                <option value=" ">Space ( )</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300">
              <span>Capitalize Words</span>
              <input
                type="checkbox"
                checked={capitalizeWords}
                onChange={(e) => setCapitalizeWords(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300">
              <span>Include Random Number</span>
              <input
                type="checkbox"
                checked={includeNumberWord}
                onChange={(e) => setIncludeNumberWord(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => setSeedNonce((n) => n + 1)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Generate New Batch</span>
        </button>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-slate-500">Web Crypto CSPRNG Entropy</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {generatedList.entropy} bits —{' '}
                  <span className={strength.text}>{strength.label}</span>
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Est. Brute-Force Time</p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {formatCrackTime(generatedList.entropy)}
              </p>
            </div>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${strength.color}`}
              style={{ width: `${strength.pct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Generated Candidates</span>
          </h2>
          <div className="space-y-2.5">
            {generatedList.items.map((pwd, idx) => (
              <div
                key={`${idx}-${pwd.slice(0, 6)}`}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                  idx === 0
                    ? 'border-indigo-300 bg-indigo-50/50 dark:border-indigo-800 dark:bg-indigo-950/30'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                }`}
              >
                <code className="break-all font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {pwd}
                </code>
                <button
                  type="button"
                  onClick={() => void copyItem(idx, pwd)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copiedIdx === idx ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedIdx === idx ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
