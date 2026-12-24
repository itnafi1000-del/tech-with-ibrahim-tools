import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, Link2, Loader2, Scissors, WifiOff } from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';
import type { ApiErrorResponse, ShortenResponse } from '../../types/api';

export default function UrlShortenerTool() {
  const { isOnline } = useNetwork();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShortenResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!result?.shortUrl) {
      setQrDataUrl(null);
      return;
    }
    let active = true;
    QRCode.toDataURL(result.shortUrl, { width: 220, margin: 2 })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [result]);

  const handleShorten = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) return;
    setError(null);

    const trimmed = url.trim();
    if (!trimmed) {
      setError('Enter a public http:// or https:// URL to shorten.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const json = (await res.json()) as ShortenResponse | ApiErrorResponse;
      if (!res.ok || !json.ok) {
        setError(!json.ok ? json.error : `Failed to shorten URL (HTTP ${res.status})`);
        setResult(null);
      } else {
        setResult(json);
      }
    } catch {
      setError('Network error reaching /api/shorten.');
    } finally {
      setLoading(false);
    }
  };

  const copyShortUrl = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.shortUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-5">
      {!isOnline ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Internet Required for Link Shortener</p>
            <p className="text-xs opacity-90">
              Generating and persisting /s/:code shortlinks requires contacting the Worker API.
            </p>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleShorten(e)}
        className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative min-w-[240px] flex-1">
          <Link2 className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/very/long/url/with?parameters=true"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          disabled={!isOnline || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
          <span>{loading ? 'Shortening...' : 'Shorten URL'}</span>
        </button>
      </form>

      {error ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between space-y-4 md:col-span-8">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Short Link Ready
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Store: {result.mode}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
                <a
                  href={result.shortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 break-all font-mono text-sm font-bold text-indigo-700 hover:underline dark:text-indigo-300"
                >
                  {result.shortUrl}
                </a>
                <button
                  type="button"
                  onClick={() => void copyShortUrl()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
                <a
                  href={result.shortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  aria-label="Open shortened link"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Destination Target:</p>
              <p className="mt-0.5 break-all font-mono">{result.targetUrl}</p>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4 md:col-span-4 dark:border-slate-800 dark:bg-slate-950">
            {qrDataUrl ? (
              <>
                <img src={qrDataUrl} alt="Short URL QR code" className="h-36 w-36 rounded-lg" />
                <a
                  href={qrDataUrl}
                  download={`short-${result.code}.png`}
                  className="mt-2 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Download QR PNG
                </a>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
