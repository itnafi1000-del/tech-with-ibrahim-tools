import { useEffect, useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, X } from 'lucide-react';
import {
  desktopDownloadAndInstallUpdate,
  desktopDownloadPortableNode,
  isDesktopApp,
  type AppUpdateInfo,
  type DownloadProgressEvent,
} from '../../lib/desktop';

export type AutoDownloadRequest =
  | { kind: 'app-update'; info: AppUpdateInfo }
  | { kind: 'node-runtime'; reason?: string };

interface AutoDownloadModalProps {
  request: AutoDownloadRequest | null;
  onClose: () => void;
  onComplete?: (kind: 'app-update' | 'node-runtime') => void;
}

function formatMb(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return 'Unknown size';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AutoDownloadModal({
  request,
  onClose,
  onComplete,
}: AutoDownloadModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgressEvent | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request || !isDesktopApp()) return;
    let unlisten: (() => void) | undefined;

    import('@tauri-apps/api/event')
      .then(async ({ listen }) => {
        unlisten = await listen<DownloadProgressEvent>('download-progress', (ev) => {
          setProgress(ev.payload);
        });
      })
      .catch(() => {
        // Event listener unavailable in browser preview
      });

    return () => {
      if (unlisten) unlisten();
    };
  }, [request]);

  useEffect(() => {
    setDownloading(false);
    setProgress(null);
    setDoneMsg(null);
    setError(null);
  }, [request]);

  if (!request) return null;

  const isUpdate = request.kind === 'app-update';
  const title = isUpdate
    ? `Update Ready — v${request.info.latestVersion}`
    : 'Portable WhatsApp Runtime Required';
  const fileName = isUpdate
    ? request.info.assetName || `TechWithIbrahimTools_${request.info.latestVersion}_x64-setup.exe`
    : 'node.exe (Official Node.js v22.14.0 win-x64)';
  const sourceDomain = isUpdate ? 'github.com/itnafi1000-del' : 'nodejs.org/dist/v22.14.0';
  const sizeLabel = isUpdate ? formatMb(request.info.sizeBytes) : '~78 MB';

  const handleAllow = async () => {
    setDownloading(true);
    setError(null);
    setDoneMsg(null);
    try {
      if (isUpdate) {
        if (!request.info.downloadUrl || !request.info.assetName) {
          throw new Error('No Windows installer asset found on this release.');
        }
        await desktopDownloadAndInstallUpdate(
          request.info.downloadUrl,
          request.info.assetName,
        );
        setDoneMsg('Installer downloaded and launched! Follow the installer window to finish updating.');
        onComplete?.('app-update');
      } else {
        const res = await desktopDownloadPortableNode();
        setDoneMsg(`Portable Node.js ${res.version} installed cleanly inside the app folder.`);
        onComplete?.('node-runtime');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="cloud-glass-card w-full max-w-md rounded-2xl p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="cloud-pill-active flex h-10 w-10 items-center justify-center rounded-xl">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">{title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Permission requested before downloading any file
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={downloading}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Close download dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-white/[0.08] dark:bg-white/[0.04]">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">File</span>
            <span className="truncate font-mono font-semibold text-slate-900 dark:text-white">
              {fileName}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Trusted Source</span>
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              {sourceDomain}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Estimated Size</span>
            <span className="font-semibold text-slate-900 dark:text-white">{sizeLabel}</span>
          </div>
        </div>

        {isUpdate && request.info.releaseNotes ? (
          <p className="mt-3 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {request.info.releaseNotes}
          </p>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {request.kind === 'node-runtime' && request.reason
              ? request.reason
              : 'This PC does not have Node.js installed. Allowing this one-time download stores a private portable runtime inside your app folder without changing Windows settings.'}
          </p>
        )}

        {downloading || progress ? (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              <span>{progress?.status === 'complete' ? 'Completed' : 'Downloading...'}</span>
              <span>
                {formatMb(progress?.downloadedBytes)}
                {progress?.totalBytes ? ` / ${formatMb(progress.totalBytes)}` : ''} ({progress?.percent ?? 0}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <div
                className="cloud-progress-fill h-full rounded-full transition-all duration-150"
                style={{ width: `${Math.max(4, progress?.percent ?? 4)}%` }}
              />
            </div>
          </div>
        ) : null}

        {doneMsg ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-50 p-3 text-xs font-medium text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{doneMsg}</span>
          </div>
        ) : null}

        {error ? (
          <div className="mt-3 rounded-xl border border-red-400/40 bg-red-50 p-3 text-xs font-medium text-red-900 dark:bg-red-500/10 dark:text-red-200">
            {error}
          </div>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10"
          >
            {doneMsg ? 'Close' : 'Not Now'}
          </button>
          {!doneMsg ? (
            <button
              type="button"
              disabled={downloading || !isDesktopApp()}
              onClick={() => void handleAllow()}
              className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? 'Downloading...' : 'Allow & Download'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
