import { Link, useLocation } from 'react-router-dom';
import { ShieldAlert, Store } from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { TOOL_BY_ID } from '../../data/tools';
import { ToolIcon } from '../ToolIcon';

export function QuickDock() {
  const { shopModeEnabled, pinnedToolIds, runPrivacyWipe } = useShop();
  const location = useLocation();

  if (!shopModeEnabled && !location.pathname.startsWith('/shop')) {
    return null;
  }

  return (
    <div
      className="border-b border-neutral-300 bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950"
      role="region"
      aria-label="Shop Mode Quick Counter Dock"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to="/shop"
            className="mr-1 inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-2.5 py-1 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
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
                    ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-black'
                    : 'border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-white'
                }`}
              >
                <kbd
                  className={`rounded px-1 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white dark:bg-black/15 dark:text-black'
                      : 'bg-neutral-200 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-200'
                  }`}
                >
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-900 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-950 transition hover:bg-neutral-950 hover:text-white dark:border-neutral-400 dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black"
        >
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Privacy Wipe</span>
          <kbd className="rounded bg-neutral-200 px-1 py-0.5 text-[10px] font-bold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-200">
            Alt+W
          </kbd>
        </button>
      </div>
    </div>
  );
}
