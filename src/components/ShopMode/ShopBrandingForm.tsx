import React, { useEffect, useState } from 'react';
import { Check, Save, Trash2, Upload } from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { DEFAULT_SHOP_BRANDING } from '../../lib/storage';
import type { ShopBrandingProfile } from '../../types/shop';

export function ShopBrandingForm() {
  const { branding, updateBranding } = useShop();
  const [form, setForm] = useState<ShopBrandingProfile>(branding);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(branding);
  }, [branding]);

  const handleChange = (field: keyof ShopBrandingProfile, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleChange('logoDataUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateBranding(form);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  const handleReset = async () => {
    setForm(DEFAULT_SHOP_BRANDING);
    await updateBranding(DEFAULT_SHOP_BRANDING);
    setSaved(true);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Shop Branding Profile
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Auto-filled into Cash Memos, Invoices, Certificates, Visiting Cards & QR Standees. Preserved during Alt+W privacy wipes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleReset()}
          className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400"
        >
          Reset Defaults
        </button>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Shop / Studio Name
          </label>
          <input
            type="text"
            value={form.shopName}
            onChange={(e) => handleChange('shopName', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Owner / Operator Name
          </label>
          <input
            type="text"
            value={form.ownerName}
            onChange={(e) => handleChange('ownerName', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Shop Address
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => handleChange('address', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Phone Number
          </label>
          <input
            type="text"
            value={form.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Email (Optional)
          </label>
          <input
            type="email"
            value={form.email ?? ''}
            onChange={(e) => handleChange('email', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            bKash Merchant / Personal Number
          </label>
          <input
            type="text"
            value={form.bkashNumber}
            onChange={(e) => handleChange('bkashNumber', e.target.value)}
            placeholder="01XXXXXXXXX"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Nagad Number
          </label>
          <input
            type="text"
            value={form.nagadNumber}
            onChange={(e) => handleChange('nagadNumber', e.target.value)}
            placeholder="01XXXXXXXXX"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Rocket Number (Optional)
          </label>
          <input
            type="text"
            value={form.rocketNumber ?? ''}
            onChange={(e) => handleChange('rocketNumber', e.target.value)}
            placeholder="01XXXXXXXXX"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Receipt / Document Footer Note
          </label>
          <input
            type="text"
            value={form.footerNote ?? ''}
            onChange={(e) => handleChange('footerNote', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Shop Logo (Optional)
          </label>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            {form.logoDataUrl ? (
              <img
                src={form.logoDataUrl}
                alt="Shop logo preview"
                className="h-12 w-12 rounded-xl border border-slate-200 object-contain p-1 dark:border-slate-700"
              />
            ) : null}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload Logo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="sr-only"
              />
            </label>
            {form.logoDataUrl ? (
              <button
                type="button"
                onClick={() => handleChange('logoDataUrl', '')}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-300 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-3">
        {saved ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Shop profile saved to IndexedDB</span>
          </span>
        ) : null}
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>Save Branding Profile</span>
        </button>
      </div>
    </form>
  );
}
