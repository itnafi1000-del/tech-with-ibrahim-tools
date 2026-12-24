import { useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCcw, Sparkles } from 'lucide-react';
import { banglaToBanglish } from '../../engines/bangla';
import { usePrivacyWipe } from '../../lib/storage';

const SAMPLE_BANGLA = [
  {
    label: 'National Anthem',
    text: 'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।',
  },
  {
    label: 'Greeting',
    text: 'আসসালামু আলাইকুম, কেমন আছেন সবাই?',
  },
  {
    label: 'Technology',
    text: 'টেক উইথ ইব্রাহিম টুলস সম্পূর্ণ অফলাইন ও ফ্রি।',
  },
  {
    label: 'Address Sample',
    text: 'বাড়ি নং ১২, ধানমন্ডি, ঢাকা ১২০৫, বাংলাদেশ।',
  },
];

export default function BanglaToBanglishTool() {
  const [input, setInput] = useState<string>(
    'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।',
  );
  const [copied, setCopied] = useState(false);

  usePrivacyWipe(() => {
    setInput('');
    setCopied(false);
  });

  const output = useMemo(() => banglaToBanglish(input), [input]);

  const wordCount = useMemo(() => {
    const trimmed = output.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [output]);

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
    if (!output) return;
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `banglish-transliterated-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
          Quick Samples:
        </span>
        {SAMPLE_BANGLA.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => setInput(sample.text)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-600 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300"
          >
            {sample.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="bangla-source"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Unicode Bangla Input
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
            id="bangla-source"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste or type Unicode Bangla text here..."
            rows={10}
            className="font-bangla w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-base leading-relaxed text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Reverse phonetic transliteration</span>
            <span>{input.length} characters</span>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="banglish-output"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Romanized Banglish Output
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
                    <span>Copy Banglish</span>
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
            id="banglish-output"
            readOnly
            value={output}
            placeholder="Romanized Banglish text will appear here..."
            rows={10}
            className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 font-mono text-sm leading-relaxed text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{wordCount} words</span>
            <span>{output.length} characters</span>
          </div>
        </div>
      </div>
    </div>
  );
}
