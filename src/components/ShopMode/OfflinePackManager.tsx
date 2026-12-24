import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, HardDrive, RefreshCw, Trash2 } from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';
import {
  clearPack,
  downloadOfflinePack,
  getOfflinePackStatus,
  type OfflinePackProgress,
  verifyPack,
} from '../../lib/offline-pack';
import type { OfflinePackStatus } from '../../types/shop';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export function OfflinePackManager() {
  const { isOnline } = useNetwork();
  const [status, setStatus] = useState<OfflinePackStatus | null>(null);
  const [includeBgRemoval, setIncludeBgRemoval] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<OfflinePackProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    const s = await getOfflinePackStatus();
    setStatus(s);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const handleDownload = async () => {
    setError(null);
    setMessage(null);
    setDownloading(true);
    try {
      const updated = await downloadOfflinePack({
        includeBgRemoval,
        onProgress: (p) => setProgress(p),
      });
      setStatus(updated);
      setMessage('Offline Studio Pack cached permanently in browser storage.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to download Offline Studio Pack.',
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleVerify = async () => {
    setError(null);
    const res = await verifyPack();
    setStatus(res.status);
    if (res.valid) {
      setMessage('Verification passed: English & Bangla OCR pack is ready offline.');
    } else {
      setMessage(`Missing assets: ${res.missing.join(', ')}`);
    }
  };

  const handleClear = async () => {
    setError(null);
    await clearPack();
    await refreshStatus();
    setProgress(null);
    setMessage('Offline Studio Pack cache cleared.');
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <HardDrive className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Offline Studio Pack Manager
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pre-cache heavy OCR language models (English + Bangla) and optional AI WASM background segmentation so OCR & NID Reader work with zero internet.
            </p>
          </div>
        </div>

        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Cached: {formatBytes(status?.totalBytesCached ?? 0)}
        </span>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tesseract Core
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
            <CheckCircle2
              className={`h-4 w-4 ${
                status?.tesseractCoreReady
                  ? 'text-emerald-500'
                  : 'text-slate-300 dark:text-slate-600'
              }`}
            />
            <span>{status?.tesseractCoreReady ? 'Ready' : 'Pending'}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            English OCR (eng)
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
            <CheckCircle2
              className={`h-4 w-4 ${
                status?.tesseractEngReady
                  ? 'text-emerald-500'
                  : 'text-slate-300 dark:text-slate-600'
              }`}
            />
            <span>{status?.tesseractEngReady ? 'Cached' : 'Not Cached'}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Bangla OCR (ben)
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
            <CheckCircle2
              className={`h-4 w-4 ${
                status?.tesseractBenReady
                  ? 'text-emerald-500'
                  : 'text-slate-300 dark:text-slate-600'
              }`}
            />
            <span>{status?.tesseractBenReady ? 'Cached' : 'Not Cached'}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            AI Background Model
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
            <CheckCircle2
              className={`h-4 w-4 ${
                status?.bgRemovalReady
                  ? 'text-emerald-500'
                  : 'text-slate-300 dark:text-slate-600'
              }`}
            />
            <span>{status?.bgRemovalReady ? 'Preloaded' : 'Optional'}</span>
          </div>
        </div>
      </div>

      <label className="mt-4 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          checked={includeBgRemoval}
          onChange={(e) => setIncludeBgRemoval(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <span>
          Also preload optional AI WASM background-removal model (~40 MB extra; built-in fast chroma/edge mode always works offline without it)
        </span>
      </label>

      {progress ? (
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {progress.stage}: {progress.currentFile}
            </span>
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {progress.percent}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      ) : null}

      {message ? (
        <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      ) : null}

      {error ? (
        <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading || !isOnline}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {downloading
              ? 'Downloading Offline Pack...'
              : 'Download Offline Studio Pack'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleVerify()}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Verify Pack</span>
        </button>

        <button
          type="button"
          onClick={() => void handleClear()}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear Pack</span>
        </button>
      </div>
    </div>
  );
}
