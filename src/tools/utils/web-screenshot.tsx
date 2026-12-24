import { useState } from 'react';
import { Camera, Download, ExternalLink, Globe, Loader2, WifiOff } from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';
import type { ApiErrorResponse, ScreenshotResponse } from '../../types/api';

const VIEWPORT_PRESETS = [
  { label: 'Desktop HD (1280 x 720)', width: 1280, height: 720 },
  { label: 'Full HD (1920 x 1080)', width: 1920, height: 1080 },
  { label: 'Tablet (768 x 1024)', width: 768, height: 1024 },
  { label: 'Mobile (390 x 844)', width: 390, height: 844 },
];

export default function WebScreenshotTool() {
  const { isOnline } = useNetwork();
  const [url, setUrl] = useState('https://example.com');
  const [viewportIdx, setViewportIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScreenshotResponse | null>(null);

  const handleCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) return;
    setError(null);

    const trimmed = url.trim();
    if (!trimmed) {
      setError('Enter a valid public website URL.');
      return;
    }

    const vp = VIEWPORT_PRESETS[viewportIdx] ?? VIEWPORT_PRESETS[0];
    setLoading(true);
    try {
      const res = await fetch('/api/screenshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: trimmed,
          width: vp.width,
          height: vp.height,
        }),
      });
      const json = (await res.json()) as ScreenshotResponse | ApiErrorResponse;
      if (!res.ok || !json.ok) {
        setError(!json.ok ? json.error : `Capture failed (HTTP ${res.status})`);
        setResult(null);
      } else {
        setResult(json);
      }
    } catch {
      setError('Network error reaching /api/screenshot.');
    } finally {
      setLoading(false);
    }
  };

  const previewImageSrc =
    result?.mode === 'browser-render'
      ? result.imageDataUrl
      : result?.mode === 'metadata-preview'
        ? result.previewSvgDataUrl
        : null;

  const downloadExt = result?.mode === 'browser-render' ? 'png' : 'svg';

  return (
    <div className="space-y-5">
      {!isOnline ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Internet Required for Website Capture</p>
            <p className="text-xs opacity-90">
              Capturing webpage previews requires an active connection to /api/screenshot.
            </p>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleCapture(e)}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative min-w-[220px] flex-1">
          <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <select
          value={viewportIdx}
          onChange={(e) => setViewportIdx(Number(e.target.value))}
          aria-label="Viewport size"
          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          {VIEWPORT_PRESETS.map((vp, idx) => (
            <option key={vp.label} value={idx}>
              {vp.label}
            </option>
          ))}
        </select>

        <button
          type="submit"
          disabled={!isOnline || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          <span>{loading ? 'Capturing...' : 'Capture Preview'}</span>
        </button>
      </form>

      {error ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {result && previewImageSrc ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {result.mode === 'browser-render' ? 'Headless Browser PNG' : 'Metadata Vector Preview'}
                  </span>
                  {result.mode === 'metadata-preview' ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      HTTP {result.status} • {result.latencyMs}ms
                    </span>
                  ) : null}
                </div>
                {result.mode === 'metadata-preview' ? (
                  <div className="mt-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {result.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {result.description}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={result.finalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Site</span>
                </a>
                <a
                  href={previewImageSrc}
                  download={`website-preview.${downloadExt}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download {downloadExt.toUpperCase()}</span>
                </a>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              <img
                src={previewImageSrc}
                alt={`Preview of ${result.finalUrl}`}
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
