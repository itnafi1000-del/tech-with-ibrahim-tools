import { useCallback, useEffect, useState } from 'react';
import { Contrast, Download, Loader2, Trash2 } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import { applyOtsuThreshold, runSauvolaInWorker } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  imageDataToCanvas,
  imageToCanvas,
  loadImageFromFile,
} from '../image/image-utils';

type ThresholdMode = 'sauvola' | 'otsu';

export default function TonerSaverEnhancer() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [outputCanvas, setOutputCanvas] = useState<HTMLCanvasElement | null>(null);
  const [outputUrl, setOutputUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');

  const [mode, setMode] = useState<ThresholdMode>('sauvola');
  const [windowSize, setWindowSize] = useState<number>(17);
  const [kFactor, setKFactor] = useState<number>(0.2);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [processing, setProcessing] = useState<boolean>(false);

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setSourceUrl('');
    setOutputCanvas(null);
    setOutputUrl('');
    setFileName('');
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    const canvas = imageToCanvas(img, 2400);
    setSourceCanvas(canvas);
    setSourceUrl(canvas.toDataURL('image/jpeg', 0.9));
    setFileName(files[0].name);
  };

  useEffect(() => {
    if (!sourceCanvas) return;
    let cancelled = false;
    setProcessing(true);

    (async () => {
      const ctx = sourceCanvas.getContext('2d');
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);

      const enhanced =
        mode === 'sauvola'
          ? await runSauvolaInWorker(imgData, windowSize, kFactor)
          : applyOtsuThreshold(imgData);

      if (cancelled) return;
      const outC = imageDataToCanvas(enhanced);
      setOutputCanvas(outC);
      setOutputUrl(outC.toDataURL('image/png'));
      setProcessing(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceCanvas, mode, windowSize, kFactor]);

  const handleDownload = async () => {
    if (!outputCanvas) return;
    const blob = await canvasToBlob(outputCanvas, 'image/png');
    const base = fileName.replace(/\.[^.]+$/, '') || 'document';
    downloadBlob(blob, `${base}-toner-saver.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Document Photo Input
            </h2>
            {sourceCanvas ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>

          <UniversalUploader
            accept="image/*"
            multiple={false}
            enableCamera
            label="Upload Shadowed Document"
            hint="Phone camera shots of papers, deeds, receipts"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Contrast className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Adaptive Threshold Controls</span>
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('sauvola')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                mode === 'sauvola'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Sauvola (Worker)
            </button>
            <button
              type="button"
              onClick={() => setMode('otsu')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                mode === 'otsu'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Global Otsu
            </button>
          </div>

          {mode === 'sauvola' ? (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Local Window Size: {windowSize}px
                <input
                  type="range"
                  min={7}
                  max={51}
                  step={2}
                  value={windowSize}
                  onChange={(e) => setWindowSize(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Sensitivity (k): {kFactor.toFixed(2)}
                <input
                  type="range"
                  min={0.04}
                  max={0.5}
                  step={0.02}
                  value={kFactor}
                  onChange={(e) => setKFactor(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Global Otsu automatically computes an optimal single brightness threshold for evenly lit scans.
            </p>
          )}

          {sourceCanvas ? (
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Before / After Split Position: {splitPct}%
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
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Before / After Split Comparison
              </h2>
              {processing ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Loader2 className="h-3 w-3 animate-spin" /> Processing
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!outputCanvas}
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-4 w-4" />
                <span>Download PNG</span>
              </button>

              {outputUrl ? (
                <PrintPortal paperSize="A4" triggerLabel="Print A4">
                  <div
                    style={{
                      width: '210mm',
                      height: '297mm',
                      padding: '8mm',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#fff',
                    }}
                  >
                    <img
                      src={outputUrl}
                      alt="Toner-saver printable page"
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                </PrintPortal>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
            {sourceUrl && outputUrl ? (
              <div className="relative max-h-[540px] overflow-hidden rounded-lg border border-slate-300 bg-white shadow-md dark:border-slate-700">
                <img
                  src={outputUrl}
                  alt="Toner-Saver enhanced output"
                  className="block max-h-[540px] w-auto select-none"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img
                    src={sourceUrl}
                    alt="Original document"
                    className="block max-h-[540px] w-auto select-none"
                  />
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-indigo-600 shadow"
                  style={{ left: `${splitPct}%` }}
                />
                <span className="pointer-events-none absolute left-2 top-2 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Original
                </span>
                <span className="pointer-events-none absolute right-2 top-2 rounded bg-indigo-600/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Toner-Saver
                </span>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Upload or capture a document photo to clean shadows into crisp printable black & white.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
