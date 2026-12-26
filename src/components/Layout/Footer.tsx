import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-neutral-200 bg-white px-4 py-5 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-black dark:text-neutral-400 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="font-semibold text-neutral-950 dark:text-white">
            Tech With Ibrahim Tools
          </span>{' '}
          — 100% Free Shop OS &amp; Offline-First Utility Suite. Zero ads, zero limits.
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/" className="hover:text-neutral-950 dark:hover:text-white">
            Dashboard
          </Link>
          <Link to="/customers" className="hover:text-neutral-950 dark:hover:text-white">
            Customers
          </Link>
          <Link to="/whatsapp" className="hover:text-neutral-950 dark:hover:text-white">
            WhatsApp Hub
          </Link>
          <Link to="/shop" className="hover:text-neutral-950 dark:hover:text-white">
            Shop Mode
          </Link>
        </div>
      </div>
    </footer>
  );
}
