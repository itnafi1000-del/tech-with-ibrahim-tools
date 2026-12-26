import { useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCcw, Sparkles } from 'lucide-react';
import { usePrivacyWipe } from '../../lib/storage';
import { ASCII_FONTS, renderAsciiBanner, type AsciiFontId } from './asciiFonts';

type CommentWrapper = 'none' | 'js' | 'hash' | 'css' | 'html';

const SAMPLES = ['IBRAHIM', 'TOOLS 2026', 'OFFLINE', 'HELLO!'];

function wrapWithComments(ascii: string, wrapper: CommentWrapper): string {
  if (!ascii || wrapper === 'none') return ascii;
  const lines = ascii.split('\n');
  if (wrapper === 'js') {
    return lines.map((l) => `// ${l}`).join('\n');
  }
  if (wrapper === 'hash') {
    return lines.map((l) => `# ${l}`).join('\n');
  }
  if (wrapper === 'css') {
    return `/*\n${ascii}\n*/`;
  }
  return `<!--\n${ascii}\n-->`;
}

export default function TextToAsciiTool() {
  const [text, setText] = useState<string>('IBRAHIM');
  const [fontId, setFontId] = useState<AsciiFontId>('block');
  const [spacing, setSpacing] = useState<number>(1);
  const [blockChar, setBlockChar] = useState<string>('#');
  const [wrapper, setWrapper] = useState<CommentWrapper>('none');
  const [copied, setCopied] = useState<boolean>(false);

  usePrivacyWipe(() => {
    setText('');
    setCopied(false);
  });

  const output = useMemo(() => {
    if (!text.trim()) return '';
    const raw = renderAsciiBanner(text, fontId, {
      letterSpacing: spacing,
      blockChar,
    });
    return wrapWithComments(raw, wrapper);
  }, [text, fontId, spacing, blockChar, wrapper]);

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ascii-${fontId}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="lg:col-span-5">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="ascii-text-input"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Banner Text
            </label>
            <button
              type="button"
              onClick={() => setText('')}
              disabled={!text}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 disabled:opacity-40 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
          <input
            id="ascii-text-input"
            type="text"
            value={text}
            maxLength={32}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type banner text (A-Z, 0-9)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-900"
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            {SAMPLES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setText(sample)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950/60"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4">
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            ASCII Font Style (4 Built-In)
          </span>
          <div className="grid grid-cols-2 gap-2">
            {ASCII_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFontId(f.id)}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  fontId === f.id
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <div className="text-xs font-bold">{f.name}</div>
                <div className="text-[11px] opacity-75">{f.description}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-3">
          <div>
            <label
              htmlFor="ascii-comment-wrapper"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Code Comment Wrapper
            </label>
            <select
              id="ascii-comment-wrapper"
              value={wrapper}
              onChange={(e) => setWrapper(e.target.value as CommentWrapper)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="none">None (Plain Text)</option>
              <option value="js">// JS / TS / C-Style</option>
              <option value="hash"># Python / Shell / YAML</option>
              <option value="css">/* CSS Block */</option>
              <option value="html">&lt;!-- HTML --&gt;</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="ascii-spacing"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Spacing ({spacing})
              </label>
              <input
                id="ascii-spacing"
                type="range"
                min={0}
                max={3}
                value={spacing}
                onChange={(e) => setSpacing(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            {fontId === 'block' ? (
              <div>
                <label
                  htmlFor="ascii-fill-char"
                  className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Block Char
                </label>
                <select
                  id="ascii-fill-char"
                  value={blockChar}
                  onChange={(e) => setBlockChar(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-mono font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="#"># Hash</option>
                  <option value="*">* Star</option>
                  <option value="@">@ At</option>
                  <option value="$">$ Dollar</option>
                  <option value="+">+ Plus</option>
                </select>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Output Preview */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3">
          <span className="text-xs font-semibold text-slate-300">
            ASCII Art Preview ({ASCII_FONTS.find((f) => f.id === fontId)?.name} Font)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!output}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy ASCII</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!output}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download .txt</span>
            </button>
          </div>
        </div>

        <pre className="min-h-[190px] overflow-x-auto p-5 font-mono text-xs leading-snug text-emerald-400 sm:text-sm">
          {output || 'Type some text above to generate your ASCII banner...'}
        </pre>
      </div>
    </div>
  );
}
