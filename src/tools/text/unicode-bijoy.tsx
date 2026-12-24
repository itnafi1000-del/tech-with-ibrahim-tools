import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Download, Info, RotateCcw, Sparkles } from 'lucide-react';
import { bijoyToUnicode, unicodeToBijoy } from '../../engines/bangla';
import { usePrivacyWipe } from '../../lib/storage';

type Direction = 'unicode-to-bijoy' | 'bijoy-to-unicode';

const UNICODE_SAMPLE =
  'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি। শিক্ষা, বিজ্ঞান ও প্রযুক্তি ২০২৬।';
const BIJOY_SAMPLE = unicodeToBijoy(UNICODE_SAMPLE);

export default function UnicodeBijoyTool() {
  const [direction, setDirection] = useState<Direction>('unicode-to-bijoy');
  const [input, setInput] = useState<string>(UNICODE_SAMPLE);
  const [copied, setCopied] = useState(false);

  usePrivacyWipe(() => {
    setInput('');
    setCopied(false);
  });

  const output = useMemo(() => {
    if (!input) return '';
    return direction === 'unicode-to-bijoy'
      ? unicodeToBijoy(input)
      : bijoyToUnicode(input);
  }, [input, direction]);

  const handleSwapDirection = () => {
    const nextDir: Direction =
      direction === 'unicode-to-bijoy' ? 'bijoy-to-unicode' : 'unicode-to-bijoy';
    if (output) {
      setInput(output);
    }
    setDirection(nextDir);
  };

  const handleLoadSample = () => {
    setInput(direction === 'unicode-to-bijoy' ? UNICODE_SAMPLE : BIJOY_SAMPLE);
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
    if (!output) return;
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${direction}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isUnicodeInput = direction === 'unicode-to-bijoy';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDirection('unicode-to-bijoy')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              isUnicodeInput
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            Unicode → Bijoy (SutonnyMJ)
          </button>
          <button
            type="button"
            onClick={() => setDirection('bijoy-to-unicode')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              !isUnicodeInput
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            Bijoy (SutonnyMJ) → Unicode
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            <span>Load Sample</span>
          </button>
          <button
            type="button"
            onClick={handleSwapDirection}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Swap & Flip</span>
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
        <p>
          Bijoy ANSI output uses SutonnyMJ character mapping (with pre-base kar reordering and conjunct ligatures). When pasting Bijoy output into Microsoft Word, Illustrator, or Photoshop, select the <strong>SutonnyMJ</strong> font to view Bangla glyphs properly.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="bijoy-input"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              {isUnicodeInput ? 'Unicode Bangla Input' : 'Bijoy ANSI (SutonnyMJ) Input'}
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
            id="bijoy-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isUnicodeInput
                ? 'Paste Unicode Bangla text here...'
                : 'Paste Bijoy ANSI encoded text here...'
            }
            rows={10}
            className={`w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-950 ${
              isUnicodeInput ? 'font-bangla text-base leading-relaxed' : 'font-mono text-sm'
            }`}
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isUnicodeInput ? 'Encoding: UTF-8 Unicode' : 'Encoding: Bijoy ANSI'}</span>
            <span>{input.length} characters</span>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="bijoy-output"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              {isUnicodeInput ? 'Bijoy ANSI (SutonnyMJ) Output' : 'Unicode Bangla Output'}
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
                    <span>Copy Output</span>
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
            id="bijoy-output"
            readOnly
            value={output}
            placeholder="Converted text will appear here..."
            rows={10}
            className={`w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 ${
              isUnicodeInput ? 'font-mono text-sm' : 'font-bangla text-base leading-relaxed'
            }`}
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isUnicodeInput ? 'Encoding: Bijoy ANSI' : 'Encoding: UTF-8 Unicode'}</span>
            <span>{output.length} characters</span>
          </div>
        </div>
      </div>
    </div>
  );
}
