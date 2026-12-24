import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { SUITE_BY_ID, TOOLS } from '../data/tools';
import { ConnectivityBadge } from './ConnectivityBadge';
import { ToolIcon } from './ToolIcon';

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

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return TOOLS.slice(0, 12);
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return TOOLS.filter((tool) => {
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
    }).slice(0, 15);
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const selectTool = (slug: string) => {
    onOpenChange(false);
    navigate(`/tools/${slug}`);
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
      selectTool(results[selectedIndex].slug);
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
            placeholder="Search all 71 tools by name, task, or keyword (e.g., passport, PDF, Avro, NID)..."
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
              {results.map((tool, idx) => {
                const active = idx === selectedIndex;
                return (
                  <li key={tool.id}>
                    <button
                      type="button"
                      onClick={() => selectTool(tool.slug)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        active
                          ? 'bg-indigo-50 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-100'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-400">
                          <ToolIcon name={tool.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            {tool.title}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {SUITE_BY_ID[tool.suite]?.title} — {tool.description}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <ConnectivityBadge
                          mode={tool.executionMode}
                          requiresWasmPack={tool.requiresWasmPack}
                          compact
                        />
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
