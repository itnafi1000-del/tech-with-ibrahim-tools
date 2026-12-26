import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FolderOpen,
  Globe,
  MessageCircle,
  Pin,
  Printer,
  ScanLine,
  Search,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-react';
import { CloudFolderCard } from '../components/CloudFolderCard';
import { ConnectivityBadge } from '../components/ConnectivityBadge';
import { ToolIcon } from '../components/ToolIcon';
import { useCustomer } from '../context/CustomerContext';
import { useShop } from '../context/ShopContext';
import { getToolsBySuite, SUITE_BY_ID, TOOL_BY_ID, TOOL_SUITES, TOOLS } from '../data/tools';
import {
  desktopListPrintTokens,
  desktopListScannedFiles,
  isDesktopApp,
  type PrintTokenEntry,
  type ScannedFileEntry,
} from '../lib/desktop';
import type { ToolSuiteId } from '../types/tool';

type ModeFilter = 'all' | 'offline' | 'online';
type ActivityTab = 'recent' | 'customers' | 'tools';

const PRIORITY_TOOL_IDS = [
  'photo-print-sheet',
  'id-print-studio',
  'govt-job-pack',
  'toner-saver-enhancer',
];

function formatBytes(bytes = 0): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HomePage() {
  const [selectedSuite, setSelectedSuite] = useState<'all' | ToolSuiteId>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [activityTab, setActivityTab] = useState<ActivityTab>('recent');
  const [filterText, setFilterText] = useState('');
  const { pinnedToolIds, pinToolToSlot, unpinTool, branding } = useShop();
  const { workspace, customers, activeCustomer, openPath } = useCustomer();
  const [recentTokens, setRecentTokens] = useState<PrintTokenEntry[]>([]);
  const [recentScans, setRecentScans] = useState<ScannedFileEntry[]>([]);

  useEffect(() => {
    let alive = true;
    const loadLive = () => {
      void desktopListPrintTokens()
        .then((list) => {
          if (alive) setRecentTokens(list.slice(0, 4));
        })
        .catch(() => {});
      if (isDesktopApp()) {
        void desktopListScannedFiles(4)
          .then((list) => {
            if (alive) setRecentScans(list);
          })
          .catch(() => {});
      }
    };
    loadLive();
    if (!isDesktopApp()) return () => { alive = false; };
    const t = window.setInterval(loadLive, 8000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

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

  const folderItems = useMemo(() => {
    if (customers.length > 0) {
      return customers.slice(0, 4).map((c, idx) => ({
        key: c.id,
        title: c.name,
        subtitle: `${c.fileCount} files, ${formatBytes(c.totalBytes ?? 0)}`,
        to: '/customers',
        featured: idx === 0,
        icon: <Users className="h-4 w-4" />,
        badges: [c.name.slice(0, 2), `${c.printCount}P`],
        extraCount: c.fileCount > 2 ? c.fileCount - 2 : 0,
      }));
    }
    return TOOL_SUITES.slice(0, 4).map((s, idx) => {
      const cnt = getToolsBySuite(s.id).length;
      return {
        key: s.id,
        title: s.title,
        subtitle: `${cnt} offline-first tools`,
        to: `/suite/${s.id}`,
        featured: idx === 0,
        icon: <ToolIcon name={s.icon} className="h-4 w-4" />,
        badges: [s.title.slice(0, 2)],
        extraCount: cnt,
      };
    });
  }, [customers]);

  const displayTitle =
    branding.shopName && branding.shopName !== 'Tech With Ibrahim Studio'
      ? branding.shopName
      : 'Tech With Ibrahim Tools';

  return (
    <div className="space-y-7">
      {/* Breadcrumb + Hero Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Dashboard <span className="mx-1 opacity-50">/</span> Overview{' '}
            <span className="mx-1 opacity-50">/</span> Recent Activity{' '}
            <span className="ml-1.5 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
              {TOOLS.length}
            </span>
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            {displayTitle}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {offlineCapableCount} offline-ready · {onlineCount} online · {customers.length} customer folders · {totalPrints} saved prints
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/print-center"
            className="cloud-glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-sky-700 hover:border-sky-400/50 dark:text-sky-300"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print &amp; Scan</span>
          </Link>
          <Link
            to="/bd-portal"
            className="cloud-glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-amber-700 hover:border-amber-400/50 dark:text-amber-300"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>BD Portal (34)</span>
          </Link>
          <Link
            to="/whatsapp"
            className="cloud-glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-indigo-400/50 dark:text-slate-200"
          >
            <MessageCircle className="h-3.5 w-3.5 text-indigo-500" />
            <span>WhatsApp Hub</span>
          </Link>
          <Link
            to="/security"
            className="cloud-glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:border-emerald-400/50 dark:text-emerald-300"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>AES-256 Vault</span>
          </Link>
          {isDesktopApp() && workspace ? (
            <button
              type="button"
              onClick={() => void openPath(workspace.workspacePath)}
              className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Open Shop Folder</span>
            </button>
          ) : (
            <Link
              to="/customers"
              className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Customer Archive</span>
            </Link>
          )}
        </div>
      </div>

      {/* Live Print Tokens & Scanner Feed Strip */}
      <section className="grid gap-3 md:grid-cols-2" aria-label="Live Shop Feed">
        <div className="cloud-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Ticket className="h-4 w-4 text-indigo-500" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Active Print Tokens ({recentTokens.length})
              </h2>
            </div>
            <Link
              to="/print-center"
              className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
            >
              Open Queue →
            </Link>
          </div>
          {recentTokens.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              No print tokens yet today. Confirmed WhatsApp orders and Quick Prints appear here (token is never printed on customer docs).
            </p>
          ) : (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {recentTokens.map((tok) => (
                <Link
                  key={tok.id}
                  to="/print-center"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-white/[0.05]"
                >
                  <span className="cloud-pill-active rounded-md px-1.5 py-0.5 text-[10px] font-extrabold">
                    {tok.tokenNumber}
                  </span>
                  <span className="max-w-[120px] truncate font-semibold text-slate-900 dark:text-white">
                    {tok.customerName}
                  </span>
                  <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400">
                    {tok.status.replace('_', ' ')}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="cloud-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ScanLine className="h-4 w-4 text-sky-500" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Live Scanner Feed ({recentScans.length})
              </h2>
            </div>
            <Link
              to="/print-center"
              className="text-[11px] font-semibold text-sky-600 hover:underline dark:text-sky-300"
            >
              Scan / View →
            </Link>
          </div>
          {recentScans.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Scans from Toshiba, Epson, Canon, HP, or Brother watched folders appear here automatically.
            </p>
          ) : (
            <div className="mt-2.5 space-y-1.5">
              {recentScans.slice(0, 3).map((scan) => (
                <Link
                  key={scan.fullPath}
                  to="/print-center"
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-white/[0.05]"
                >
                  <span className="truncate font-medium text-slate-900 dark:text-white">
                    {scan.fileName}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                    {scan.folderSource}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 1: Recent & Urgent Studio Tasks (matches "Recent edited" preview cards) */}
      <section aria-label="Urgent Daily Shop Tasks" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent &amp; Urgent Tasks
          </h2>
          <Link
            to="/shop"
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
          >
            Customize F1-F8 Dock
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {priorityTools.map((tool, i) => (
            <Link
              key={tool.id}
              to={`/tools/${tool.slug}`}
              className="cloud-glass-card group overflow-hidden rounded-2xl p-3 transition hover:-translate-y-0.5 hover:border-indigo-400/60 dark:hover:border-indigo-400/45"
            >
              {/* Miniature document preview frame */}
              <div className="relative flex h-20 items-center justify-center rounded-xl border border-slate-200 bg-slate-100/80 p-3 dark:border-white/[0.06] dark:bg-[#0d0d14]">
                <div className="w-full space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${
                        i === 0
                          ? 'bg-indigo-600'
                          : i === 1
                            ? 'bg-violet-500'
                            : i === 2
                              ? 'bg-sky-500'
                              : 'bg-emerald-500'
                      }`}
                    >
                      <ToolIcon name={tool.icon} className="h-3.5 w-3.5" />
                    </span>
                    <div className="flex-1 space-y-1">
                      <div className="h-1.5 w-4/5 rounded-full bg-slate-300 dark:bg-white/15" />
                      <div className="h-1.5 w-3/5 rounded-full bg-slate-200 dark:bg-white/[0.08]" />
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.06]" />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {tool.title}
                  </h3>
                  <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {tool.executionMode === 'online' ? 'Online tool' : 'Offline ready'} · Quick counter
                  </p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-400" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 2: 3D Tabbed Folder Cards (matches "Shared Folders") */}
      <section aria-label="Customer & Suite Folders" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {customers.length > 0 ? 'Customer Folders' : 'Featured Tool Suites'}
          </h2>
          <Link
            to="/customers"
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
          >
            View All Folders
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {folderItems.map((item) => (
            <CloudFolderCard
              key={item.key}
              title={item.title}
              subtitle={item.subtitle}
              to={item.to}
              featured={item.featured}
              icon={item.icon}
              badges={item.badges}
              extraCount={item.extraCount}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Segmented Pill Strip (matches "Recently Opened | Shared Documents | Shared Folders") */}
      <div className="cloud-glass-card inline-flex flex-wrap gap-1 rounded-2xl p-1.5">
        {(
          [
            ['recent', 'All 71 Tools'],
            ['customers', `Customers (${customers.length})`],
            ['tools', activeCustomer ? `Active: ${activeCustomer.name}` : 'Active Walk-In'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActivityTab(id)}
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
              activityTab === id
                ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activityTab === 'customers' ? (
        <section className="cloud-glass-card overflow-hidden rounded-2xl">
          <div className="grid grid-cols-12 border-b border-slate-200 px-4 py-2.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase dark:border-white/[0.07] dark:text-slate-400">
            <div className="col-span-5">Customer Folder</div>
            <div className="col-span-3">Phone</div>
            <div className="col-span-2">Files / Size</div>
            <div className="col-span-2 text-right">Action</div>
          </div>
          {customers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No customer profiles created yet.{' '}
              <Link to="/customers" className="font-semibold text-indigo-500 underline">
                Create your first customer folder
              </Link>
              .
            </div>
          ) : (
            customers.slice(0, 8).map((c) => (
              <div
                key={c.id}
                className="grid grid-cols-12 items-center border-b border-slate-100 px-4 py-3 text-xs last:border-b-0 hover:bg-slate-50 dark:border-white/[0.04] dark:hover:bg-white/[0.03]"
              >
                <div className="col-span-5 flex min-w-0 items-center gap-2.5">
                  <span className="cloud-pill-active flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold uppercase">
                    {c.name.slice(0, 2)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">{c.name}</p>
                    <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {c.printCount} prints archived
                    </p>
                  </div>
                </div>
                <div className="col-span-3 truncate text-slate-600 dark:text-slate-300">
                  {c.phone || '—'}
                </div>
                <div className="col-span-2 text-slate-500 dark:text-slate-400">
                  {c.fileCount} · {formatBytes(c.totalBytes ?? 0)}
                </div>
                <div className="col-span-2 text-right">
                  <Link
                    to="/customers"
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-500/25 dark:text-indigo-300"
                  >
                    <Printer className="h-3 w-3" />
                    Open
                  </Link>
                </div>
              </div>
            ))
          )}
        </section>
      ) : null}

      {/* All 71 Tools Directory (always mounted so search/filters & tests work immediately) */}
      <section aria-label="All Tools Directory" className="space-y-4">
        <div className="cloud-glass-card flex flex-col gap-3 rounded-2xl p-4">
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
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-950 placeholder:text-slate-500 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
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
                      ? 'cloud-pill-active'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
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
                  ? 'cloud-pill-active'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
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
                    ? 'cloud-pill-active'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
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
                className="cloud-glass-card flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-indigo-400/55 dark:hover:border-indigo-400/45"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25">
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
                            ? 'cloud-pill-active'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.08] dark:hover:text-white'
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
                    <h3 className="text-sm font-bold text-slate-950 transition group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">
                      {tool.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {tool.description}
                    </p>
                  </Link>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-white/[0.06]">
                  <Link
                    to={`/suite/${tool.suite}`}
                    className="text-[11px] font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300"
                  >
                    {SUITE_BY_ID[tool.suite]?.title}
                  </Link>
                  <Link
                    to={`/tools/${tool.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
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
