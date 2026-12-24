import { Link, useLocation } from 'react-router-dom';
import { ShieldAlert, Store } from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { TOOL_BY_ID } from '../../data/tools';
import { ToolIcon } from '../ToolIcon';

export function QuickDock() {
  const {
    shopModeEnabled,
    pinnedToolIds,
    runPrivacyWipe,
  } = useShop();
  const location = useLocation();

  if (!shopModeEnabled && !location.pathname.startsWith('/shop')) {
    return null;
  }

  return (
    <div
      className="border-b border-indigo-200 bg-indigo-50/90 dark:border-indigo-900/60 dark:bg-indigo-950/40"
      role="region"
      aria-label="Shop Mode Quick Counter Dock"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to="/shop"
            className="mr-1 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Counter Dock</span>
          </Link>

          {pinnedToolIds.slice(0, 8).map((toolId, index) => {
            const tool = TOOL_BY_ID[toolId];
            if (!tool) return null;
            const active = location.pathname === `/tools/${tool.slug}`;
            return (
              <Link
                key={tool.id}
                to={`/tools/${tool.slug}`}
                title={`F${index + 1}: ${tool.title}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-indigo-500 bg-white text-indigo-700 shadow-sm dark:border-indigo-400 dark:bg-slate-900 dark:text-indigo-300'
                    : 'border-indigo-200/80 bg-white/80 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:border-indigo-500'
                }`}
              >
                <kbd className="rounded bg-indigo-100 px-1 py-0.5 text-[10px] font-bold text-indigo-800 dark:bg-indigo-900/70 dark:text-indigo-200">
                  F{index + 1}
                </kbd>
                <ToolIcon name={tool.icon} className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[130px] truncate">{tool.title}</span>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void runPrivacyWipe()}
          title="Clear current customer photos, NIDs, CVs, and session data (Alt+W)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60"
        >
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Privacy Wipe</span>
          <kbd className="rounded bg-rose-200/80 px-1 py-0.5 text-[10px] font-bold text-rose-900 dark:bg-rose-900 dark:text-rose-200">
            Alt+W
          </kbd>
        </button>
      </div>
    </div>
  );
}
