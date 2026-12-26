import {
  Bot,
  Download,
  Menu,
  Monitor,
  Moon,
  Search,
  Settings,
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
  onOpenShopSetup: () => void;
}

export function Header({
  onOpenSearch,
  onOpenAssistant,
  onToggleSidebar,
  onOpenShopSetup,
}: HeaderProps) {
  const { isOnline, canInstall, isInstalled, promptInstall } = useNetwork();
  const { theme, cycleTheme } = useTheme();
  const { shopModeEnabled, toggleShopMode, branding } = useShop();

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeLabel =
    theme === 'dark' ? 'Night' : theme === 'light' ? 'Light' : 'System';

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-black/95">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-300 text-neutral-800 hover:bg-neutral-100 lg:hidden dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-900"
            aria-label="Toggle navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link to="/" className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}icons/icon.svg`}
              alt=""
              className="h-8 w-8 rounded-xl border border-neutral-200 dark:border-neutral-800"
            />
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-neutral-950 dark:text-white sm:text-base">
                {branding.shopName && branding.shopName !== 'Tech With Ibrahim Studio'
                  ? branding.shopName
                  : 'Tech With Ibrahim Tools'}
              </span>
              <span className="hidden text-[11px] font-medium text-neutral-500 dark:text-neutral-400 sm:block">
                71 Offline-First Tools · Shop OS
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
            aria-label="Open global search"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Search 71 tools...</span>
            <kbd className="hidden rounded border border-neutral-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600 sm:inline dark:border-neutral-700 dark:bg-black dark:text-neutral-300">
              Ctrl+K
            </kbd>
          </button>

          <span
            data-testid="network-status-pill"
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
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
              <Wifi className="h-3 w-3 hidden sm:inline" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3 w-3 hidden sm:inline" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
          </span>

          <button
            type="button"
            onClick={toggleShopMode}
            aria-pressed={shopModeEnabled}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              shopModeEnabled
                ? 'border-neutral-950 bg-neutral-950 text-white hover:bg-neutral-800 dark:border-white dark:bg-white dark:text-black dark:hover:bg-neutral-200'
                : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800'
            }`}
            title="Toggle Shop Mode F1-F8 Counter Dock"
          >
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Shop Mode</span>
          </button>

          <button
            type="button"
            onClick={onOpenShopSetup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            title="Edit Shop Name, Address, Phone & Folder"
            aria-label="Shop Profile Settings"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Shop Setup</span>
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            title="Open Smart Tool Assistant"
            aria-label="Open Smart Tool Assistant"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Assistant</span>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            title={`Theme: ${themeLabel} (click to switch)`}
            aria-label={`Switch theme (current: ${themeLabel})`}
          >
            <ThemeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">{themeLabel}</span>
          </button>

          {isDesktopApp() ? (
            <span className="hidden rounded-xl border border-neutral-900 bg-neutral-950 px-2.5 py-1 text-[11px] font-semibold text-white xl:inline dark:border-neutral-200 dark:bg-white dark:text-black">
              Desktop App
            </span>
          ) : (
            <a
              href="https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-xl bg-neutral-950 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 md:inline-flex dark:bg-white dark:text-black dark:hover:bg-neutral-200"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-950 bg-neutral-950 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:border-white dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          ) : isInstalled && !isDesktopApp() ? (
            <span className="hidden rounded-xl border border-neutral-300 px-2 py-1 text-[11px] font-medium text-neutral-500 xl:inline dark:border-neutral-700 dark:text-neutral-400">
              Installed PWA
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
