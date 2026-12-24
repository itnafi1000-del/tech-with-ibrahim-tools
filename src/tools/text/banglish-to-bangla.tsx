import { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Download, RotateCcw, Sparkles } from 'lucide-react';
import { avroToBangla } from '../../engines/bangla';
import { usePrivacyWipe } from '../../lib/storage';

interface SamplePreset {
  label: string;
  banglish: string;
}

const SAMPLE_PRESETS: SamplePreset[] = [
  {
    label: 'Greeting',
    banglish: 'Assalamu Alaikum! Ami Banglish theke Bangla likhchi.',
  },
  {
    label: 'Patriotic',
    banglish: 'Amar sonar Bangla, ami tomay bhalobashi.',
  },
  {
    label: 'Shop Notice',
    banglish: 'Ekhane shokol dhoroner photokopi, print o online abedon kora hoy.',
  },
  {
    label: 'Conjuncts Test',
    banglish: 'Shikkha, biggyan, bangladesh, rriShi, o prothibii.',
  },
  {
    label: 'Numbers & Date',
    banglish: 'Ajke 24 tarikh, 2026 sal, Dhaka 1207.',
  },
];

const PHONETIC_GUIDE = [
  { roman: 'a / A', bangla: 'আ / া' },
  { roman: 'i / I', bangla: 'ই / ঈ' },
  { roman: 'u / U', bangla: 'উ / ঊ' },
  { roman: 'o / O', bangla: 'অ / ও' },
  { roman: 'OI / OU', bangla: 'ঐ / ঔ' },
  { roman: 'rri', bangla: 'ঋ / ৃ' },
  { roman: 'k / kh / g / gh', bangla: 'ক / খ / গ / ঘ' },
  { roman: 'c / ch / j / jh', bangla: 'চ / ছ / জ / ঝ' },
  { roman: 'T / Th / D / Dh / N', bangla: 'ট / ঠ / ড / ঢ / ণ' },
  { roman: 't / th / d / dh / n', bangla: 'ত / থ / দ / ধ / ন' },
  { roman: 'p / ph / b / bh / m', bangla: 'প / ফ / ব / ভ / ম' },
  { roman: 'sh / Sh / s / h', bangla: 'শ / ষ / স / হ' },
  { roman: 'ng / kkh / jNG / t`', bangla: 'ং / ক্ষ / জ্ঞ / ৎ' },
  { roman: '0 - 9', bangla: '০ - ৯' },
];

export default function BanglishToBanglaTool() {
  const [input, setInput] = useState<string>(
    'Amar sonar Bangla, ami tomay bhalobashi.',
  );
  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  usePrivacyWipe(() => {
    setInput('');
    setCopied(false);
  });

  const output = useMemo(() => avroToBangla(input), [input]);

  const stats = useMemo(() => {
    const trimmed = output.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return {
      chars: output.length,
      words,
    };
  }, [output]);

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bangla-avro-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            Quick Samples:
          </span>
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setInput(preset.banglish)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-600 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowGuide((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showGuide ? 'Hide Phonetic Guide' : 'Phonetic Guide'}</span>
        </button>
      </div>

      {showGuide ? (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
          <h2 className="text-xs font-bold tracking-wide text-indigo-900 uppercase dark:text-indigo-200">
            Avro Phonetic Key Mapping Reference
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {PHONETIC_GUIDE.map((item) => (
              <div
                key={item.roman}
                className="flex items-center justify-between rounded-xl border border-indigo-100 bg-white px-3 py-2 text-xs dark:border-indigo-900/50 dark:bg-slate-900"
              >
                <code className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {item.roman}
                </code>
                <span className="font-bangla text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {item.bangla}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="banglish-input"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Romanized Banglish Input
            </label>
            <button
              type="button"
              onClick={() => setInput('')}
              disabled={!input}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
          <textarea
            id="banglish-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type Banglish here (e.g. Ami Bangla likhte bhalobashi)..."
            rows={10}
            className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 font-mono text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Live phonetic conversion</span>
            <span>{input.length} characters</span>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="bangla-output"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Unicode Bangla Output
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!output}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Bangla</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!output}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>.txt</span>
              </button>
            </div>
          </div>
          <textarea
            id="bangla-output"
            readOnly
            value={output}
            placeholder="Unicode Bangla output will appear here..."
            rows={10}
            className="font-bangla w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-base leading-relaxed text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{stats.words} words</span>
            <span>{stats.chars} characters</span>
          </div>
        </div>
      </div>
    </div>
  );
}
