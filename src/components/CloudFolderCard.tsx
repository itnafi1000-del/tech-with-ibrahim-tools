import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface CloudFolderCardProps {
  title: string;
  subtitle: string;
  to: string;
  featured?: boolean;
  icon: ReactNode;
  badges?: string[];
  extraCount?: number;
}

export function CloudFolderCard({
  title,
  subtitle,
  to,
  featured = false,
  icon,
  badges = [],
  extraCount = 0,
}: CloudFolderCardProps) {
  return (
    <Link to={to} className="group relative block pt-3.5 focus:outline-none">
      {/* Top 3D folder tab */}
      <div
        className={`absolute top-0 left-0 h-5 w-24 rounded-t-xl transition ${
          featured
            ? 'bg-indigo-500/80 dark:bg-indigo-500/70'
            : 'border-x border-t border-slate-200 bg-slate-100 dark:border-white/[0.08] dark:bg-[#191926]'
        }`}
        aria-hidden="true"
      />
      {/* Stacked inner paper peek */}
      <div
        className={`pointer-events-none absolute top-1.5 right-4 h-3 w-20 rounded-t-lg transition-transform duration-200 group-hover:-translate-y-0.5 ${
          featured
            ? 'bg-violet-300/45'
            : 'bg-indigo-500/20 dark:bg-indigo-400/25'
        }`}
        aria-hidden="true"
      />

      <div
        className={`relative flex h-full min-h-[126px] flex-col justify-between rounded-2xl rounded-tl-none p-4 transition duration-200 group-hover:-translate-y-0.5 ${
          featured
            ? 'cloud-folder-featured text-white'
            : 'cloud-glass-card text-slate-900 hover:border-indigo-400/60 dark:text-slate-100 dark:hover:border-indigo-500/45'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              featured
                ? 'bg-white/15 text-white ring-1 ring-white/25'
                : 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25'
            }`}
          >
            {icon}
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              featured
                ? 'bg-white/15 text-indigo-100'
                : 'bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300'
            }`}
          >
            Open
          </span>
        </div>

        <div className="mt-3">
          <h3
            className={`truncate text-sm font-bold ${
              featured ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            {title}
          </h3>
          <p
            className={`mt-0.5 truncate text-[11px] ${
              featured ? 'text-indigo-100/90' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {subtitle}
          </p>
        </div>

        {badges.length > 0 || extraCount > 0 ? (
          <div className="mt-3 flex items-center justify-end -space-x-1.5">
            {badges.slice(0, 3).map((b, i) => (
              <span
                key={`${b}-${i}`}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold uppercase ring-2 ${
                  featured
                    ? 'bg-white/20 text-white ring-indigo-700'
                    : 'bg-indigo-600/90 text-white ring-white dark:bg-indigo-500/80 dark:ring-[#12121b]'
                }`}
              >
                {b.slice(0, 2)}
              </span>
            ))}
            {extraCount > 0 ? (
              <span className="inline-flex h-6 items-center justify-center rounded-full bg-white px-1.5 text-[9px] font-bold text-slate-900 ring-2 ring-indigo-700 dark:bg-white dark:text-slate-950 dark:ring-[#12121b]">
                +{extraCount}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </Link>
  );
}
