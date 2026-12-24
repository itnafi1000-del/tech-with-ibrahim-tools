import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw, ShieldAlert, Store } from 'lucide-react';
import { CourierTokenSettings } from '../components/ShopMode/CourierTokenSettings';
import { OfflinePackManager } from '../components/ShopMode/OfflinePackManager';
import { ShopBrandingForm } from '../components/ShopMode/ShopBrandingForm';
import { ToolIcon } from '../components/ToolIcon';
import { useShop } from '../context/ShopContext';
import { DEFAULT_PINNED_TOOL_IDS, TOOL_BY_ID, TOOLS } from '../data/tools';

export function ShopPage() {
  const {
    shopModeEnabled,
    setShopModeEnabled,
    pinnedToolIds,
    setPinnedToolIds,
    runPrivacyWipe,
  } = useShop();

  const updateSlot = (slotIndex: number, newToolId: string) => {
    const next = [...pinnedToolIds];
    while (next.length < 8) {
      next.push(DEFAULT_PINNED_TOOL_IDS[next.length] ?? TOOLS[0].id);
    }
    next[slotIndex] = newToolId;
    setPinnedToolIds(next);
  };

  return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 p-6 text-white shadow-md dark:border-indigo-900/60">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300">
              <Store className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">
                Shop Mode Counter Workstation
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-slate-300 sm:text-sm">
                Press F1–F8 to jump straight into pinned studio tools, configure shop branding for receipts & certificates, cache offline OCR packs, and wipe customer files with Alt+W.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShopModeEnabled(!shopModeEnabled)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                shopModeEnabled
                  ? 'bg-emerald-500 text-white hover:bg-emerald-400'
                  : 'border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {shopModeEnabled
                ? 'Global Shop Dock: Enabled'
                : 'Enable Global Shop Dock'}
            </button>

            <button
              type="button"
              onClick={() => void runPrivacyWipe()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>1-Click Customer Privacy Wipe (Alt+W)</span>
            </button>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                F1–F8 Pinned Quick Counter Tools
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize which tools launch on F1 through F8 when Shop Mode is active.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPinnedToolIds(DEFAULT_PINNED_TOOL_IDS.slice(0, 8))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset F1-F8 Defaults</span>
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, idx) => {
              const currentId =
                pinnedToolIds[idx] ?? DEFAULT_PINNED_TOOL_IDS[idx] ?? TOOLS[0].id;
              const tool = TOOL_BY_ID[currentId] ?? TOOLS[0];
              return (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <kbd className="rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">
                      F{idx + 1}
                    </kbd>
                    <Link
                      to={`/tools/${tool.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                    >
                      <span>Launch</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <ToolIcon
                      name={tool.icon}
                      className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
                    />
                    <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tool.title}
                    </span>
                  </div>

                  <select
                    aria-label={`Assign F${idx + 1} shortcut tool`}
                    value={tool.id}
                    onChange={(e) => updateSlot(idx, e.target.value)}
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {TOOLS.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.title}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </section>

        <OfflinePackManager />
        <ShopBrandingForm />
        <CourierTokenSettings />
      </div>
  );
}
