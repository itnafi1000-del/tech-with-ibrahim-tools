import { useState } from 'react';
import { Check, Copy, Link2, Plus, Trash2 } from 'lucide-react';

interface QueryParamRow {
  id: string;
  key: string;
  value: string;
}

interface ParsedUrlState {
  protocol: string;
  hostname: string;
  port: string;
  pathname: string;
  hash: string;
  params: QueryParamRow[];
}

function parseUrlSafe(raw: string): ParsedUrlState | null {
  try {
    const u = new URL(raw.trim());
    const params: QueryParamRow[] = [];
    u.searchParams.forEach((value, key) => {
      params.push({ id: `${key}-${params.length}-${Math.random()}`, key, value });
    });
    return {
      protocol: u.protocol.replace(/:$/, ''),
      hostname: u.hostname,
      port: u.port,
      pathname: u.pathname || '/',
      hash: u.hash.replace(/^#/, ''),
      params,
    };
  } catch {
    return null;
  }
}

function buildUrlFromState(state: ParsedUrlState): string {
  try {
    const proto = state.protocol.trim() || 'https';
    const host = state.hostname.trim() || 'example.com';
    const portPart = state.port.trim() ? `:${state.port.trim()}` : '';
    const pathPart = state.pathname.startsWith('/') ? state.pathname : `/${state.pathname}`;
    const u = new URL(`${proto}://${host}${portPart}${pathPart}`);
    for (const p of state.params) {
      if (p.key.trim()) {
        u.searchParams.append(p.key, p.value);
      }
    }
    if (state.hash.trim()) {
      u.hash = state.hash.trim();
    }
    return u.toString();
  } catch {
    return '';
  }
}

const DEFAULT_SAMPLE = 'https://techwithibrahim.tools:443/tools/url-parser?suite=utils&mode=offline#editor';

export default function UrlParserTool() {
  const [rawInput, setRawInput] = useState(DEFAULT_SAMPLE);
  const [state, setState] = useState<ParsedUrlState>(() => parseUrlSafe(DEFAULT_SAMPLE)!);
  const [parseError, setParseError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleRawChange = (val: string) => {
    setRawInput(val);
    const parsed = parseUrlSafe(val);
    if (parsed) {
      setState(parsed);
      setParseError(null);
    } else {
      setParseError('Enter a valid URL starting with http:// or https://');
    }
  };

  const applyStateUpdate = (next: ParsedUrlState) => {
    setState(next);
    const built = buildUrlFromState(next);
    if (built) {
      setRawInput(built);
      setParseError(null);
    }
  };

  const addParam = () => {
    applyStateUpdate({
      ...state,
      params: [...state.params, { id: `param-${Date.now()}`, key: 'key', value: 'value' }],
    });
  };

  const updateParam = (id: string, field: 'key' | 'value', val: string) => {
    applyStateUpdate({
      ...state,
      params: state.params.map((p) => (p.id === id ? { ...p, [field]: val } : p)),
    });
  };

  const removeParam = (id: string) => {
    applyStateUpdate({
      ...state,
      params: state.params.filter((p) => p.id !== id),
    });
  };

  const copyReconstructed = async () => {
    try {
      await navigator.clipboard.writeText(rawInput);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <label htmlFor="url-raw-input" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Link2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Full URL (Live Bidirectional Sync)</span>
          </label>
          <button
            type="button"
            onClick={() => void copyReconstructed()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied URL' : 'Copy URL'}</span>
          </button>
        </div>

        <input
          id="url-raw-input"
          type="text"
          value={rawInput}
          onChange={(e) => handleRawChange(e.target.value)}
          placeholder="https://example.com/path?query=value#hash"
          className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />

        {parseError ? (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{parseError}</p>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">URL Components</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="url-protocol" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Protocol
              </label>
              <input
                id="url-protocol"
                type="text"
                value={state.protocol}
                onChange={(e) => applyStateUpdate({ ...state, protocol: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="url-port" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Port
              </label>
              <input
                id="url-port"
                type="text"
                value={state.port}
                placeholder="(default)"
                onChange={(e) => applyStateUpdate({ ...state, port: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="url-host" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Hostname
            </label>
            <input
              id="url-host"
              type="text"
              value={state.hostname}
              onChange={(e) => applyStateUpdate({ ...state, hostname: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="url-path" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Pathname
            </label>
            <input
              id="url-path"
              type="text"
              value={state.pathname}
              onChange={(e) => applyStateUpdate({ ...state, pathname: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="url-hash" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Hash / Fragment
            </label>
            <input
              id="url-hash"
              type="text"
              value={state.hash}
              placeholder="section-id"
              onChange={(e) => applyStateUpdate({ ...state, hash: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Query Parameters ({state.params.length})
            </h2>
            <button
              type="button"
              onClick={addParam}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Parameter</span>
            </button>
          </div>

          {state.params.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-800">
              No query parameters in this URL. Click "Add Parameter" to append one.
            </p>
          ) : (
            <div className="space-y-2.5">
              {state.params.map((row) => (
                <div key={row.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={row.key}
                    onChange={(e) => updateParam(row.id, 'key', e.target.value)}
                    placeholder="Key"
                    aria-label="Query parameter key"
                    className="w-1/3 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <span className="text-slate-400">=</span>
                  <input
                    type="text"
                    value={row.value}
                    onChange={(e) => updateParam(row.id, 'value', e.target.value)}
                    placeholder="Value"
                    aria-label="Query parameter value"
                    className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => removeParam(row.id)}
                    aria-label="Remove parameter"
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
