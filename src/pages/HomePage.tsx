import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pin, Search, ShieldCheck, Store } from 'lucide-react';
import { ConnectivityBadge } from '../components/ConnectivityBadge';
import { ToolIcon } from '../components/ToolIcon';
import { useShop } from '../context/ShopContext';
import { getToolsBySuite, SUITE_BY_ID, TOOL_SUITES, TOOLS } from '../data/tools';
import type { ToolSuiteId } from '../types/tool';

type ModeFilter = 'all' | 'offline' | 'online';

export function HomePage() {
  const [selectedSuite, setSelectedSuite] = useState<'all' | ToolSuiteId>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [filterText, setFilterText] = useState('');
  const { pinnedToolIds, pinToolToSlot, unpinTool } = useShop();

  const offlineCapableCount = useMemo(
    () => TOOLS.filter((t) => t.executionMode !== 'online').length,
    [],
  );
  const onlineCount = useMemo(
    () => TOOLS.filter((t) => t.executionMode === 'online').length,
    [],
  );

  const filteredTools = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      if (selectedSuite !== 'all' && tool.suite !== selectedSuite) return false;
      if (modeFilter === 'offline' && tool.executionMode === 'online') return false;
      if (modeFilter === 'online' && tool.executionMode !== 'online') return false;
      if (!q) return true;
      const hay = `${tool.title} ${tool.description} ${tool.id} ${tool.keywords.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [selectedSuite, modeFilter, filterText]);

  return (
      <div className="space-y-8">
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-6 text-white shadow-lg sm:p-8 dark:border-slate-800">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>100% Free Personal Brand Suite — Zero Ads, Zero Caps</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
              Tech With Ibrahim Tools
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              All 71 studio, PDF, image, Bangla, document, Bangladesh utility, and developer tools in one offline-first PWA. {offlineCapableCount} tools run directly inside your browser without uploading customer files, alongside {onlineCount} live network utilities.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-400"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
                <span>Open Shop Mode Workstation</span>
              </Link>
              <Link
                to="/suite/studio"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-800"
              >
                <span>Explore Studio Suite</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section aria-label="Tool Suites Overview" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              8 Specialized Tool Suites
            </h2>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {TOOLS.length} Total Tools
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TOOL_SUITES.map((suite) => {
              const count = getToolsBySuite(suite.id).length;
              return (
                <Link
                  key={suite.id}
                  to={`/suite/${suite.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                        <ToolIcon name={suite.icon} className="h-5 w-5" />
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {count} tools
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                      {suite.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {suite.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section aria-label="All Tools Directory" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter tools on this page..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `All (${TOOLS.length})`],
                    ['offline', `Offline Ready (${offlineCapableCount})`],
                    ['online', `Online Required (${onlineCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setModeFilter(key)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      modeFilter === key
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSuite('all')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  selectedSuite === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                All Suites
              </button>
              {TOOL_SUITES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSuite(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    selectedSuite === s.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => {
              const isPinned = pinnedToolIds.includes(tool.id);
              const pinIdx = pinnedToolIds.indexOf(tool.id);
              return (
                <article
                  key={tool.id}
                  data-tool-id={tool.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                        <ToolIcon name={tool.icon} className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ConnectivityBadge
                          mode={tool.executionMode}
                          requiresWasmPack={tool.requiresWasmPack}
                          compact
                        />
                        <button
                          type="button"
                          onClick={() =>
                            isPinned ? unpinTool(tool.id) : pinToolToSlot(tool.id)
                          }
                          title={
                            isPinned
                              ? `Pinned to F${pinIdx + 1} (click to unpin)`
                              : 'Pin to Shop Mode Quick Dock'
                          }
                          className={`rounded-lg p-1.5 text-xs transition ${
                            isPinned
                              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                          }`}
                          aria-label={
                            isPinned
                              ? `Unpin ${tool.title}`
                              : `Pin ${tool.title} to Quick Dock`
                          }
                        >
                          <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <Link to={`/tools/${tool.slug}`} className="mt-3 block group">
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                        {tool.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {tool.description}
                      </p>
                    </Link>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <Link
                      to={`/suite/${tool.suite}`}
                      className="text-[11px] font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400"
                    >
                      {SUITE_BY_ID[tool.suite]?.title}
                    </Link>
                    <Link
                      to={`/tools/${tool.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
  );
}
