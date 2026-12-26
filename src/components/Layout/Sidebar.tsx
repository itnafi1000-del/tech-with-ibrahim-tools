import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Bot,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Globe,
  Home,
  Lock,
  MessageCircle,
  Moon,
  Printer,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';
import { useTheme } from '../../context/ThemeContext';
import { getToolsBySuite, TOOL_SUITES, TOOLS } from '../../data/tools';
import { ToolIcon } from '../ToolIcon';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenShopSetup: () => void;
  onOpenAssistant: () => void;
  updateAvailableVersion?: string | null;
  onOpenUpdate?: () => void;
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  onOpenShopSetup,
  onOpenAssistant,
  updateAvailableVersion,
  onOpenUpdate,
}: SidebarProps) {
  const location = useLocation();
  const { customers } = useCustomer();
  const { resolvedTheme, cycleTheme } = useTheme();
  const [suitesExpanded, setSuitesExpanded] = useState(true);

  const isActive = (path: string) => location.pathname === path;

  const railBtn = (active: boolean) =>
    `flex h-10 w-10 items-center justify-center rounded-xl transition ${
      active
        ? 'cloud-pill-active'
        : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white'
    }`;

  const navLinkClass = (active: boolean) =>
    `flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
      active
        ? 'cloud-pill-active'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
    }`;

  const recentCustomerAlerts = customers.slice(0, 2);

  const iconRail = (
    <div
      className="cloud-rail-surface pane-scroll hidden h-full w-14 shrink-0 overflow-x-hidden overflow-y-auto overscroll-contain border-r border-slate-200 lg:block dark:border-white/[0.06]"
      aria-label="Quick Icon Rail"
    >
      <div className="flex min-h-full flex-col items-center justify-between gap-4 py-3">
      <div className="flex flex-col items-center gap-2">
        <Link
          to="/"
          title="Tech With Ibrahim Tools"
          className="cloud-pill-active mb-2 flex h-10 w-10 items-center justify-center rounded-2xl"
        >
          <img
            src={`${import.meta.env.BASE_URL}icons/icon.svg`}
            alt=""
            className="h-6 w-6 rounded-lg"
          />
        </Link>

        <Link to="/" title="Dashboard" className={railBtn(isActive('/'))}>
          <Home className="h-4 w-4" />
        </Link>
        <Link to="/customers" title="Customers & Files" className={railBtn(isActive('/customers'))}>
          <Users className="h-4 w-4" />
        </Link>
        <Link to="/whatsapp" title="WhatsApp Hub" className={railBtn(isActive('/whatsapp'))}>
          <MessageCircle className="h-4 w-4" />
        </Link>
        <Link to="/print-center" title="Print & Scan Center" className={railBtn(isActive('/print-center'))}>
          <Printer className="h-4 w-4" />
        </Link>
        <Link to="/bd-portal" title="BD Services Portal" className={railBtn(location.pathname.startsWith('/bd-portal'))}>
          <Globe className="h-4 w-4" />
        </Link>
        <Link to="/security" title="Security Vault (AES-256)" className={railBtn(isActive('/security'))}>
          <ShieldCheck className="h-4 w-4" />
        </Link>
        <Link to="/shop" title="Shop Workstation (F1-F8)" className={railBtn(isActive('/shop'))}>
          <Store className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={onOpenAssistant}
          title="Open Advanced AI Copilot"
          className={railBtn(false)}
        >
          <Bot className="h-4 w-4" />
        </button>
        <Link
          to="/customers"
          title="New Customer Folder"
          className="mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-slate-400 text-slate-500 transition hover:border-indigo-500 hover:text-indigo-500 dark:border-white/20 dark:text-slate-400"
        >
          <FolderPlus className="h-4 w-4" />
        </Link>
      </div>

      <div className="flex flex-col items-center gap-2">
        {updateAvailableVersion && onOpenUpdate ? (
          <button
            type="button"
            onClick={onOpenUpdate}
            title={`Update v${updateAvailableVersion} ready`}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl text-indigo-500 hover:bg-indigo-500/15"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-indigo-500" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onOpenShopSetup}
          title="Shop Profile Setup"
          className={railBtn(false)}
        >
          <Settings className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={cycleTheme}
          title="Switch Light/Dark Theme"
          className={railBtn(false)}
        >
          {resolvedTheme === 'dark' ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
        </button>
        <Link to="/security" title="Vault Lock Status" className={railBtn(false)}>
          <Lock className="h-4 w-4" />
        </Link>
      </div>
      </div>
    </div>
  );

  const treeDrawerContent = (
    <nav className="flex min-h-full flex-col gap-4 p-4" aria-label="Primary Sidebar">
      <div className="flex items-center justify-between px-1">
        <span className="text-sm font-bold tracking-tight text-slate-950 dark:text-white">
          Dashboard
        </span>
        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
          v1.3.3
        </span>
      </div>

      <div className="space-y-1">
        <Link to="/" onClick={onCloseMobile} className={navLinkClass(isActive('/'))}>
          <span className="flex items-center gap-2.5">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Overview</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isActive('/')
                ? 'bg-white/20 text-white'
                : 'bg-slate-200 text-slate-700 dark:bg-white/[0.08] dark:text-slate-300'
            }`}
          >
            {TOOLS.length}
          </span>
        </Link>

        {/* Tree-connected workspace routes */}
        <div className="ml-3 space-y-1 border-l border-slate-300 pl-3 dark:border-white/10">
          <Link
            to="/customers"
            onClick={onCloseMobile}
            className={navLinkClass(isActive('/customers'))}
          >
            <span className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Customer Folders</span>
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                isActive('/customers')
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200 text-slate-700 dark:bg-white/[0.08] dark:text-slate-300'
              }`}
            >
              {customers.length}
            </span>
          </Link>

          <Link
            to="/whatsapp"
            onClick={onCloseMobile}
            className={navLinkClass(isActive('/whatsapp'))}
          >
            <span className="flex items-center gap-2">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp Hub</span>
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                isActive('/whatsapp')
                  ? 'bg-white/20 text-white'
                  : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
              }`}
            >
              AI
            </span>
          </Link>

          <Link
            to="/print-center"
            onClick={onCloseMobile}
            className={navLinkClass(isActive('/print-center'))}
          >
            <span className="flex items-center gap-2">
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print &amp; Scan Center</span>
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                isActive('/print-center')
                  ? 'bg-white/20 text-white'
                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
              }`}
            >
              NEW
            </span>
          </Link>

          <Link
            to="/bd-portal"
            onClick={onCloseMobile}
            className={navLinkClass(location.pathname.startsWith('/bd-portal'))}
          >
            <span className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>BD Services Portal</span>
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                location.pathname.startsWith('/bd-portal')
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              34
            </span>
          </Link>

          <Link
            to="/security"
            onClick={onCloseMobile}
            className={navLinkClass(isActive('/security'))}
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Security Vault</span>
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                isActive('/security')
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              E2E
            </span>
          </Link>

          <Link
            to="/shop"
            onClick={onCloseMobile}
            className={navLinkClass(isActive('/shop'))}
          >
            <span className="flex items-center gap-2">
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Shop Mode</span>
            </span>
            <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 dark:bg-white/[0.08] dark:text-slate-300">
              F1-F8
            </span>
          </Link>
        </div>
      </div>

      {/* Expandable 8 Tool Suites Tree */}
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setSuitesExpanded((v) => !v)}
          className="flex w-full items-center justify-between px-1 py-1 text-[11px] font-bold tracking-wider text-slate-500 uppercase hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <span>8 Tool Suites</span>
          {suitesExpanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>

        {suitesExpanded ? (
          <div className="ml-2.5 space-y-0.5 border-l border-slate-300 pl-2.5 dark:border-white/10">
            {TOOL_SUITES.map((suite) => {
              const count = getToolsBySuite(suite.id).length;
              const active = location.pathname === `/suite/${suite.id}`;
              return (
                <Link
                  key={suite.id}
                  to={`/suite/${suite.id}`}
                  onClick={onCloseMobile}
                  className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                    active
                      ? 'cloud-pill-active'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <ToolIcon name={suite.icon} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{suite.title}</span>
                  </span>
                  <span
                    className={`ml-1.5 shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 text-slate-600 dark:bg-white/[0.07] dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Dashed + New Customer Folder button (matches reference CTA) */}
      <Link
        to="/customers"
        onClick={onCloseMobile}
        className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400/80 bg-white/50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-white/20 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:border-indigo-400 dark:hover:text-white"
      >
        <FolderPlus className="h-3.5 w-3.5" />
        <span>New Customer Folder</span>
      </Link>

      {/* Bottom NOTIFICATIONS feed cards */}
      <div className="mt-auto space-y-2 pt-2">
        <div className="flex items-center gap-2 px-1">
          <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase dark:text-slate-400">
            Notifications
          </span>
          <span className="cloud-pill-active inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] font-bold">
            {(updateAvailableVersion ? 1 : 0) + Math.max(1, recentCustomerAlerts.length)}
          </span>
        </div>

        {updateAvailableVersion && onOpenUpdate ? (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenUpdate();
            }}
            className="w-full rounded-xl border border-indigo-400/40 bg-indigo-50 p-2.5 text-left transition hover:bg-indigo-100 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/20"
          >
            <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-200">
              Update v{updateAvailableVersion} Available
            </p>
            <p className="mt-0.5 text-[10px] text-indigo-600/90 dark:text-indigo-300/90">
              Click to review &amp; allow automatic download.
            </p>
          </button>
        ) : null}

        {recentCustomerAlerts.length > 0 ? (
          recentCustomerAlerts.map((c) => (
            <Link
              key={c.id}
              to="/customers"
              onClick={onCloseMobile}
              className="block rounded-xl border border-slate-200 bg-white/80 p-2.5 transition hover:border-indigo-400/50 dark:border-white/[0.08] dark:bg-white/[0.04] dark:hover:border-indigo-400/40"
            >
              <div className="flex items-center gap-2">
                <span className="cloud-pill-active flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold uppercase">
                  {c.name.slice(0, 2)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-slate-900 dark:text-white">
                    {c.name}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {c.printCount} prints · {c.fileCount} files archived
                  </p>
                </div>
              </div>
            </Link>
          ))
        ) : (
          <Link
            to="/whatsapp"
            onClick={onCloseMobile}
            className="block rounded-xl border border-slate-200 bg-white/80 p-2.5 transition hover:border-indigo-400/50 dark:border-white/[0.08] dark:bg-white/[0.04]"
          >
            <div className="flex items-center gap-2">
              <span className="cloud-pill-active flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold">
                WA
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-900 dark:text-white">
                  WhatsApp Hub Ready
                </p>
                <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                  Link QR, Meta Cloud API, or Webhooks
                </p>
              </div>
            </div>
          </Link>
        )}
      </div>
    </nav>
  );

  return (
    <>
      <div className="hidden h-full shrink-0 lg:flex">
        {iconRail}
        <aside className="cloud-sidebar-glow pane-scroll h-full w-60 shrink-0 overflow-x-hidden overflow-y-auto overscroll-contain border-r border-slate-200 dark:border-white/[0.06]">
          {treeDrawerContent}
        </aside>
      </div>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="cloud-sidebar-glow relative z-10 flex h-full w-72 flex-col border-r border-slate-200 shadow-2xl dark:border-white/10">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
              <span className="text-sm font-bold text-slate-950 dark:text-white">
                Tech With Ibrahim Tools
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-white/10"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{treeDrawerContent}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}
