import { Link, useLocation } from 'react-router-dom';
import { Home, MessageCircle, Store, Users, X } from 'lucide-react';
import { getToolsBySuite, TOOL_SUITES, TOOLS } from '../../data/tools';
import { ToolIcon } from '../ToolIcon';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const location = useLocation();

  const navContent = (
    <nav className="flex h-full flex-col gap-5 p-4" aria-label="Primary Sidebar">
      <div className="space-y-1">
        <Link
          to="/"
          onClick={onCloseMobile}
          className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
            location.pathname === '/'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>All Tools</span>
          </span>
          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {TOOLS.length}
          </span>
        </Link>

        <Link
          to="/shop"
          onClick={onCloseMobile}
          className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
            location.pathname === '/shop'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>Shop Workstation</span>
          </span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-900/70 dark:text-indigo-200">
            F1-F8
          </span>
        </Link>

        <Link
          to="/customers"
          onClick={onCloseMobile}
          className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
            location.pathname === '/customers'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Customers &amp; Prints</span>
          </span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-900/70 dark:text-amber-200">
            Archive
          </span>
        </Link>

        <Link
          to="/whatsapp"
          onClick={onCloseMobile}
          className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
            location.pathname === '/whatsapp'
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <MessageCircle className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>WhatsApp Hub</span>
          </span>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/70 dark:text-emerald-200">
            AI
          </span>
        </Link>
      </div>

      <div>
        <div className="px-3 pb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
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
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <ToolIcon name={suite.icon} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{suite.title}</span>
                </span>
                <span className="ml-2 shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
        <p className="font-semibold text-slate-800 dark:text-slate-200">
          100% Free & Private
        </p>
        <p className="mt-1 leading-relaxed">
          No credit limits, no daily caps, and no ads. Files stay inside your browser.
        </p>
      </div>
    </nav>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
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
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full w-72 flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Tech With Ibrahim Tools
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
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
