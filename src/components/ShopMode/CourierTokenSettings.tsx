import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Save } from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import type { CourierMerchantTokens } from '../../types/shop';

export function CourierTokenSettings() {
  const { courierTokens, updateCourierTokens } = useShop();
  const [form, setForm] = useState<CourierMerchantTokens>(courierTokens);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(courierTokens);
  }, [courierTokens]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCourierTokens(form);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start gap-2.5 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Courier Merchant API Tokens (Optional)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored only inside your local browser IndexedDB (`twi:shop:courier-tokens`) for live Pathao, Steadfast & RedX fraud checks. Never persisted on our server.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Pathao Merchant Access Token
          </label>
          <input
            type="password"
            value={form.pathaoToken ?? ''}
            onChange={(e) => {
              setForm((p) => ({ ...p, pathaoToken: e.target.value }));
              setSaved(false);
            }}
            placeholder="Optional Bearer token"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            RedX API Token
          </label>
          <input
            type="password"
            value={form.redxToken ?? ''}
            onChange={(e) => {
              setForm((p) => ({ ...p, redxToken: e.target.value }));
              setSaved(false);
            }}
            placeholder="Optional Bearer token"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Steadfast Api-Key
          </label>
          <input
            type="password"
            value={form.steadfastApiKey ?? ''}
            onChange={(e) => {
              setForm((p) => ({ ...p, steadfastApiKey: e.target.value }));
              setSaved(false);
            }}
            placeholder="Optional Api-Key"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Steadfast Secret-Key
          </label>
          <input
            type="password"
            value={form.steadfastSecretKey ?? ''}
            onChange={(e) => {
              setForm((p) => ({ ...p, steadfastSecretKey: e.target.value }));
              setSaved(false);
            }}
            placeholder="Optional Secret-Key"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-3">
        {saved ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Courier tokens saved locally</span>
          </span>
        ) : null}
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>Save Courier Tokens</span>
        </button>
      </div>
    </form>
  );
}
