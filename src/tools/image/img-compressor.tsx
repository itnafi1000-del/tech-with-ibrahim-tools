import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Shrink, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { compressToTargetKb } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

type CompressMode = 'target-kb' | 'quality';
type OutputFormat = 'image/jpeg' | 'image/webp' | 'image/png';

export default function ImgCompressor() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');

  const [mode, setMode] = useState<CompressMode>('target-kb');
  const [format, setFormat] = useState<OutputFormat>('image/jpeg');
  const [targetKb, setTargetKb] = useState<number>(100);
  const [qualityPct, setQualityPct] = useState<number>(80);
  const [maxDimension, setMaxDimension] = useState<number>(0);

  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string>('');
  const [usedQuality, setUsedQuality] = useState<number>(0.8);
  const urlsRef = useRef<{ src: string; out: string }>({ src: '', out: '' });

  const handleReset = useCallback(() => {
    if (urlsRef.current.src) {
      URL.revokeObjectURL(urlsRef.current.src);
      urlsRef.current.src = '';
    }
    if (urlsRef.current.out) {
      URL.revokeObjectURL(urlsRef.current.out);
      urlsRef.current.out = '';
    }
    setSourceUrl('');
    setOutUrl('');
    setSourceFile(null);
    setSourceImg(null);
    setOutBlob(null);
  }, []);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      if (urls.src) URL.revokeObjectURL(urls.src);
      if (urls.out) URL.revokeObjectURL(urls.out);
    };
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const img = await loadImageFromFile(file);
    setSourceFile(file);
    setSourceImg(img);
    const url = URL.createObjectURL(file);
    if (urlsRef.current.src) {
      URL.revokeObjectURL(urlsRef.current.src);
    }
    urlsRef.current.src = url;
    setSourceUrl(url);
  };

  useEffect(() => {
    if (!sourceImg) return;
    let cancelled = false;

    (async () => {
      const canvas = imageToCanvas(
        sourceImg,
        maxDimension > 0 ? maxDimension : undefined,
      );

      let blob: Blob;
      let q = qualityPct / 100;

      if (mode === 'target-kb' && format !== 'image/png') {
        const res = await compressToTargetKb(canvas, targetKb, format);
        blob = res.blob;
        q = res.quality;
      } else {
        blob = await canvasToBlob(canvas, format, q);
      }

      if (cancelled) return;
      const url = URL.createObjectURL(blob);
      if (urlsRef.current.out) {
        URL.revokeObjectURL(urlsRef.current.out);
      }
      urlsRef.current.out = url;
      setOutBlob(blob);
      setUsedQuality(q);
      setOutUrl(url);
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceImg, mode, format, targetKb, qualityPct, maxDimension]);

  const savingsPct =
    sourceFile && outBlob
      ? Math.round(((sourceFile.size - outBlob.size) / sourceFile.size) * 100)
      : 0;

  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Upload Image
            </h2>
            {sourceFile ? (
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
            label="Upload JPG, PNG, or WebP"
            hint="Compress to an exact KB target or custom quality"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Shrink className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Compression Settings</span>
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('target-kb')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                mode === 'target-kb'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Exact Target KB
            </button>
            <button
              type="button"
              onClick={() => setMode('quality')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                mode === 'quality'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Quality Slider
            </button>
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Output Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as OutputFormat)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="image/jpeg">JPEG (.jpg) — Best for KB targets</option>
              <option value="image/webp">WebP (.webp) — Smallest web size</option>
              <option value="image/png">PNG (.png) — Lossless</option>
            </select>
          </label>

          {mode === 'target-kb' && format !== 'image/png' ? (
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Max File Size (KB)
              <input
                type="number"
                min={5}
                max={5000}
                value={targetKb}
                onChange={(e) => setTargetKb(Math.max(5, Number(e.target.value) || 50))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          ) : (
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Quality: {qualityPct}%
              <input
                type="range"
                min={10}
                max={100}
                value={qualityPct}
                onChange={(e) => setQualityPct(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
          )}

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Optional Max Width/Height (px, 0 = keep original)
            <input
              type="number"
              min={0}
              max={8000}
              step={100}
              value={maxDimension}
              onChange={(e) => setMaxDimension(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Before & After Comparison
              </h2>
              {sourceFile && outBlob ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatBytes(sourceFile.size)} → <strong>{formatBytes(outBlob.size)}</strong>{' '}
                  ({savingsPct >= 0 ? `${savingsPct}% smaller` : `${Math.abs(savingsPct)}% larger`},{' '}
                  Q={Math.round(usedQuality * 100)}%)
                </p>
              ) : null}
            </div>

            <button
              type="button"
              disabled={!outBlob}
              onClick={() => {
                if (!outBlob) return;
                const base = sourceFile?.name.replace(/\.[^.]+$/, '') || 'compressed';
                downloadBlob(outBlob, `${base}-compressed.${ext}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>Download .{ext}</span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <span className="mb-2 text-xs font-semibold text-slate-500">
                Original {sourceFile ? `(${formatBytes(sourceFile.size)})` : ''}
              </span>
              {sourceUrl ? (
                <img src={sourceUrl} alt="Original" className="max-h-72 w-auto rounded shadow-xs" />
              ) : (
                <span className="text-xs text-slate-400">No image loaded</span>
              )}
            </div>

            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <span className="mb-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Compressed {outBlob ? `(${formatBytes(outBlob.size)})` : ''}
              </span>
              {outUrl ? (
                <img src={outUrl} alt="Compressed" className="max-h-72 w-auto rounded shadow-xs" />
              ) : (
                <span className="text-xs text-slate-400">Preview renders here</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
