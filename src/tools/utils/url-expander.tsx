import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Route,
  WifiOff,
} from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';
import type { ApiErrorResponse, ExpandResponse } from '../../types/api';

export default function UrlExpanderTool() {
  const { isOnline } = useNetwork();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExpandResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const handleExpand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) return;
    setError(null);

    const trimmed = url.trim();
    if (!trimmed) {
      setError('Enter a shortened or redirecting URL to trace.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const json = (await res.json()) as ExpandResponse | ApiErrorResponse;
      if (!res.ok || !json.ok) {
        setError(!json.ok ? json.error : `Failed to trace URL (HTTP ${res.status})`);
        setResult(null);
      } else {
        setResult(json);
      }
    } catch {
      setError('Network error reaching /api/expand.');
    } finally {
      setLoading(false);
    }
  };

  const copyFinal = async () => {
    if (!result?.finalUrl) return;
    try {
      await navigator.clipboard.writeText(result.finalUrl);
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
            <p className="font-semibold">Internet Required for URL Expander</p>
            <p className="text-xs opacity-90">
              Tracing HTTP redirect chains requires an active connection to /api/expand.
            </p>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleExpand(e)}
        className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative min-w-[240px] flex-1">
          <Link2 className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://bit.ly/... or any redirecting URL"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          disabled={!isOnline || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Route className="h-4 w-4" />}
          <span>{loading ? 'Tracing...' : 'Trace Redirects'}</span>
        </button>
      </form>

      {error ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                Final Destination ({result.hopCount} {result.hopCount === 1 ? 'hop' : 'hops'})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyFinal()}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Final URL'}</span>
                </button>
                <a
                  href={result.finalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Visit</span>
                </a>
              </div>
            </div>
            <p className="mt-2 break-all font-mono text-sm font-bold text-slate-900 dark:text-white">
              {result.finalUrl}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Redirect Hop Chain
            </h2>
            <div className="space-y-3">
              {result.hops.map((hop, idx) => (
                <div
                  key={`${idx}-${hop.url}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-slate-200 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      Hop {idx + 1}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold ${
                        hop.status >= 300 && hop.status < 400
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : hop.status >= 200 && hop.status < 300
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      }`}
                    >
                      HTTP {hop.status}
                    </span>
                  </div>
                  <p className="mt-2 break-all font-mono text-xs text-slate-800 dark:text-slate-200">
                    {hop.url}
                  </p>
                  {hop.location ? (
                    <p className="mt-1 flex items-start gap-1.5 break-all font-mono text-xs text-indigo-600 dark:text-indigo-400">
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{hop.location}</span>
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
