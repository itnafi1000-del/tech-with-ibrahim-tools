import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Globe, Search, X } from 'lucide-react';
import { getAllBdPortals } from '../data/bdPortals';
import { SUITE_BY_ID, TOOLS } from '../data/tools';
import { ConnectivityBadge } from './ConnectivityBadge';
import { ToolIcon } from './ToolIcon';

type SearchHit =
  | { kind: 'tool'; id: string; slug: string; title: string; subtitle: string; icon: string; mode: (typeof TOOLS)[number]['executionMode']; requiresWasmPack?: boolean }
  | { kind: 'portal'; id: string; slug: string; title: string; subtitle: string; category: string; url: string };

interface GlobalSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  return false;
}

export function GlobalSearch({ open, onOpenChange }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isOpen = openRef.current;
      // Ctrl+K or Cmd+K always toggles search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChangeRef.current(!isOpen);
        return;
      }

      // `/` opens search ONLY when focus is not in an editable input/textarea/select/contenteditable
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isOpen
      ) {
        if (isEditableElement(document.activeElement)) {
          return;
        }
        e.preventDefault();
        onOpenChangeRef.current(true);
        return;
      }

      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onOpenChangeRef.current(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const allPortals = getAllBdPortals();

    if (!q) {
      const topTools: SearchHit[] = TOOLS.slice(0, 8).map((tool) => ({
        kind: 'tool',
        id: tool.id,
        slug: tool.slug,
        title: tool.title,
        subtitle: `${SUITE_BY_ID[tool.suite]?.title ?? ''} — ${tool.description}`,
        icon: tool.icon,
        mode: tool.executionMode,
        requiresWasmPack: tool.requiresWasmPack,
      }));
      const topPortals: SearchHit[] = allPortals.slice(0, 4).map((p) => ({
        kind: 'portal',
        id: `portal:${p.slug}`,
        slug: p.slug,
        title: p.name,
        subtitle: `${p.category.toUpperCase()} — ${p.officialUrl}`,
        category: p.category,
        url: p.officialUrl,
      }));
      return [...topTools, ...topPortals];
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const matchingTools: SearchHit[] = TOOLS.filter((tool) => {
      const haystack = [
        tool.id,
        tool.title,
        tool.description,
        tool.suite,
        SUITE_BY_ID[tool.suite]?.title ?? '',
        ...tool.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    })
      .slice(0, 10)
      .map((tool) => ({
        kind: 'tool',
        id: tool.id,
        slug: tool.slug,
        title: tool.title,
        subtitle: `${SUITE_BY_ID[tool.suite]?.title ?? ''} — ${tool.description}`,
        icon: tool.icon,
        mode: tool.executionMode,
        requiresWasmPack: tool.requiresWasmPack,
      }));

    const matchingPortals: SearchHit[] = allPortals
      .filter((p) => {
        const hay = [
          p.name,
          p.shortName,
          p.summary,
          p.officialUrl,
          p.category,
          ...p.keywords,
          ...p.requiredDocuments,
        ]
          .join(' ')
          .toLowerCase();
        return tokens.every((tok) => hay.includes(tok));
      })
      .slice(0, 8)
      .map((p) => ({
        kind: 'portal',
        id: `portal:${p.slug}`,
        slug: p.slug,
        title: p.name,
        subtitle: `${p.category.toUpperCase()} — ${p.officialUrl}`,
        category: p.category,
        url: p.officialUrl,
      }));

    return [...matchingTools, ...matchingPortals].slice(0, 15);
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const selectHit = (hit: SearchHit) => {
    onOpenChange(false);
    if (hit.kind === 'portal') {
      navigate(`/bd-portal/${hit.slug}`);
    } else {
      navigate(`/tools/${hit.slug}`);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length === 0 ? 0 : (prev + 1) % results.length,
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length === 0
          ? 0
          : (prev - 1 + results.length) % results.length,
      );
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      selectHit(results[selectedIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-16 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global Tool Search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search
            className="h-5 w-5 shrink-0 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search 71 tools & 34+ BD websites (e.g., passport, teletalk, vorti, PDF, Avro, NID)..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100"
            aria-label="Search tools"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No tools match "{query}". Try broader keywords like "photo", "PDF",
              "Bangla", or "QR".
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((hit, idx) => {
                const active = idx === selectedIndex;
                return (
                  <li key={hit.id}>
                    <button
                      type="button"
                      onClick={() => selectHit(hit)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        active
                          ? 'bg-indigo-50 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-100'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            hit.kind === 'portal'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                              : 'bg-slate-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-400'
                          }`}
                        >
                          {hit.kind === 'portal' ? (
                            <Globe className="h-4 w-4" />
                          ) : (
                            <ToolIcon name={hit.icon} className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            {hit.title}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {hit.subtitle}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {hit.kind === 'portal' ? (
                          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                            BD Portal
                          </span>
                        ) : (
                          <ConnectivityBadge
                            mode={hit.mode}
                            requiresWasmPack={hit.requiresWasmPack}
                            compact
                          />
                        )}
                        {active ? (
                          <CornerDownLeft
                            className="h-3.5 w-3.5 text-indigo-500"
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <span>Use Up/Down arrows to navigate, Enter to open</span>
          <span>Ctrl+K or / to search</span>
        </div>
      </div>
    </div>
  );
}
