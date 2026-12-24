import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  CheckCircle2,
  Globe,
  Loader2,
  Play,
  Plus,
  Trash2,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';

interface BdixServer {
  id: string;
  name: string;
  category: 'FTP / Media' | 'Live TV' | 'Mirror / ISP' | 'Custom';
  url: string;
  status: 'idle' | 'testing' | 'reachable' | 'unreachable';
  latencyMs: number | null;
  checkedAt?: string;
}

const DEFAULT_BDIX_SERVERS: BdixServer[] = [
  { id: 'circleftp', name: 'Circle FTP', category: 'FTP / Media', url: 'http://circleftp.net', status: 'idle', latencyMs: null },
  { id: 'samonline', name: 'Sam Online FTP', category: 'FTP / Media', url: 'http://172.16.50.4', status: 'idle', latencyMs: null },
  { id: 'dhakaflix', name: 'DhakaFlix', category: 'FTP / Media', url: 'http://dhakaflix.com', status: 'idle', latencyMs: null },
  { id: 'ctgfun', name: 'CTG Fun', category: 'FTP / Media', url: 'http://ctgfun.com', status: 'idle', latencyMs: null },
  { id: 'naturalbd', name: 'Natural BD', category: 'FTP / Media', url: 'http://naturalbd.com', status: 'idle', latencyMs: null },
  { id: 'rooplex', name: 'RoopLex', category: 'FTP / Media', url: 'http://rooplex.com', status: 'idle', latencyMs: null },
  { id: 'bdiptv', name: 'BDIX Live TV', category: 'Live TV', url: 'http://172.27.27.1', status: 'idle', latencyMs: null },
  { id: 'jagobd', name: 'JagoBD Portal', category: 'Live TV', url: 'https://www.jagobd.com', status: 'idle', latencyMs: null },
  { id: 'bdix-mirror', name: 'BDIX Official Portal', category: 'Mirror / ISP', url: 'https://bdix.net', status: 'idle', latencyMs: null },
  { id: 'xeonbd', name: 'XeonBD Mirror', category: 'Mirror / ISP', url: 'https://mirror.xeonbd.com', status: 'idle', latencyMs: null },
  { id: 'dhakacolor', name: 'DhakaColor FTP', category: 'FTP / Media', url: 'http://103.85.158.10', status: 'idle', latencyMs: null },
  { id: 'discoveryftp', name: 'Discovery FTP', category: 'FTP / Media', url: 'http://discoveryftp.net', status: 'idle', latencyMs: null },
];

async function probeServer(url: string, timeoutMs = 3500): Promise<{ ok: boolean; latencyMs: number }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();

  try {
    await fetch(url, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    return { ok: true, latencyMs };
  } catch {
    return { ok: false, latencyMs: Math.round(performance.now() - start) };
  } finally {
    window.clearTimeout(timer);
  }
}

export default function BdixTesterTool() {
  const { isOnline } = useNetwork();
  const [servers, setServers] = useState<BdixServer[]>(DEFAULT_BDIX_SERVERS);
  const [customUrl, setCustomUrl] = useState('');
  const [customName, setCustomName] = useState('');
  const [isTestingAll, setIsTestingAll] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'latency' | 'status'>('default');

  const testSingle = async (id: string) => {
    if (!isOnline) return;
    const target = servers.find((s) => s.id === id);
    if (!target) return;

    setServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'testing', latencyMs: null } : s)),
    );

    const res = await probeServer(target.url);
    setServers((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              status: res.ok ? 'reachable' : 'unreachable',
              latencyMs: res.ok ? res.latencyMs : null,
              checkedAt: new Date().toLocaleTimeString(),
            }
          : s,
      ),
    );
  };

  const testAll = async () => {
    if (!isOnline || isTestingAll) return;
    setIsTestingAll(true);
    setServers((prev) => prev.map((s) => ({ ...s, status: 'testing', latencyMs: null })));

    const current = [...servers];
    await Promise.all(
      current.map(async (srv) => {
        const res = await probeServer(srv.url);
        setServers((prev) =>
          prev.map((s) =>
            s.id === srv.id
              ? {
                  ...s,
                  status: res.ok ? 'reachable' : 'unreachable',
                  latencyMs: res.ok ? res.latencyMs : null,
                  checkedAt: new Date().toLocaleTimeString(),
                }
              : s,
          ),
        );
      }),
    );

    setIsTestingAll(false);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customUrl.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;
    try {
      const parsed = new URL(normalized);
      const id = `custom-${Date.now()}`;
      setServers((prev) => [
        {
          id,
          name: customName.trim() || parsed.hostname,
          category: 'Custom',
          url: parsed.toString(),
          status: 'idle',
          latencyMs: null,
        },
        ...prev,
      ]);
      setCustomUrl('');
      setCustomName('');
    } catch {
      // Invalid URL ignored
    }
  };

  const removeServer = (id: string) => {
    setServers((prev) => prev.filter((s) => s.id !== id));
  };

  const sortedServers = useMemo(() => {
    const copy = [...servers];
    if (sortBy === 'latency') {
      copy.sort((a, b) => {
        const la = a.latencyMs ?? Number.MAX_SAFE_INTEGER;
        const lb = b.latencyMs ?? Number.MAX_SAFE_INTEGER;
        return la - lb;
      });
    } else if (sortBy === 'status') {
      const rank = { reachable: 0, testing: 1, idle: 2, unreachable: 3 };
      copy.sort((a, b) => rank[a.status] - rank[b.status]);
    }
    return copy;
  }, [servers, sortBy]);

  const reachableCount = servers.filter((s) => s.status === 'reachable').length;
  const testedCount = servers.filter(
    (s) => s.status === 'reachable' || s.status === 'unreachable',
  ).length;
  const fastest = servers
    .filter((s) => s.status === 'reachable' && s.latencyMs !== null)
    .sort((a, b) => (a.latencyMs ?? 9999) - (b.latencyMs ?? 9999))[0];

  return (
    <div className="space-y-5">
      {!isOnline ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Network Connection Offline</p>
            <p className="text-xs opacity-90">
              BDIX reachability probes require an active ISP or local BDIX connection.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Reachable Servers</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {reachableCount} <span className="text-sm font-normal text-slate-400">/ {servers.length}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Fastest Mirror</p>
          <p className="mt-1 truncate text-lg font-bold text-slate-900 dark:text-white">
            {fastest ? `${fastest.name} (${fastest.latencyMs} ms)` : testedCount > 0 ? 'None reachable' : 'Not tested yet'}
          </p>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Quick Scan</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Probe all {servers.length} servers</p>
          </div>
          <button
            type="button"
            disabled={!isOnline || isTestingAll}
            onClick={() => void testAll()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {isTestingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            <span>{isTestingAll ? 'Testing...' : 'Test All'}</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleAddCustom}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <input
          type="text"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="Server label (optional)"
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none sm:w-48 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        <input
          type="text"
          value={customUrl}
          onChange={(e) => setCustomUrl(e.target.value)}
          placeholder="Add custom BDIX FTP or mirror URL (e.g., http://103.x.x.x)"
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Server</span>
        </button>

        <div className="ml-auto flex items-center gap-2">
          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'default' | 'latency' | 'status')}
            aria-label="Sort servers"
            className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="default">Default Order</option>
            <option value="latency">Fastest Latency</option>
            <option value="status">Reachable First</option>
          </select>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Server</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Latency</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {sortedServers.map((srv) => {
              const barPct =
                srv.latencyMs !== null ? Math.min(100, Math.max(8, Math.round((srv.latencyMs / 1000) * 100))) : 0;
              return (
                <tr key={srv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{srv.name}</div>
                    <a
                      href={srv.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <Globe className="h-3 w-3" />
                      <span>{srv.url}</span>
                    </a>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{srv.category}</td>
                  <td className="px-4 py-3">
                    {srv.status === 'idle' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        <Activity className="h-3 w-3" /> Idle
                      </span>
                    )}
                    {srv.status === 'testing' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        <Loader2 className="h-3 w-3 animate-spin" /> Probing
                      </span>
                    )}
                    {srv.status === 'reachable' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> Reachable
                      </span>
                    )}
                    {srv.status === 'unreachable' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        <XCircle className="h-3 w-3" /> Blocked / Timeout
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {srv.latencyMs !== null ? (
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <span>{srv.latencyMs} ms</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              srv.latencyMs < 150
                                ? 'bg-emerald-500'
                                : srv.latencyMs < 500
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!isOnline || srv.status === 'testing'}
                        onClick={() => void testSingle(srv.id)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Ping
                      </button>
                      {srv.category === 'Custom' ? (
                        <button
                          type="button"
                          onClick={() => removeServer(srv.id)}
                          aria-label={`Remove ${srv.name}`}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Note: BDIX FTP servers only respond if your Bangladeshi ISP peers with BDIX. Mixed-content or browser HTTPS policies may block plain HTTP probes on some browsers—click a server link directly to verify media portal access.
      </p>
    </div>
  );
}
