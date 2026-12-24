import { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, Trash2, ZoomIn } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { runLanczosInWorker } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  imageDataToCanvas,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

const SCALES = [1.5, 2, 3, 4] as const;

export default function ImgUpscaler() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');

  const [scale, setScale] = useState<number>(2);
  const [sharpen, setSharpen] = useState<number>(0.28);
  const [splitPct, setSplitPct] = useState<number>(50);

  const [outCanvas, setOutCanvas] = useState<HTMLCanvasElement | null>(null);
  const [outUrl, setOutUrl] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setSourceUrl('');
    setOutCanvas(null);
    setOutUrl('');
    setFileName('');
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    const canvas = imageToCanvas(img, 1400);
    setSourceCanvas(canvas);
    setSourceUrl(canvas.toDataURL('image/png'));
    setFileName(files[0].name);
  };

  useEffect(() => {
    if (!sourceCanvas) return;
    let cancelled = false;
    setBusy(true);

    (async () => {
      const ctx = sourceCanvas.getContext('2d');
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
      const upscaled = await runLanczosInWorker(imgData, scale, sharpen);
      if (cancelled) return;
      const c = imageDataToCanvas(upscaled);
      setOutCanvas(c);
      setOutUrl(c.toDataURL('image/png'));
      setBusy(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceCanvas, scale, sharpen]);

  const handleDownload = async (mime: 'image/png' | 'image/jpeg') => {
    if (!outCanvas) return;
    const blob = await canvasToBlob(outCanvas, mime, 0.94);
    const base = fileName.replace(/\.[^.]+$/, '') || 'upscaled';
    downloadBlob(blob, `${base}-${scale}x.${mime === 'image/png' ? 'png' : 'jpg'}`);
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
            label="Upload Low-Res Image"
            hint="Runs 3-tap Lanczos + Unsharp in a Web Worker"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <ZoomIn className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Scale & Sharpening</span>
          </h2>

          <div className="grid grid-cols-4 gap-2">
            {SCALES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScale(s)}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  scale === s
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Unsharp Mask Crispness: {Math.round(sharpen * 100)}%
            <input
              type="range"
              min={0}
              max={0.9}
              step={0.05}
              value={sharpen}
              onChange={(e) => setSharpen(Number(e.target.value))}
              className="mt-1 w-full accent-indigo-600"
            />
          </label>

          {sourceCanvas ? (
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Before / After Split: {splitPct}%
              <input
                type="range"
                min={0}
                max={100}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
          ) : null}

          {sourceCanvas && outCanvas ? (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <p>
                Input: {sourceCanvas.width} × {sourceCanvas.height} px
              </p>
              <p className="mt-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                Output: {outCanvas.width} × {outCanvas.height} px
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Before / After Comparison
              </h2>
              {busy ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Loader2 className="h-3 w-3 animate-spin" /> Upscaling...
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!outCanvas || busy}
                onClick={() => handleDownload('image/png')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" /> PNG
              </button>
              <button
                type="button"
                disabled={!outCanvas || busy}
                onClick={() => handleDownload('image/jpeg')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> JPG
              </button>
            </div>
          </div>

          <div className="flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
            {sourceUrl && outUrl ? (
              <div className="relative max-h-[520px] overflow-hidden rounded-lg border border-slate-300 bg-white shadow-md dark:border-slate-700">
                <img
                  src={outUrl}
                  alt="Upscaled"
                  className="block max-h-[520px] w-auto select-none"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img
                    src={sourceUrl}
                    alt="Original"
                    className="block h-full w-full object-contain select-none"
                  />
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-indigo-600"
                  style={{ left: `${splitPct}%` }}
                />
                <span className="pointer-events-none absolute left-2 top-2 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Original
                </span>
                <span className="pointer-events-none absolute right-2 top-2 rounded bg-indigo-600/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {scale}x Lanczos
                </span>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Upload an image to upscale 1.5x–4x offline.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
