import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white px-4 py-6 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Tech With Ibrahim Tools
          </span>{' '}
          — 100% Free Personal Brand Utility Suite. Zero ads, zero credit limits, zero daily caps.
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            All 71 Tools
          </Link>
          <Link to="/shop" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Shop Mode & Offline Pack
          </Link>
          <span>Offline-First PWA</span>
        </div>
      </div>
    </footer>
  );
}
