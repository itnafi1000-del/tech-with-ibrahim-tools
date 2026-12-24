import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eraser, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { chromaEdgeRemoveBg } from '../../engines/image';
import { runAiBgRemoval } from '../../engines/ocr';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  imageDataToCanvas,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

type EngineMode = 'chroma' | 'ai';
type BackdropMode = 'transparent' | 'solid' | 'gradient' | 'blur' | 'custom';

export default function ImgBgRemover() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [cutoutCanvas, setCutoutCanvas] = useState<HTMLCanvasElement | null>(null);
  const [finalUrl, setFinalUrl] = useState<string>('');
  const [finalCanvas, setFinalCanvas] = useState<HTMLCanvasElement | null>(null);

  const [engine, setEngine] = useState<EngineMode>('chroma');
  const [tolerance, setTolerance] = useState<number>(36);
  const [feather, setFeather] = useState<number>(16);

  const [backdrop, setBackdrop] = useState<BackdropMode>('transparent');
  const [solidColor, setSolidColor] = useState<string>('#ffffff');
  const [gradStart, setGradStart] = useState<string>('#4f46e5');
  const [gradEnd, setGradEnd] = useState<string>('#06b6d4');
  const [customBgImg, setCustomBgImg] = useState<HTMLImageElement | null>(null);

  const [busy, setBusy] = useState<boolean>(false);
  const [aiProgress, setAiProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleReset = useCallback(() => {
    setSourceFile(null);
    setSourceCanvas(null);
    setCutoutCanvas(null);
    setFinalCanvas(null);
    setFinalUrl('');
    setCustomBgImg(null);
    setErrorMsg(null);
    setAiProgress(0);
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    setErrorMsg(null);
    const img = await loadImageFromFile(files[0]);
    const canvas = imageToCanvas(img, 1800);
    setSourceFile(files[0]);
    setSourceCanvas(canvas);
  };

  // Run foreground cutout whenever engine / tolerance / feather / source changes
  useEffect(() => {
    if (!sourceCanvas || !sourceFile) return;
    let cancelled = false;

    if (engine === 'chroma') {
      const ctx = sourceCanvas.getContext('2d');
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
      const removed = chromaEdgeRemoveBg(imgData, { tolerance, feather });
      setCutoutCanvas(imageDataToCanvas(removed));
      return;
    }

    (async () => {
      setBusy(true);
      setErrorMsg(null);
      setAiProgress(5);
      try {
        const blob = await runAiBgRemoval(sourceFile, (p) => {
          if (!cancelled) setAiProgress(p);
        });
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          if (!cancelled) {
            setCutoutCanvas(imageToCanvas(img));
            setBusy(false);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          if (!cancelled) {
            setErrorMsg('Failed to decode AI cutout image.');
            setBusy(false);
          }
        };
        img.src = url;
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'AI background removal failed.');
          setBusy(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceCanvas, sourceFile, engine, tolerance, feather]);

  // Composite cutout over chosen backdrop
  useEffect(() => {
    if (!cutoutCanvas) return;
    const w = cutoutCanvas.width;
    const h = cutoutCanvas.height;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    if (backdrop === 'solid') {
      ctx.fillStyle = solidColor;
      ctx.fillRect(0, 0, w, h);
    } else if (backdrop === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, gradStart);
      grad.addColorStop(1, gradEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (backdrop === 'blur' && sourceCanvas) {
      ctx.save();
      ctx.filter = 'blur(16px)';
      ctx.drawImage(sourceCanvas, -16, -16, w + 32, h + 32);
      ctx.restore();
    } else if (backdrop === 'custom' && customBgImg) {
      const bw = customBgImg.naturalWidth || customBgImg.width;
      const bh = customBgImg.naturalHeight || customBgImg.height;
      const scale = Math.max(w / bw, h / bh);
      const dw = bw * scale;
      const dh = bh * scale;
      ctx.drawImage(customBgImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }

    ctx.drawImage(cutoutCanvas, 0, 0, w, h);
    setFinalCanvas(out);
    setFinalUrl(out.toDataURL('image/png'));
  }, [cutoutCanvas, backdrop, solidColor, gradStart, gradEnd, sourceCanvas, customBgImg]);

  const handleDownloadPng = async () => {
    if (!finalCanvas) return;
    const blob = await canvasToBlob(finalCanvas, 'image/png');
    const base = sourceFile?.name.replace(/\.[^.]+$/, '') || 'image';
    downloadBlob(blob, `${base}-no-bg.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Upload Subject Image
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
            enableCamera
            label="Upload Photo or Product"
            hint="Chroma/Edge mode runs 100% offline with zero download"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Eraser className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Segmentation Engine</span>
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setEngine('chroma')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                engine === 'chroma'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Offline Edge / Chroma
            </button>
            <button
              type="button"
              onClick={() => setEngine('ai')}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                engine === 'ai'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI WASM Model</span>
            </button>
          </div>

          {engine === 'chroma' ? (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Color Tolerance: {tolerance}
                <input
                  type="range"
                  min={8}
                  max={96}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Edge Feathering: {feather}px
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={feather}
                  onChange={(e) => setFeather(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Uses cached @imgly/background-removal ONNX/WASM segmentation. Pre-cache in{' '}
              <Link to="/settings" className="font-semibold text-indigo-600 underline dark:text-indigo-400">
                Offline Studio Pack
              </Link>
              .
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            3. Replacement Background
          </h2>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'transparent', label: 'Transparent' },
                { id: 'solid', label: 'Solid Color' },
                { id: 'gradient', label: 'Gradient' },
                { id: 'blur', label: 'Portrait Blur' },
                { id: 'custom', label: 'Custom Image' },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBackdrop(b.id)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                  backdrop === b.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          {backdrop === 'solid' ? (
            <label className="flex items-center gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Pick Color:</span>
              <input
                type="color"
                value={solidColor}
                onChange={(e) => setSolidColor(e.target.value)}
                className="h-8 w-12 cursor-pointer rounded border border-slate-300"
              />
            </label>
          ) : null}

          {backdrop === 'gradient' ? (
            <div className="flex items-center gap-4 text-xs">
              <label className="flex items-center gap-2">
                <span>Start:</span>
                <input
                  type="color"
                  value={gradStart}
                  onChange={(e) => setGradStart(e.target.value)}
                  className="h-7 w-10 rounded"
                />
              </label>
              <label className="flex items-center gap-2">
                <span>End:</span>
                <input
                  type="color"
                  value={gradEnd}
                  onChange={(e) => setGradEnd(e.target.value)}
                  className="h-7 w-10 rounded"
                />
              </label>
            </div>
          ) : null}

          {backdrop === 'custom' ? (
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setCustomBgImg(await loadImageFromFile(f));
                }
              }}
              className="block w-full text-xs text-slate-600 dark:text-slate-300"
            />
          ) : null}
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cutout Preview
            </h2>
            <button
              type="button"
              disabled={!finalCanvas || busy}
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>Download PNG</span>
            </button>
          </div>

          {errorMsg ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {errorMsg}
            </div>
          ) : null}

          <div
            className="flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 p-4 dark:border-slate-800"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            }}
          >
            {busy ? (
              <div className="flex flex-col items-center gap-2 rounded-xl bg-white/90 px-6 py-4 text-xs font-semibold text-slate-800 shadow">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                <span>Running AI Segmentation ({aiProgress}%)...</span>
              </div>
            ) : finalUrl ? (
              <img
                src={finalUrl}
                alt="Background removed result"
                className="max-h-[480px] w-auto rounded shadow-md"
              />
            ) : (
              <p className="rounded-xl bg-white/90 px-4 py-2 text-xs text-slate-600 shadow-xs">
                Upload an image to preview transparent cutout & backdrops.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
