import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ConnectivityBadge } from '../components/ConnectivityBadge';
import { ToolIcon } from '../components/ToolIcon';
import { getToolsBySuite, SUITE_BY_ID } from '../data/tools';
import type { ToolSuiteId } from '../types/tool';

export function SuitePage() {
  const { suiteId } = useParams<{ suiteId: string }>();
  const suite = suiteId ? SUITE_BY_ID[suiteId as ToolSuiteId] : undefined;

  if (!suite) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Suite Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            The requested tool suite does not exist.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to All Tools</span>
          </Link>
        </div>
    );
  }

  const tools = getToolsBySuite(suite.id);

  return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <ToolIcon name={suite.icon} className="h-6 w-6" />
            </div>
            <div>
              <Link
                to="/"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>All Suites</span>
              </Link>
              <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {suite.title}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                {suite.description}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            {tools.length} Tools
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <Link
              key={tool.id}
              to={`/tools/${tool.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <ToolIcon name={tool.icon} className="h-5 w-5" />
                  </div>
                  <ConnectivityBadge
                    mode={tool.executionMode}
                    requiresWasmPack={tool.requiresWasmPack}
                  />
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                  {tool.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {tool.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-end text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <span>Launch Tool</span>
                <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </div>
  );
}
