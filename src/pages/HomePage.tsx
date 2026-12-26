import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FolderOpen,
  MessageCircle,
  Pin,
  Printer,
  Search,
  Settings,
  Store,
  Users,
} from 'lucide-react';
import { ConnectivityBadge } from '../components/ConnectivityBadge';
import { ToolIcon } from '../components/ToolIcon';
import { useCustomer } from '../context/CustomerContext';
import { useShop } from '../context/ShopContext';
import { getToolsBySuite, SUITE_BY_ID, TOOL_BY_ID, TOOL_SUITES, TOOLS } from '../data/tools';
import { isDesktopApp } from '../lib/desktop';
import type { ToolSuiteId } from '../types/tool';

type ModeFilter = 'all' | 'offline' | 'online';

const PRIORITY_TOOL_IDS = [
  'photo-print-sheet',
  'id-print-studio',
  'govt-job-pack',
  'toner-saver-enhancer',
  'shop-cash-memo',
  'cv-maker',
  'pdf-merger',
  'unicode-bijoy',
];

function formatBytes(bytes = 0): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HomePage() {
  const [selectedSuite, setSelectedSuite] = useState<'all' | ToolSuiteId>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [filterText, setFilterText] = useState('');
  const { pinnedToolIds, pinToolToSlot, unpinTool, branding } = useShop();
  const { workspace, customers, activeCustomer, openPath } = useCustomer();

  const offlineCapableCount = useMemo(
    () => TOOLS.filter((t) => t.executionMode !== 'online').length,
    [],
  );
  const onlineCount = useMemo(
    () => TOOLS.filter((t) => t.executionMode === 'online').length,
    [],
  );

  const priorityTools = useMemo(
    () => PRIORITY_TOOL_IDS.map((id) => TOOL_BY_ID[id]).filter(Boolean),
    [],
  );

  const totalPrints = useMemo(
    () => customers.reduce((sum, c) => sum + c.printCount, 0),
    [customers],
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
    <div className="space-y-6">
      {/* Compact Monochrome Command Header */}
      <section className="rounded-3xl border border-neutral-300 bg-neutral-950 p-6 text-white shadow-sm sm:p-7 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold tracking-widest text-neutral-400 uppercase">
              Shop Command Center · {offlineCapableCount} Offline · {onlineCount} Online
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {branding.shopName || 'Tech With Ibrahim Tools'}
            </h1>
            <p className="text-xs text-neutral-300 sm:text-sm">
              {branding.address || 'Fast offline-first workstation for computer, photocopy & studio shops.'}
              {branding.phone ? ` · ${branding.phone}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/customers"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-black transition hover:bg-neutral-200"
            >
              <Users className="h-4 w-4" />
              <span>Customers &amp; Prints</span>
            </Link>
            <Link
              to="/whatsapp"
              className="inline-flex items-center gap-2 rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp Hub</span>
            </Link>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
            >
              <Settings className="h-4 w-4" />
              <span>Shop Profile</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Priority Urgent Daily Tasks Grid */}
      <section aria-label="Urgent Daily Shop Tasks" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-white">
              Urgent Daily Tasks
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              One-click access to the most-used studio, print, and customer tools.
            </p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 underline underline-offset-4 hover:text-neutral-600 dark:text-white dark:hover:text-neutral-300"
          >
            <Store className="h-3.5 w-3.5" />
            Customize F1-F8
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {priorityTools.map((tool) => (
            <Link
              key={tool.id}
              to={`/tools/${tool.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-neutral-300 bg-white p-4 transition hover:border-neutral-950 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-950 text-white transition group-hover:scale-105 dark:bg-white dark:text-black">
                  <ToolIcon name={tool.icon} className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4 w-4 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-neutral-950 dark:group-hover:text-white" />
              </div>
              <div className="mt-3">
                <h3 className="text-sm font-bold text-neutral-950 dark:text-white">
                  {tool.title}
                </h3>
                <p className="mt-0.5 line-clamp-1 text-xs text-neutral-600 dark:text-neutral-400">
                  {tool.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Quick Activity & Status Strip */}
      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
              Active Customer
            </span>
            <Users className="h-4 w-4 text-neutral-500" />
          </div>
          <p className="mt-2 truncate text-base font-bold text-neutral-950 dark:text-white">
            {activeCustomer ? activeCustomer.name : 'Walk-In General'}
          </p>
          <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
            {activeCustomer
              ? `${activeCustomer.phone || 'No phone'} · ${activeCustomer.printCount} prints`
              : 'Select a customer above to auto-save every print.'}
          </p>
          <div className="mt-3 flex gap-2">
            <Link
              to="/customers"
              className="rounded-lg bg-neutral-950 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            >
              Open Archive
            </Link>
            {isDesktopApp() && workspace ? (
              <button
                type="button"
                onClick={() => void openPath(workspace.workspacePath)}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-900"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Folder
              </button>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
              Archive Summary
            </span>
            <Printer className="h-4 w-4 text-neutral-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-neutral-950 dark:text-white">
            {customers.length} <span className="text-sm font-medium text-neutral-500">customers</span>
          </p>
          <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
            {totalPrints} saved prints · {formatBytes(workspace?.totalBytes ?? 0)} on disk
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
              WhatsApp Automation
            </span>
            <MessageCircle className="h-4 w-4 text-neutral-500" />
          </div>
          <p className="mt-2 text-base font-bold text-neutral-950 dark:text-white">
            Separate Optional Module
          </p>
          <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
            Link via QR or Pairing Code to auto-save customer files &amp; detect print orders.
          </p>
          <Link
            to="/whatsapp"
            className="mt-3 inline-flex items-center gap-1 rounded-lg border border-neutral-950 px-3 py-1.5 text-[11px] font-semibold text-neutral-950 hover:bg-neutral-950 hover:text-white dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-black"
          >
            Open WhatsApp Hub
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      {/* All 71 Tools Directory */}
      <section aria-label="All Tools Directory" className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter all 71 tools..."
                className="w-full rounded-xl border border-neutral-300 bg-neutral-50 py-2 pr-3 pl-9 text-sm text-neutral-950 placeholder-neutral-500 focus:border-neutral-950 focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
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
                      ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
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
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300'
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
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300'
                }`}
              >
                {s.title} ({getToolsBySuite(s.id).length})
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => {
            const isPinned = pinnedToolIds.includes(tool.id);
            const pinIdx = pinnedToolIds.indexOf(tool.id);
            return (
              <article
                key={tool.id}
                data-tool-id={tool.id}
                className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-100 text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white">
                      <ToolIcon name={tool.icon} className="h-4 w-4" />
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
                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                            : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-950 dark:hover:bg-neutral-800 dark:hover:text-white'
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

                  <Link to={`/tools/${tool.slug}`} className="group mt-3 block">
                    <h3 className="text-sm font-bold text-neutral-950 dark:text-white">
                      {tool.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {tool.description}
                    </p>
                  </Link>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 dark:border-neutral-900">
                  <Link
                    to={`/suite/${tool.suite}`}
                    className="text-[11px] font-medium text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                  >
                    {SUITE_BY_ID[tool.suite]?.title}
                  </Link>
                  <Link
                    to={`/tools/${tool.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-950 hover:underline dark:text-white"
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
