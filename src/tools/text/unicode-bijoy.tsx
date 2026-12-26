import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Download, FileType2, Info, RotateCcw, Sparkles } from 'lucide-react';
import {
  avroToBangla,
  bijoyToUnicode,
  convertDocxEncoding,
  convertMixedUnicodeToBijoy,
  unicodeToBijoy,
} from '../../engines/bangla';
import { triggerDownload } from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

type Direction = 'unicode-to-bijoy' | 'bijoy-to-unicode' | 'avro-to-bijoy';

const UNICODE_SAMPLE =
  'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি। শিক্ষা, বিজ্ঞান ও প্রযুক্তি 2026.';
const BIJOY_SAMPLE = unicodeToBijoy('আমার সোনার বাংলা, আমি তোমায় ভালোবাসি। শিক্ষা, বিজ্ঞান ও প্রযুক্তি ২০২৬।');
const AVRO_SAMPLE = 'amar sonar bangla, ami tomay bhalobashi. shikkha, biggan o projukti 2026.';

export default function UnicodeBijoyTool() {
  const [direction, setDirection] = useState<Direction>('unicode-to-bijoy');
  const [input, setInput] = useState<string>(UNICODE_SAMPLE);
  const [preserveEnglish, setPreserveEnglish] = useState(true);
  const [copied, setCopied] = useState(false);
  const [docxBusy, setDocxBusy] = useState(false);
  const [docxMsg, setDocxMsg] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setInput('');
    setCopied(false);
    setDocxMsg(null);
  });

  const output = useMemo(() => {
    if (!input) return '';
    if (direction === 'unicode-to-bijoy') {
      return convertMixedUnicodeToBijoy(input, preserveEnglish);
    }
    if (direction === 'avro-to-bijoy') {
      const unicodeText = avroToBangla(input);
      return convertMixedUnicodeToBijoy(unicodeText, preserveEnglish);
    }
    return bijoyToUnicode(input);
  }, [input, direction, preserveEnglish]);

  const handleSwapDirection = () => {
    if (direction === 'avro-to-bijoy') {
      setDirection('bijoy-to-unicode');
      if (output) setInput(output);
      return;
    }
    const nextDir: Direction =
      direction === 'unicode-to-bijoy' ? 'bijoy-to-unicode' : 'unicode-to-bijoy';
    if (output) setInput(output);
    setDirection(nextDir);
  };

  const handleLoadSample = () => {
    if (direction === 'unicode-to-bijoy') setInput(UNICODE_SAMPLE);
    else if (direction === 'avro-to-bijoy') setInput(AVRO_SAMPLE);
    else setInput(BIJOY_SAMPLE);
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

  const handleDocxConvert = async (file: File | undefined, mode: 'bijoy-to-unicode' | 'unicode-to-bijoy') => {
    if (!file) return;
    setDocxBusy(true);
    setDocxMsg(null);
    try {
      const buf = await file.arrayBuffer();
      const converted = await convertDocxEncoding(buf, mode);
      const stem = file.name.replace(/\.docx$/i, '');
      const outName =
        mode === 'bijoy-to-unicode' ? `${stem}_unicode.docx` : `${stem}_bijoy_sutonny.docx`;
      triggerDownload(
        converted,
        outName,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      );
      setDocxMsg(
        mode === 'bijoy-to-unicode'
          ? `Converted "${file.name}" -> "${outName}" (English text & layout preserved).`
          : `Converted "${file.name}" -> "${outName}" (SutonnyMJ font applied; English preserved).`,
      );
    } catch (err) {
      setDocxMsg(err instanceof Error ? err.message : 'Failed to convert .docx file.');
    } finally {
      setDocxBusy(false);
    }
  };

  const isUnicodeOutput = direction === 'bijoy-to-unicode';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDirection('unicode-to-bijoy')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              direction === 'unicode-to-bijoy'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            Unicode -&gt; Bijoy (SutonnyMJ)
          </button>
          <button
            type="button"
            onClick={() => setDirection('bijoy-to-unicode')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              direction === 'bijoy-to-unicode'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            Bijoy (SutonnyMJ) -&gt; Unicode
          </button>
          <button
            type="button"
            onClick={() => setDirection('avro-to-bijoy')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              direction === 'avro-to-bijoy'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            Avro Phonetic (Banglish) -&gt; Bijoy
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {direction !== 'bijoy-to-unicode' ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={preserveEnglish}
                onChange={(e) => setPreserveEnglish(e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-600"
              />
              <span>Keep English Untouched</span>
            </label>
          ) : null}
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
            <span>Swap &amp; Flip</span>
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
        <p>
          Supports lossless <strong>Avro/Unicode</strong>, <strong>Bijoy (SutonnyMJ)</strong>, and{' '}
          <strong>English</strong> conversion without breaking conjuncts or pre-kars.
          Use the Word `.docx` converter below to convert entire Microsoft Word files in place while keeping tables and English runs intact.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="bijoy-input"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              {direction === 'unicode-to-bijoy'
                ? 'Unicode Bangla Input'
                : direction === 'avro-to-bijoy'
                  ? 'Avro Phonetic (Banglish) Input'
                  : 'Bijoy ANSI (SutonnyMJ) Input'}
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
              direction === 'unicode-to-bijoy'
                ? 'Paste Unicode Bangla text here...'
                : direction === 'avro-to-bijoy'
                  ? 'Type Banglish e.g. amar sonar bangla...'
                  : 'Paste Bijoy ANSI encoded text here...'
            }
            rows={10}
            className={`w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-950 ${
              direction === 'unicode-to-bijoy' ? 'font-bangla text-base leading-relaxed' : 'font-mono text-sm'
            }`}
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{input.length} characters</span>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="bijoy-output"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              {isUnicodeOutput ? 'Unicode Bangla Output' : 'Bijoy ANSI (SutonnyMJ) Output'}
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
              isUnicodeOutput ? 'font-bangla text-base leading-relaxed' : 'font-mono text-sm'
            }`}
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isUnicodeOutput ? 'Encoding: UTF-8 Unicode' : 'Encoding: Bijoy ANSI (SutonnyMJ)'}</span>
            <span>{output.length} characters</span>
          </div>
        </div>
      </div>

      {/* Direct Word .docx Bijoy <-> Unicode Converter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileType2 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Direct Word (.docx) File Converter — Layout &amp; English Preserved
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Converts only matching font runs inside Microsoft Word `.docx` files while keeping tables, images, and English text untouched.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
              <span>{docxBusy ? 'Converting...' : 'Bijoy .docx -> Unicode'}</span>
              <input
                type="file"
                accept=".docx"
                className="hidden"
                disabled={docxBusy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void handleDocxConvert(f, 'bijoy-to-unicode');
                }}
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200">
              <span>{docxBusy ? 'Converting...' : 'Unicode .docx -> Bijoy'}</span>
              <input
                type="file"
                accept=".docx"
                className="hidden"
                disabled={docxBusy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void handleDocxConvert(f, 'unicode-to-bijoy');
                }}
              />
            </label>
          </div>
        </div>
        {docxMsg ? (
          <p className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
            {docxMsg}
          </p>
        ) : null}
      </div>
    </div>
  );
}
