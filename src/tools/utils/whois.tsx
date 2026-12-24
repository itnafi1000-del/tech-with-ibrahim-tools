import { useState } from 'react';
import {
  Calendar,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Server,
  Shield,
  WifiOff,
} from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';
import type { ApiErrorResponse, WhoisResponse } from '../../types/api';

function formatIsoDate(iso?: string): string {
  if (!iso) return 'Not disclosed';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function WhoisTool() {
  const { isOnline } = useNetwork();
  const [domain, setDomain] = useState('cloudflare.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<WhoisResponse | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) return;
    const cleaned = domain.trim();
    if (!cleaned) {
      setError('Enter a domain name to query (e.g., example.com).');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/whois?domain=${encodeURIComponent(cleaned)}`);
      const json = (await res.json()) as WhoisResponse | ApiErrorResponse;
      if (!res.ok || !json.ok) {
        setError(!json.ok ? json.error : `RDAP lookup failed (HTTP ${res.status})`);
        setData(null);
      } else {
        setData(json);
      }
    } catch {
      setError('Network error querying /api/whois.');
      setData(null);
    } finally {
      setLoading(false);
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
            <p className="font-semibold">Internet Required for RDAP / WHOIS</p>
            <p className="text-xs opacity-90">
              Domain registration lookups query live RDAP servers via /api/whois.
            </p>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleLookup(e)}
        className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative min-w-[240px] flex-1">
          <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="Enter domain name (e.g., example.com)"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          disabled={!isOnline || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          <span>{loading ? 'Looking up...' : 'Lookup Domain'}</span>
        </button>
      </form>

      {error ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {data ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {data.domain}
                </h2>
                <p className="text-xs text-slate-500">
                  Registrar: <strong className="text-slate-800 dark:text-slate-200">{data.registrar || 'Not disclosed'}</strong>
                  {data.handle ? ` • Handle: ${data.handle}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    data.dnssec
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>DNSSEC: {data.dnssec ? 'Signed' : 'Unsigned'}</span>
                </span>
                <a
                  href={data.rawRdapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <span>Raw RDAP</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Registered
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {formatIsoDate(data.events.registered)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Last Updated
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {formatIsoDate(data.events.updated)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Expires
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {formatIsoDate(data.events.expires)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Server className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Nameservers ({data.nameservers.length})</span>
              </h3>
              <ul className="mt-3 space-y-1.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                {data.nameservers.length > 0 ? (
                  data.nameservers.map((ns) => (
                    <li key={ns} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-950">
                      {ns}
                    </li>
                  ))
                ) : (
                  <li className="text-slate-400">No nameservers listed.</li>
                )}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                EPP / Domain Status Tags ({data.statuses.length})
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {data.statuses.length > 0 ? (
                  data.statuses.map((st) => (
                    <span
                      key={st}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    >
                      {st}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">No status flags returned.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
