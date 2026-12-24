import { useMemo, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';

type UnitMode = 'paragraphs' | 'sentences' | 'words' | 'html-list';

const CLASSIC_OPENING =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

const WORD_BANK = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit',
  'integer', 'nec', 'odio', 'praesent', 'libero', 'sed', 'cursus', 'ante',
  'dapibus', 'diam', 'nisi', 'nulla', 'quis', 'sem', 'at', 'nibh', 'elementum',
  'imperdiet', 'duis', 'sagittis', 'mauris', 'fusce', 'tellus', 'augue', 'semper',
  'porta', 'vestibulum', 'lacinia', 'arcu', 'eget', 'class', 'aptent', 'taciti',
  'sociosqu', 'ad', 'litora', 'torquent', 'per', 'conubia', 'nostra', 'inceptos',
  'himenaeos', 'curabitur', 'sodales', 'ligula', 'in', 'libero', 'suscipit',
  'commodo', 'vitae', 'justo', 'nullam', 'dictum', 'felis', 'eu', 'pede',
  'mollis', 'pretium', 'integer', 'tincidunt', 'cras', 'vivamus', 'elementum',
  'placerat', 'ultricies', 'risus', 'pulvinar', 'phasellus', 'viverra', 'nulla',
  'ut', 'metus', 'varius', 'laoreet', 'quisque', 'rutrum', 'aenean', 'etiam',
  'ultrices', 'posuere', 'cubilia', 'curae', 'donec', 'velit', 'neque', 'auctor',
  'aliquam', 'erat', 'volutpat', 'nam', 'dui', 'mi', 'tincidunt', 'quis',
];

function seededRandom(seed: number): () => number {
  let state = (seed ^ 0x6d2b79f5) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSentence(rand: () => number, minWords = 8, maxWords = 16): string {
  const count = minWords + Math.floor(rand() * (maxWords - minWords + 1));
  const words: string[] = [];
  for (let i = 0; i < count; i++) {
    const word = WORD_BANK[Math.floor(rand() * WORD_BANK.length)];
    words.push(i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word);
  }
  if (count > 9 && rand() > 0.45) {
    const commaIdx = 3 + Math.floor(rand() * (count - 6));
    words[commaIdx] = `${words[commaIdx]},`;
  }
  return `${words.join(' ')}.`;
}

export default function LoremIpsumTool() {
  const [mode, setMode] = useState<UnitMode>('paragraphs');
  const [count, setCount] = useState<number>(3);
  const [startClassic, setStartClassic] = useState<boolean>(true);
  const [seed, setSeed] = useState<number>(1);
  const [copied, setCopied] = useState<boolean>(false);

  const clampedCount = useMemo(() => {
    if (mode === 'words') return Math.max(5, Math.min(1000, count));
    if (mode === 'sentences') return Math.max(1, Math.min(100, count));
    return Math.max(1, Math.min(30, count));
  }, [mode, count]);

  const output = useMemo(() => {
    const rand = seededRandom(seed * 997 + clampedCount * 31);

    if (mode === 'words') {
      const words: string[] = [];
      if (startClassic) {
        const classicWords = CLASSIC_OPENING.replace(/[.,]/g, '').split(/\s+/);
        for (let i = 0; i < Math.min(clampedCount, classicWords.length); i++) {
          words.push(classicWords[i]);
        }
      }
      while (words.length < clampedCount) {
        const w = WORD_BANK[Math.floor(rand() * WORD_BANK.length)];
        words.push(words.length === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w);
      }
      return words.join(' ');
    }

    if (mode === 'sentences') {
      const sentences: string[] = [];
      for (let i = 0; i < clampedCount; i++) {
        if (i === 0 && startClassic) {
          sentences.push(CLASSIC_OPENING);
        } else {
          sentences.push(generateSentence(rand));
        }
      }
      return sentences.join(' ');
    }

    if (mode === 'html-list') {
      const items: string[] = [];
      for (let i = 0; i < clampedCount; i++) {
        const text =
          i === 0 && startClassic ? CLASSIC_OPENING : generateSentence(rand, 6, 12);
        items.push(`  <li>${text}</li>`);
      }
      return `<ul>\n${items.join('\n')}\n</ul>`;
    }

    // paragraphs
    const paragraphs: string[] = [];
    for (let p = 0; p < clampedCount; p++) {
      const sentenceCount = 3 + Math.floor(rand() * 3);
      const sentences: string[] = [];
      for (let s = 0; s < sentenceCount; s++) {
        if (p === 0 && s === 0 && startClassic) {
          sentences.push(CLASSIC_OPENING);
        } else {
          sentences.push(generateSentence(rand));
        }
      }
      paragraphs.push(sentences.join(' '));
    }
    return paragraphs.join('\n\n');
  }, [mode, clampedCount, startClassic, seed]);

  const stats = useMemo(() => {
    const words = output.trim() ? output.trim().split(/\s+/).length : 0;
    return { words, chars: output.length };
  }, [output]);

  const handleModeChange = (nextMode: UnitMode) => {
    setMode(nextMode);
    if (nextMode === 'words' && count < 20) setCount(60);
    if (nextMode === 'sentences' && count < 3) setCount(5);
    if (nextMode === 'paragraphs' && count > 15) setCount(3);
    if (nextMode === 'html-list' && count > 20) setCount(5);
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownload = () => {
    const ext = mode === 'html-list' ? 'html' : 'txt';
    const mime = mode === 'html-list' ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8';
    const blob = new Blob([output], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lorem-ipsum-${mode}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Output Format
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['paragraphs', 'Paragraphs'],
                ['sentences', 'Sentences'],
                ['words', 'Words'],
                ['html-list', 'HTML List'],
              ] as Array<[UnitMode, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => handleModeChange(value)}
                className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                  mode === value
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="lorem-count"
            className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Count ({clampedCount})
          </label>
          <input
            id="lorem-count"
            type="range"
            min={mode === 'words' ? 5 : 1}
            max={mode === 'words' ? 500 : mode === 'sentences' ? 50 : 20}
            value={clampedCount}
            onChange={(e) => setCount(Number(e.target.value))}
            className="mt-2 w-full accent-indigo-600"
          />
          <input
            type="number"
            min={mode === 'words' ? 5 : 1}
            max={mode === 'words' ? 1000 : mode === 'sentences' ? 100 : 30}
            value={count}
            onChange={(e) => setCount(Number(e.target.value) || 1)}
            aria-label="Exact count"
            className="mt-2 w-24 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-col justify-center">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={startClassic}
              onChange={(e) => setStartClassic(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Start with &ldquo;Lorem ipsum dolor sit amet...&rdquo;</span>
          </label>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {stats.words} words · {stats.chars} characters
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Regenerate</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Text</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{mode === 'html-list' ? '.html' : '.txt'}</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <textarea
          readOnly
          value={output}
          rows={13}
          aria-label="Generated placeholder text"
          className={`w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 ${
            mode === 'html-list' ? 'font-mono text-xs' : ''
          }`}
        />
      </div>
    </div>
  );
}
