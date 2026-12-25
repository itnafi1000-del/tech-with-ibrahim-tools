import {
  Bot,
  Download,
  Menu,
  Monitor,
  Moon,
  Search,
  Store,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNetwork } from '../../context/NetworkContext';
import { useShop } from '../../context/ShopContext';
import { useTheme } from '../../context/ThemeContext';
import { isDesktopApp } from '../../lib/desktop';

interface HeaderProps {
  onOpenSearch: () => void;
  onOpenAssistant: () => void;
  onToggleSidebar: () => void;
}

export function Header({
  onOpenSearch,
  onOpenAssistant,
  onToggleSidebar,
}: HeaderProps) {
  const { isOnline, canInstall, isInstalled, promptInstall } = useNetwork();
  const { theme, cycleTheme } = useTheme();
  const { shopModeEnabled, toggleShopMode } = useShop();

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeLabel =
    theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'System';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Toggle navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link to="/" className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}icons/icon.svg`}
              alt=""
              className="h-8 w-8 rounded-xl shadow-sm"
            />
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
                Tech With Ibrahim Tools
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:block">
                71 Free Offline-First Tools
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-400 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:text-white"
            aria-label="Open global search"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Search 71 tools...</span>
            <kbd className="hidden rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 shadow-xs sm:inline dark:bg-slate-700 dark:text-slate-300">
              Ctrl+K
            </kbd>
          </button>

          <span
            data-testid="network-status-pill"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
              isOnline
                ? 'border-emerald-300/70 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
            }`}
            title={
              isOnline
                ? 'Connected to internet'
                : 'Offline mode active — offline-ready tools continue working normally'
            }
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </span>

          <button
            type="button"
            onClick={toggleShopMode}
            aria-pressed={shopModeEnabled}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              shopModeEnabled
                ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
            title="Toggle Shop Mode F1-F8 Counter Dock"
          >
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Shop Mode</span>
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Open Smart Tool Assistant"
            aria-label="Open Smart Tool Assistant"
          >
            <Bot className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            <span className="hidden lg:inline">Assistant</span>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title={`Theme: ${themeLabel} (click to switch)`}
            aria-label={`Switch theme (current: ${themeLabel})`}
          >
            <ThemeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">{themeLabel}</span>
          </button>

          {isDesktopApp() ? (
            <span className="hidden rounded-xl border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 xl:inline dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
              Desktop App
            </span>
          ) : (
            <a
              href="https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 md:inline-flex dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
              title="Download 1-Click Windows Desktop App (.exe)"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Windows App</span>
            </a>
          )}

          {canInstall && !isDesktopApp() ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          ) : isInstalled && !isDesktopApp() ? (
            <span className="hidden rounded-xl border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-500 xl:inline dark:border-slate-700 dark:text-slate-400">
              Installed PWA
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
