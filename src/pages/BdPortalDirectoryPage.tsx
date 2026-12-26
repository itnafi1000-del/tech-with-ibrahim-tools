import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BD_PORTAL_CATEGORIES,
  deleteCustomBdPortal,
  getAllBdPortals,
  saveCustomBdPortal,
  searchAllBdPortals,
  type BdPortalCategory,
} from '../data/bdPortals';
import { desktopOpenExternalUrl, isDesktopApp } from '../lib/desktop';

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
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [customRevision, setCustomRevision] = useState(0);

  // Add Custom Website form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [cName, setCName] = useState('');
  const [cUrl, setCUrl] = useState('');
  const [cCategory, setCCategory] = useState<BdPortalCategory>('civil');
  const [cFee, setCFee] = useState('');
  const [cPhoto, setCPhoto] = useState('');
  const [cDocs, setCDocs] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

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

  const allPortals = useMemo(() => {
    void customRevision;
    return getAllBdPortals();
  }, [customRevision]);

  const results = useMemo(() => {
    void customRevision;
    const base = searchAllBdPortals(query, category);
    if (!showFavOnly) return base;
    return base.filter((p) => favorites.includes(p.slug));
  }, [query, category, showFavOnly, favorites, customRevision]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: allPortals.length };
    for (const p of allPortals) {
      map[p.category] = (map[p.category] ?? 0) + 1;
    }
    return map;
  }, [allPortals]);

  const handleAddWebsite = (e: FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cUrl.trim()) return;
    const saved = saveCustomBdPortal({
      name: cName.trim(),
      category: cCategory,
      officialUrl: cUrl.trim(),
      feeRange: cFee.trim() || undefined,
      photoSpec: cPhoto.trim() || undefined,
      requiredDocuments: cDocs
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    });
    setCustomRevision((r) => r + 1);
    setCName('');
    setCUrl('');
    setCFee('');
    setCPhoto('');
    setCDocs('');
    setShowAddForm(false);
    setNotice(`Added "${saved.name}" with its own dedicated checklist & staging page.`);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleDeleteCustom = (slug: string, name: string) => {
    if (!window.confirm(`Remove custom website "${name}"?`)) return;
    deleteCustomBdPortal(slug);
    setCustomRevision((r) => r + 1);
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#18182a]';

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header Hero */}
      <section className="cloud-glass-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              <Globe className="h-3.5 w-3.5" />
              <span>All Bangladesh Shopkeeper Websites &amp; Guides</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
              BD Services Portal Directory ({allPortals.length} Sites)
            </h1>
            <p className="max-w-2xl text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              Every website link is listed here with its own dedicated page showing required
              documents, photo/signature specs, 1-click copy customer fields, and Customer Portal
              Staging Packs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Website</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFavOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showFavOnly
                  ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200'
                  : 'border-slate-300 bg-white text-slate-900 hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.06] dark:text-white'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Pinned ({favorites.length})</span>
            </button>
            <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5 dark:border-white/15 dark:bg-white/[0.05]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'cards'
                    ? 'cloud-pill-active'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'list'
                    ? 'cloud-pill-active'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>All Links List</span>
              </button>
            </div>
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

      {notice ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* Add Custom Website Form */}
      {showAddForm ? (
        <form onSubmit={handleAddWebsite} className="cloud-glass-card space-y-3 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Add Your Own Website Link &amp; Dedicated Page
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Website Name *
              <input
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="e.g. Dhaka College Admission"
                className={inputClass}
              />
            </label>
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Official URL *
              <input
                type="text"
                required
                value={cUrl}
                onChange={(e) => setCUrl(e.target.value)}
                placeholder="https://example.gov.bd/"
                className={inputClass}
              />
            </label>
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Category
              <select
                value={cCategory}
                onChange={(e) => setCCategory(e.target.value as BdPortalCategory)}
                className={inputClass}
              >
                <option value="admission">Admissions</option>
                <option value="jobs">Govt &amp; Private Jobs</option>
                <option value="civil">NID, Passport &amp; Civil</option>
                <option value="fees">Fees, Tax &amp; Land</option>
                <option value="education">Boards &amp; Results</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Typical Fee
              <input
                type="text"
                value={cFee}
                onChange={(e) => setCFee(e.target.value)}
                placeholder="e.g. BDT 200"
                className={inputClass}
              />
            </label>
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 sm:col-span-2">
              Photo Size Requirement
              <input
                type="text"
                value={cPhoto}
                onChange={(e) => setCPhoto(e.target.value)}
                placeholder="e.g. 300x300 px JPG under 100 KB"
                className={inputClass}
              />
            </label>
            <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 sm:col-span-2 lg:col-span-3">
              Required Documents (one per line)
              <textarea
                rows={3}
                value={cDocs}
                onChange={(e) => setCDocs(e.target.value)}
                placeholder={'NID Card PDF\nSSC Roll & Registration\nMobile Number for OTP'}
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 dark:border-white/15 dark:text-slate-200"
            >
              Cancel
            </button>
            <button type="submit" className="cloud-pill-active rounded-xl px-4 py-2 text-xs font-bold">
              Save Website
            </button>
          </div>
        </form>
      ) : null}

      {/* Portal Grid or All Links List Table */}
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
      ) : viewMode === 'list' ? (
        <div className="cloud-glass-card overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="px-4 py-3">Website</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Official Link</th>
                <th className="px-3 py-3">Required Docs</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {results.map((portal) => (
                <tr
                  key={portal.slug}
                  className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50 dark:border-white/[0.06] dark:hover:bg-white/[0.03]"
                >
                  <td className="px-4 py-3">
                    <Link
                      to={`/bd-portal/${portal.slug}`}
                      className="font-bold text-slate-950 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-300"
                    >
                      {portal.name}
                    </Link>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{portal.feeRange}</p>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${categoryAccent(portal.category)}`}
                    >
                      {portal.category}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <a
                      href={portal.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        if (isDesktopApp()) {
                          e.preventDefault();
                          void desktopOpenExternalUrl(portal.officialUrl);
                        }
                      }}
                      className="inline-flex max-w-[260px] items-center gap-1 truncate font-mono text-[11px] text-indigo-600 hover:underline dark:text-indigo-300"
                    >
                      <span className="truncate">{portal.officialUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </td>
                  <td className="px-3 py-3 text-slate-700 dark:text-slate-300">
                    {portal.requiredDocuments.length} docs
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        to={`/bd-portal/${portal.slug}`}
                        className="cloud-pill-active inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        <span>Open Page</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                      {portal.isCustom ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustom(portal.slug, portal.name)}
                          className="rounded-lg border border-red-400/40 p-1.5 text-red-600 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/15"
                          title="Delete custom website"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase ${categoryAccent(portal.category)}`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{portal.category}</span>
                      </span>
                      {portal.isCustom ? (
                        <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 uppercase dark:bg-white/10 dark:text-slate-200">
                          Custom
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      {portal.isCustom ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustom(portal.slug, portal.name)}
                          title="Delete custom website"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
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
                  </div>

                  <h2 className="mt-3 text-sm font-bold text-slate-950 dark:text-white">
                    {portal.name}
                  </h2>
                  <a
                    href={portal.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => {
                      if (isDesktopApp()) {
                        e.preventDefault();
                        void desktopOpenExternalUrl(portal.officialUrl);
                      }
                    }}
                    className="mt-0.5 block truncate font-mono text-[10px] text-indigo-600 hover:underline dark:text-indigo-300"
                  >
                    {portal.officialUrl}
                  </a>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {portal.summary}
                  </p>

                  {/* Top 2 required docs preview */}
                  <ul className="mt-2.5 space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                    {portal.requiredDocuments.slice(0, 2).map((doc, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        <span className="line-clamp-1">{doc}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.06]">
                      Fee: {portal.feeRange}
                    </span>
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.06]">
                      {portal.requiredDocuments.length} docs total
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
                    onClick={(e) => {
                      if (isDesktopApp()) {
                        e.preventDefault();
                        void desktopOpenExternalUrl(portal.officialUrl);
                      }
                    }}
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
