import { Link, useLocation } from 'react-router-dom';
import { Home, MessageCircle, Settings, Store, Users, X } from 'lucide-react';
import { getToolsBySuite, TOOL_SUITES, TOOLS } from '../../data/tools';
import { ToolIcon } from '../ToolIcon';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenShopSetup: () => void;
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  onOpenShopSetup,
}: SidebarProps) {
  const location = useLocation();

  const linkClass = (active: boolean) =>
    `flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
      active
        ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
        : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:hover:text-white'
    }`;

  const navContent = (
    <nav className="flex h-full flex-col gap-5 p-4" aria-label="Primary Sidebar">
      <div className="space-y-1">
        <Link to="/" onClick={onCloseMobile} className={linkClass(location.pathname === '/')}>
          <span className="flex items-center gap-2.5">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Dashboard</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              location.pathname === '/'
                ? 'bg-white/20 text-white dark:bg-black/15 dark:text-black'
                : 'bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            {TOOLS.length}
          </span>
        </Link>

        <Link
          to="/customers"
          onClick={onCloseMobile}
          className={linkClass(location.pathname === '/customers')}
        >
          <span className="flex items-center gap-2.5">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Customers &amp; Files</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              location.pathname === '/customers'
                ? 'bg-white/20 text-white dark:bg-black/15 dark:text-black'
                : 'bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            Archive
          </span>
        </Link>

        <Link
          to="/whatsapp"
          onClick={onCloseMobile}
          className={linkClass(location.pathname === '/whatsapp')}
        >
          <span className="flex items-center gap-2.5">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>WhatsApp Hub</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              location.pathname === '/whatsapp'
                ? 'bg-white/20 text-white dark:bg-black/15 dark:text-black'
                : 'bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            AI
          </span>
        </Link>

        <Link
          to="/shop"
          onClick={onCloseMobile}
          className={linkClass(location.pathname === '/shop')}
        >
          <span className="flex items-center gap-2.5">
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>Shop Workstation</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              location.pathname === '/shop'
                ? 'bg-white/20 text-white dark:bg-black/15 dark:text-black'
                : 'bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            F1-F8
          </span>
        </Link>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenShopSetup();
          }}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:hover:text-white"
        >
          <span className="flex items-center gap-2.5">
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>Shop Profile Setup</span>
          </span>
        </button>
      </div>

      <div>
        <div className="px-3 pb-2 text-[11px] font-bold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
          8 Tool Suites
        </div>
        <div className="space-y-1">
          {TOOL_SUITES.map((suite) => {
            const count = getToolsBySuite(suite.id).length;
            const active = location.pathname === `/suite/${suite.id}`;
            return (
              <Link
                key={suite.id}
                to={`/suite/${suite.id}`}
                onClick={onCloseMobile}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                    : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <ToolIcon name={suite.icon} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{suite.title}</span>
                </span>
                <span
                  className={`ml-2 shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    active
                      ? 'bg-white/20 text-white dark:bg-black/15 dark:text-black'
                      : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                  }`}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-auto rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
        <p className="font-semibold text-neutral-950 dark:text-white">
          100% Free &amp; Private
        </p>
        <p className="mt-1 leading-relaxed">
          No credit limits, no daily caps, no ads. Customer files stay on your PC.
        </p>
      </div>
    </nav>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-white lg:block dark:border-neutral-800 dark:bg-black">
        {navContent}
      </aside>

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
          <div className="relative z-10 flex h-full w-72 flex-col border-r border-neutral-800 bg-white shadow-2xl dark:bg-black">
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
              <span className="text-sm font-bold text-neutral-950 dark:text-white">
                Tech With Ibrahim Tools
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}
