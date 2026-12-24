import { useCallback, useEffect, useState } from 'react';
import { Check, Code2, Copy, Download, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { imageToAscii } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import { downloadBlob, imageToCanvas, loadImageFromFile } from './image-utils';

const CHARSETS = [
  { id: 'standard', label: 'Standard (@%#*+=-:. )', value: '@%#*+=-:. ' },
  { id: 'dense', label: 'Dense (70 shades)', value: '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. ' },
  { id: 'blocks', label: 'Blocks (█▓▒░ )', value: '█▓▒░ ' },
  { id: 'minimal', label: 'Minimal (#*+-. )', value: '#*+-. ' },
];

export default function ImgToAscii() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [cols, setCols] = useState<number>(84);
  const [charset, setCharset] = useState<string>(CHARSETS[0].value);
  const [invert, setInvert] = useState<boolean>(false);
  const [ascii, setAscii] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setFileName('');
    setAscii('');
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    setSourceCanvas(imageToCanvas(img, 900));
    setFileName(files[0].name);
  };

  useEffect(() => {
    if (!sourceCanvas) return;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const activeSet = invert ? charset.split('').reverse().join('') : charset;
    setAscii(imageToAscii(imgData, cols, activeSet || '@%#*+=-:. '));
  }, [sourceCanvas, cols, charset, invert]);

  const handleCopy = async () => {
    if (!ascii) return;
    await navigator.clipboard.writeText(ascii);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Image Input
            </h2>
            {sourceCanvas ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>
          <UniversalUploader
            accept="image/*"
            multiple={false}
            label="Upload Photo for ASCII"
            hint="Converted locally in browser"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Code2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. ASCII Controls</span>
          </h2>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Width (Columns): {cols} chars
            <input
              type="range"
              min={24}
              max={160}
              value={cols}
              onChange={(e) => setCols(Number(e.target.value))}
              className="mt-1 w-full accent-indigo-600"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Character Ramp
            <select
              value={CHARSETS.some((c) => c.value === charset) ? charset : 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') setCharset(e.target.value);
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {CHARSETS.map((c) => (
                <option key={c.id} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Custom Charset
            <input
              type="text"
              value={charset}
              onChange={(e) => setCharset(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={invert}
              onChange={(e) => setInvert(e.target.checked)}
              className="rounded text-indigo-600"
            />
            <span>Invert Brightness (For Dark Terminal)</span>
          </label>
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              ASCII Output
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!ascii}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy ASCII'}</span>
              </button>
              <button
                type="button"
                disabled={!ascii}
                onClick={() =>
                  downloadBlob(
                    new Blob([ascii], { type: 'text/plain;charset=utf-8' }),
                    `${fileName.replace(/\.[^.]+$/, '') || 'ascii'}.txt`,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download .txt</span>
              </button>
            </div>
          </div>

          <pre className="min-h-[380px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-[9px] leading-[1.05] text-emerald-300 dark:border-slate-800">
            {ascii || 'Upload an image to generate ASCII art...'}
          </pre>
        </div>
      </div>
    </div>
  );
}
