import {
  Bot,
  Download,
  Globe,
  HardDrive,
  Menu,
  Monitor,
  Moon,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useCustomer } from '../../context/CustomerContext';
import { useNetwork } from '../../context/NetworkContext';
import { useShop } from '../../context/ShopContext';
import { useTheme } from '../../context/ThemeContext';
import { isDesktopApp } from '../../lib/desktop';

interface HeaderProps {
  onOpenSearch: () => void;
  onOpenAssistant: () => void;
  onToggleSidebar: () => void;
  onOpenShopSetup: () => void;
  updateAvailableVersion?: string | null;
  onOpenUpdate?: () => void;
}

function formatStorage(bytes = 0): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function Header({
  onOpenSearch,
  onOpenAssistant,
  onToggleSidebar,
  onOpenShopSetup,
  updateAvailableVersion,
  onOpenUpdate,
}: HeaderProps) {
  const { isOnline, canInstall, isInstalled, promptInstall } = useNetwork();
  const { theme, cycleTheme } = useTheme();
  const { shopModeEnabled, toggleShopMode } = useShop();
  const { workspace } = useCustomer();
  const location = useLocation();
  const onBdPortal = location.pathname.startsWith('/bd-portal');
  const onPrintCenter = location.pathname.startsWith('/print-center');

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeLabel =
    theme === 'dark' ? 'Night' : theme === 'light' ? 'Light' : 'System';

  const usedBytes = workspace?.totalBytes ?? 0;
  const quotaBytes = 500 * 1024 * 1024; // 500 MB soft gauge display
  const pct = Math.min(100, Math.max(4, Math.round((usedBytes / quotaBytes) * 100)));

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#0b0b12]/90">
      <div className="flex h-16 items-center justify-between gap-2 px-4 sm:px-6">
        {/* Left: mobile menu + Cloud UI storage gauge */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 text-slate-800 hover:bg-slate-100 lg:hidden dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
            aria-label="Toggle navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link
            to="/customers"
            className="hidden items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 sm:flex dark:border-white/[0.08] dark:bg-white/[0.03]"
            title="Local Shop Archive Storage"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <HardDrive className="h-3.5 w-3.5" />
            </div>
            <div className="w-36 md:w-44">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-slate-900 dark:text-white">Shop Storage</span>
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  {formatStorage(usedBytes)} / local
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div className="cloud-progress-fill h-full rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </Link>
        </div>

        {/* Right: compact utility controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-indigo-400 dark:hover:text-white"
            aria-label="Open global search"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Search 71 tools...</span>
            <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 sm:inline dark:border-white/10 dark:bg-black/40 dark:text-slate-300">
              Ctrl+K
            </kbd>
          </button>

          <span
            data-testid="network-status-pill"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-100"
            title={
              isOnline
                ? 'Connected to internet'
                : 'Offline mode active — offline-ready tools continue working normally'
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}
              aria-hidden="true"
            />
            {isOnline ? (
              <Wifi className="hidden h-3 w-3 sm:inline" aria-hidden="true" />
            ) : (
              <WifiOff className="hidden h-3 w-3 sm:inline" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
          </span>

          {updateAvailableVersion && onOpenUpdate ? (
            <button
              type="button"
              onClick={onOpenUpdate}
              className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold"
              title="Download new app release"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">v{updateAvailableVersion}</span>
            </button>
          ) : null}

          <Link
            to="/bd-portal"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              onBdPortal
                ? 'cloud-pill-active border-transparent'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-200'
            }`}
            title="All Bangladesh Websites & Application Guides"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>BD Websites</span>
          </Link>

          <Link
            to="/print-center"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              onPrintCenter
                ? 'cloud-pill-active border-transparent'
                : 'border-sky-500/35 bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:text-sky-200'
            }`}
            title="Print Tokens, Live Scanner & Drivers"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Print &amp; Scan</span>
          </Link>

          <Link
            to="/security"
            className="hidden items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 md:inline-flex dark:text-emerald-300"
            title="AES-256-GCM Encrypted Vault"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">E2E Vault</span>
          </Link>

          <button
            type="button"
            onClick={toggleShopMode}
            aria-pressed={shopModeEnabled}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              shopModeEnabled
                ? 'cloud-pill-active border-transparent'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.1]'
            }`}
            title="Toggle Shop Mode F1-F8 Counter Dock"
          >
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Shop Mode</span>
          </button>

          <button
            type="button"
            onClick={onOpenShopSetup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.1]"
            title="Edit Shop Name, Address, Phone & Folder"
            aria-label="Shop Profile Settings"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Shop Setup</span>
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25"
            title="Open Smart Tool Assistant"
            aria-label="Open Smart Tool Assistant"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Assistant</span>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.1]"
            title={`Theme: ${themeLabel} (click to switch)`}
            aria-label={`Switch theme (current: ${themeLabel})`}
          >
            <ThemeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">{themeLabel}</span>
          </button>

          {!isDesktopApp() ? (
            <a
              href="https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="cloud-pill-active hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold md:inline-flex"
              title="Download 1-Click Windows Desktop App (.exe)"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Windows App</span>
            </a>
          ) : null}

          {canInstall && !isDesktopApp() ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          ) : isInstalled && !isDesktopApp() ? (
            <span className="hidden rounded-xl border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-500 xl:inline dark:border-white/10 dark:text-slate-400">
              Installed PWA
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
