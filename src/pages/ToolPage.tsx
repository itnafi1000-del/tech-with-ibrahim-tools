import { Suspense, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pin, WifiOff } from 'lucide-react';
import { ConnectivityBadge } from '../components/ConnectivityBadge';
import { ToolIcon } from '../components/ToolIcon';
import { useNetwork } from '../context/NetworkContext';
import { useShop } from '../context/ShopContext';
import { SUITE_BY_ID, TOOL_BY_ID } from '../data/tools';
import { getLazyToolComponent, ToolErrorBoundary } from '../lib/tool-loader';

export function ToolPage() {
  const { slug } = useParams<{ slug: string }>();
  const tool = slug ? TOOL_BY_ID[slug] : undefined;
  const { isOnline } = useNetwork();
  const { pinnedToolIds, pinToolToSlot, unpinTool } = useShop();

  const LazyTool = useMemo(() => {
    if (!tool) return null;
    return getLazyToolComponent(tool);
  }, [tool]);

  if (!tool || !LazyTool) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Tool Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            No tool exists with identifier "{slug}".
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to All Tools</span>
          </Link>
        </div>
    );
  }

  const suite = SUITE_BY_ID[tool.suite];
  const isPinned = pinnedToolIds.includes(tool.id);
  const pinSlot = pinnedToolIds.indexOf(tool.id);

  return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <Link to="/" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                All Tools
              </Link>
              <span>/</span>
              <Link
                to={`/suite/${suite.id}`}
                className="hover:text-indigo-600 dark:hover:text-indigo-400"
              >
                {suite.title}
              </Link>
              <span>/</span>
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {tool.title}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <ConnectivityBadge
                mode={tool.executionMode}
                requiresWasmPack={tool.requiresWasmPack}
              />
              <button
                type="button"
                onClick={() =>
                  isPinned ? unpinTool(tool.id) : pinToolToSlot(tool.id)
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                  isPinned
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Pin className="h-3 w-3" aria-hidden="true" />
                <span>
                  {isPinned ? `Pinned (F${pinSlot + 1})` : 'Pin to Counter'}
                </span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <ToolIcon name={tool.icon} className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {tool.title}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {tool.description}
              </p>
            </div>
          </div>
        </div>

        {tool.executionMode === 'online' && !isOnline ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Internet Connection Required</p>
              <p className="mt-0.5 text-xs opacity-90">
                You are currently offline. This tool performs live network lookups and will resume automatically once your internet connection is restored. All 64 offline-ready tools continue working normally.
              </p>
            </div>
          </div>
        ) : (
          <ToolErrorBoundary key={tool.id} toolTitle={tool.title}>
            <Suspense
              fallback={
                <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-col items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                    <span>Loading {tool.title}...</span>
                  </div>
                </div>
              }
            >
              <LazyTool />
            </Suspense>
          </ToolErrorBoundary>
        )}
      </div>
  );
}
