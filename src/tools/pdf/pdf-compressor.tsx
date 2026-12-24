import { useCallback, useState } from 'react';
import { Download, FileText, Minimize2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  compressPdf,
  formatBytes,
  getPdfPageCount,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

export default function PdfCompressorTool() {
  const [fileName, setFileName] = useState('');
  const [originalBytes, setOriginalBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<'structure' | 'rasterize'>('rasterize');
  const [dpi, setDpi] = useState(120);
  const [jpegQuality, setJpegQuality] = useState(65);
  const [compressedBytes, setCompressedBytes] = useState<Uint8Array | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setOriginalBytes(null);
    setPageCount(0);
    setCompressedBytes(null);
    setProgress(null);
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setCompressedBytes(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const count = await getPdfPageCount(bytes);
      setFileName(file.name.replace(/\.pdf$/i, ''));
      setOriginalBytes(bytes);
      setPageCount(count);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load PDF.');
    }
  }, []);

  const handleCompress = async () => {
    if (!originalBytes) return;
    setError(null);
    setRunning(true);
    setProgress(null);
    try {
      const out = await compressPdf(originalBytes, {
        mode,
        dpi,
        jpegQuality: jpegQuality / 100,
        onProgress: (current, total) => setProgress({ current, total }),
      });
      setCompressedBytes(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF compression failed.');
    } finally {
      setRunning(false);
      setProgress(null);
    }
  };

  const beforeSize = originalBytes?.byteLength ?? 0;
  const afterSize = compressedBytes?.byteLength ?? 0;
  const savedPct =
    beforeSize > 0 && afterSize > 0
      ? Math.round(((beforeSize - afterSize) / beforeSize) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".pdf,application/pdf"
        multiple={false}
        enableCamera={false}
        label="Drop a PDF file here to compress"
        hint="Object stream optimization & configurable DPI compression — offline"
        onFiles={handleFiles}
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {originalBytes ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-rose-500" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {fileName}.pdf
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pageCount} pages • Original size: {formatBytes(beforeSize)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('rasterize')}
              className={`rounded-xl border p-4 text-left transition ${
                mode === 'rasterize'
                  ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Strong Compression (Rasterize DPI)
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Best for scanned PDFs and image-heavy files. Reduces file size dramatically.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('structure')}
              className={`rounded-xl border p-4 text-left transition ${
                mode === 'structure'
                  ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Lossless Structure Optimization
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Re-packs PDF object streams while keeping vector text 100% sharp.
              </p>
            </button>
          </div>

          {mode === 'rasterize' ? (
            <div className="mt-5 grid gap-5 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 dark:bg-slate-800/50">
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Target DPI Resolution</span>
                  <span>{dpi} DPI</span>
                </div>
                <input
                  type="range"
                  min={72}
                  max={220}
                  step={12}
                  value={dpi}
                  onChange={(e) => setDpi(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                  <span>72 (Smallest)</span>
                  <span>150 (Balanced)</span>
                  <span>220 (Crisp)</span>
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>JPEG Image Quality</span>
                  <span>{jpegQuality}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={92}
                  step={5}
                  value={jpegQuality}
                  onChange={(e) => setJpegQuality(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                  <span>25%</span>
                  <span>65% (Recommended)</span>
                  <span>92%</span>
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {progress
                ? `Compressing page ${progress.current} of ${progress.total}...`
                : 'Ready to compress'}
            </div>

            <button
              type="button"
              disabled={running}
              onClick={handleCompress}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <Minimize2 className="h-4 w-4" />
              <span>{running ? 'Compressing...' : 'Compress PDF'}</span>
            </button>
          </div>
        </div>
      ) : null}

      {compressedBytes ? (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-5 dark:border-emerald-800 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                Compression Complete
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-emerald-800 dark:text-emerald-300">
                <span>Before: {formatBytes(beforeSize)}</span>
                <span>→</span>
                <span className="font-bold">After: {formatBytes(afterSize)}</span>
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {savedPct >= 0 ? `-${savedPct}% saved` : `+${Math.abs(savedPct)}%`}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerDownload(compressedBytes, `${fileName}-compressed.pdf`)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" />
              <span>Download Compressed PDF</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
