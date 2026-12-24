import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Download, Smile, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { imageToEmojiMosaic } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import { canvasToBlob, downloadBlob, imageToCanvas, loadImageFromFile } from './image-utils';

export default function ImgToEmoji() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [cols, setCols] = useState<number>(28);
  const [mosaic, setMosaic] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setFileName('');
    setMosaic('');
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    setSourceCanvas(imageToCanvas(img, 800));
    setFileName(files[0].name);
  };

  useEffect(() => {
    if (!sourceCanvas) return;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    setMosaic(imageToEmojiMosaic(imgData, cols));
  }, [sourceCanvas, cols]);

  const handleCopy = async () => {
    if (!mosaic) return;
    await navigator.clipboard.writeText(mosaic);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadPng = async () => {
    if (!mosaic) return;
    const lines = mosaic.split('\n');
    const rowCount = lines.length;
    const cellPx = 28;
    const colCount = Array.from(lines[0] ?? '').length;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(100, colCount * cellPx + 24);
    canvas.height = Math.max(100, rowCount * cellPx + 24);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${Math.round(cellPx * 0.82)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textBaseline = 'top';

    lines.forEach((line, r) => {
      const chars = Array.from(line);
      chars.forEach((emoji, c) => {
        ctx.fillText(emoji, 12 + c * cellPx, 12 + r * cellPx);
      });
    });

    const blob = await canvasToBlob(canvas, 'image/png');
    const base = fileName.replace(/\.[^.]+$/, '') || 'emoji-mosaic';
    downloadBlob(blob, `${base}-emoji.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Upload Image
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
            label="Upload Photo for Emoji Art"
            hint="Builds a perceptual-color emoji grid offline"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Smile className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Grid Resolution</span>
          </h2>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Grid Width: {cols} emojis per row
            <input
              type="range"
              min={12}
              max={56}
              value={cols}
              onChange={(e) => setCols(Number(e.target.value))}
              className="mt-1 w-full accent-indigo-600"
            />
          </label>
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Emoji Mosaic Preview
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!mosaic}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Emojis'}</span>
              </button>
              <button
                type="button"
                disabled={!mosaic}
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG Poster</span>
              </button>
            </div>
          </div>

          <div className="min-h-[380px] overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-center dark:border-slate-800 dark:bg-slate-950">
            {mosaic ? (
              <pre className="inline-block text-left text-xs leading-tight tracking-tight">
                {mosaic}
              </pre>
            ) : (
              <p className="py-24 text-sm text-slate-500 dark:text-slate-400">
                Upload a photo to turn it into emoji mosaic art.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
