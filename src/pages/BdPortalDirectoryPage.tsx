import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  BD_PORTALS,
  BD_PORTAL_CATEGORIES,
  searchBdPortals,
  type BdPortalCategory,
} from '../data/bdPortals';

const FAVS_KEY = 'twi:bd-portal-favorites';

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function categoryIcon(cat: BdPortalCategory) {
  switch (cat) {
    case 'admission':
      return GraduationCap;
    case 'jobs':
      return Briefcase;
    case 'civil':
      return UserCheck;
    case 'fees':
      return CreditCard;
    case 'education':
      return FileText;
  }
}

function categoryAccent(cat: BdPortalCategory): string {
  switch (cat) {
    case 'admission':
      return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
    case 'jobs':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'civil':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'fees':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'education':
      return 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30';
  }
}

export function BdPortalDirectoryPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<BdPortalCategory | 'all'>('all');
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());

  const toggleFav = (slug: string) => {
    setFavorites((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        localStorage.setItem(FAVS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const results = useMemo(() => {
    const base = searchBdPortals(query, category);
    if (!showFavOnly) return base;
    return base.filter((p) => favorites.includes(p.slug));
  }, [query, category, showFavOnly, favorites]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: BD_PORTALS.length };
    for (const p of BD_PORTALS) {
      map[p.category] = (map[p.category] ?? 0) + 1;
    }
    return map;
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header Hero */}
      <section className="cloud-glass-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              <Globe className="h-3.5 w-3.5" />
              <span>Bangladesh Shopkeeper Services Hub</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
              BD Services Portal Directory ({BD_PORTALS.length} Sites)
            </h1>
            <p className="max-w-2xl text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              Find admissions, government jobs, e-Passport, NID, BDRIS, EkPay, Land Tax, and
              education board portals in one place. Open any portal guide to see exact requirements,
              photo sizes, copyable customer fields, and save a Customer Portal Pack under their folder.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/print-center"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
            >
              Print &amp; Scan Center
            </Link>
            <button
              type="button"
              onClick={() => setShowFavOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                showFavOnly
                  ? 'cloud-pill-active border-indigo-500'
                  : 'border-slate-300 bg-white text-slate-900 hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.06] dark:text-white'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Pinned ({favorites.length})</span>
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search portals by name or need (e.g. passport, teletalk, vorti, xi, nid, khajna, result, ekpay)..."
            className="w-full rounded-2xl border border-slate-300 bg-white py-3 pr-4 pl-10 text-sm text-slate-950 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#18182a]"
          />
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {BD_PORTAL_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'cloud-pill-active'
                    : 'border border-slate-300 bg-white text-slate-700 hover:border-indigo-400 hover:text-slate-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {counts[cat.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Portal Grid */}
      {results.length === 0 ? (
        <div className="cloud-glass-card rounded-2xl p-10 text-center">
          <Sparkles className="mx-auto h-7 w-7 text-indigo-500" />
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            No matching portals found
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Try clearing the search query or switching to All Portals.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
              setShowFavOnly(false);
            }}
            className="cloud-pill-active mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {results.map((portal) => {
            const Icon = categoryIcon(portal.category);
            const isFav = favorites.includes(portal.slug);
            return (
              <div
                key={portal.slug}
                className="cloud-glass-card flex h-full flex-col justify-between rounded-2xl p-4 transition hover:border-indigo-500/50"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase ${categoryAccent(portal.category)}`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{portal.category}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFav(portal.slug)}
                      title={isFav ? 'Unpin portal' : 'Pin favorite portal'}
                      className={`rounded-lg p-1.5 transition ${
                        isFav
                          ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                          : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <h2 className="mt-3 text-sm font-bold text-slate-950 dark:text-white">
                    {portal.name}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {portal.summary}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.06]">
                      Fee: {portal.feeRange}
                    </span>
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.06]">
                      {portal.requiredDocuments.length} docs required
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-200 pt-3 dark:border-white/[0.08]">
                  <Link
                    to={`/bd-portal/${portal.slug}`}
                    className="cloud-pill-active inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    <span>Open Guide &amp; Pack</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <a
                    href={portal.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Open official website"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white p-2 text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
