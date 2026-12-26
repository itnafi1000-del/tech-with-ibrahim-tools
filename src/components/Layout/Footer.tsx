import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white/70 px-4 py-4 text-xs text-slate-600 dark:border-white/[0.06] dark:bg-[#0b0b12]/70 dark:text-slate-400 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="font-semibold text-slate-900 dark:text-white">
            Tech With Ibrahim Tools v1.3.1
          </span>{' '}
          — Free Shop OS, Offline-First Utility Suite &amp; AES-256 Encrypted Archive.
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/" className="hover:text-indigo-600 dark:hover:text-white">
            Dashboard
          </Link>
          <Link to="/customers" className="hover:text-indigo-600 dark:hover:text-white">
            Customers
          </Link>
          <Link to="/whatsapp" className="hover:text-indigo-600 dark:hover:text-white">
            WhatsApp Hub
          </Link>
          <Link to="/print-center" className="hover:text-indigo-600 dark:hover:text-white">
            Print &amp; Scan
          </Link>
          <Link to="/bd-portal" className="hover:text-indigo-600 dark:hover:text-white">
            BD Portal
          </Link>
          <Link to="/security" className="hover:text-indigo-600 dark:hover:text-white">
            Security Vault
          </Link>
          <Link to="/shop" className="hover:text-indigo-600 dark:hover:text-white">
            Shop Mode
          </Link>
        </div>
      </div>
    </footer>
  );
}
