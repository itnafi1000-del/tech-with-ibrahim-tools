import { useMemo, useState } from 'react';
import { Download, ExternalLink, Image, WifiOff, Youtube } from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();

    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const vParam = u.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

      const parts = u.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) =>
        ['shorts', 'embed', 'live', 'v'].includes(p.toLowerCase()),
      );
      if (markerIdx !== -1 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

const THUMB_VARIANTS = [
  { key: 'maxresdefault', label: 'Max Resolution HD', dims: '1280 x 720' },
  { key: 'sddefault', label: 'Standard Definition (SD)', dims: '640 x 480' },
  { key: 'hqdefault', label: 'High Quality (HQ)', dims: '480 x 360' },
  { key: 'mqdefault', label: 'Medium Quality (MQ)', dims: '320 x 180' },
  { key: 'default', label: 'Default Thumbnail', dims: '120 x 90' },
];

export default function YtThumbDlTool() {
  const { isOnline } = useNetwork();
  const [urlInput, setUrlInput] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

  const videoId = useMemo(() => extractYouTubeVideoId(urlInput), [urlInput]);

  return (
    <div className="space-y-6">
      {!isOnline ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Offline Mode — URL Parsing Active</p>
            <p className="text-xs opacity-90">
              Video ID extraction works offline, but loading preview images and downloading via /api/yt-thumb requires an internet connection.
            </p>
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <label htmlFor="yt-url" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Youtube className="h-4 w-4 text-rose-600" />
          <span>YouTube Video URL or 11-Character Video ID</span>
        </label>
        <input
          id="yt-url"
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Paste watch?v=, youtu.be/, shorts/, or embed/ link..."
          className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Parsed Video ID:{' '}
          {videoId ? (
            <code className="rounded bg-indigo-50 px-2 py-0.5 font-mono font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              {videoId}
            </code>
          ) : (
            <span className="text-rose-600 dark:text-rose-400">Invalid or unrecognized YouTube URL</span>
          )}
        </p>
      </div>

      {videoId ? (
        <div className="grid gap-4 md:grid-cols-2">
          {THUMB_VARIANTS.map((variant) => {
            const directUrl = `https://i.ytimg.com/vi/${videoId}/${variant.key}.jpg`;
            const proxyDownloadUrl = `/api/yt-thumb?url=${encodeURIComponent(directUrl)}&download=1`;
            return (
              <div
                key={variant.key}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative aspect-video bg-slate-100 dark:bg-slate-950">
                  {isOnline ? (
                    <img
                      src={directUrl}
                      alt={`${variant.label} preview`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 text-xs text-slate-400">
                      <Image className="h-6 w-6 opacity-50" />
                      <span>Preview available when online</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {variant.label}
                    </h3>
                    <p className="font-mono text-xs text-slate-500">{variant.dims}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      aria-label={`Open ${variant.label}`}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <a
                      href={proxyDownloadUrl}
                      download={`yt-${videoId}-${variant.key}.jpg`}
                      className={`inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 ${
                        !isOnline ? 'pointer-events-none opacity-50' : ''
                      }`}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
