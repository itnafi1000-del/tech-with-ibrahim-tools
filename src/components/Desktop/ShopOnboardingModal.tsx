import { useEffect, useState, type FormEvent } from 'react';
import { FolderOpen, Store, X } from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';
import { useShop } from '../../context/ShopContext';
import {
  desktopCompleteOnboarding,
  desktopGetShopContext,
  isDesktopApp,
} from '../../lib/desktop';

interface ShopOnboardingModalProps {
  open: boolean;
  onClose: () => void;
  forceShow?: boolean;
}

export function ShopOnboardingModal({
  open,
  onClose,
  forceShow = false,
}: ShopOnboardingModalProps) {
  const { workspace, changeWorkspaceFolder, refreshCustomers } = useCustomer();
  const { branding, updateBranding } = useShop();

  const [shopName, setShopName] = useState(branding.shopName || '');
  const [ownerName, setOwnerName] = useState(branding.ownerName || '');
  const [phone, setPhone] = useState(branding.phone || '');
  const [address, setAddress] = useState(branding.address || '');
  const [bkash, setBkash] = useState(branding.bkashNumber || '');
  const [nagad, setNagad] = useState(branding.nagadNumber || '');
  const [openingHours, setOpeningHours] = useState('9:00 AM - 10:00 PM');
  const [weeklyOffDay, setWeeklyOffDay] = useState('Friday');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    desktopGetShopContext()
      .then((ctx) => {
        if (!alive) return;
        setShopName(ctx.shopName || branding.shopName || '');
        setOwnerName(ctx.ownerName || branding.ownerName || '');
        setPhone(ctx.phone || branding.phone || '');
        setAddress(ctx.address || branding.address || '');
        setBkash(ctx.paymentNumbers.bkash || branding.bkashNumber || '');
        setNagad(ctx.paymentNumbers.nagad || branding.nagadNumber || '');
        setOpeningHours(ctx.openingHours || '9:00 AM - 10:00 PM');
        setWeeklyOffDay(ctx.weeklyOffDay || 'Friday');
      })
      .catch(() => {
        // fallback to existing branding
      });
    return () => {
      alive = false;
    };
  }, [open, branding]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    setSaving(true);
    try {
      await desktopCompleteOnboarding({
        shopName: shopName.trim(),
        ownerName: ownerName.trim() || 'Owner',
        phone: phone.trim(),
        address: address.trim(),
        bkash: bkash.trim(),
        nagad: nagad.trim(),
        openingHours: openingHours.trim(),
        weeklyOffDay: weeklyOffDay.trim(),
        workspacePath: workspace?.workspacePath,
      });

      await updateBranding({
        ...branding,
        shopName: shopName.trim(),
        ownerName: ownerName.trim() || 'Owner',
        phone: phone.trim(),
        address: address.trim(),
        bkashNumber: bkash.trim(),
        nagadNumber: nagad.trim(),
      });

      await refreshCustomers();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shop Profile Setup"
    >
      <form
        onSubmit={handleSubmit}
        className="cloud-glass-card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6 text-slate-950 shadow-2xl dark:text-slate-100"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="cloud-pill-active flex h-10 w-10 items-center justify-center rounded-xl">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {forceShow ? 'Shop Profile & Settings' : 'Welcome — Set Up Your Shop'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Auto-fills your memos, invoices, certificates, and WhatsApp AI knowledge base.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Close setup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs sm:col-span-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Shop Name *
            </span>
            <input
              type="text"
              required
              autoFocus
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g. Ibrahim Computer & Studio"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Owner Name
            </span>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="MD Ibrahim"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Shop Phone Number
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>

          <label className="block text-xs sm:col-span-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Full Shop Address
            </span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Market name, road, city"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              bKash Number
            </span>
            <input
              type="tel"
              value={bkash}
              onChange={(e) => setBkash(e.target.value)}
              placeholder="Optional"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Nagad Number
            </span>
            <input
              type="tel"
              value={nagad}
              onChange={(e) => setNagad(e.target.value)}
              placeholder="Optional"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Opening Hours
            </span>
            <input
              type="text"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              placeholder="9:00 AM - 10:00 PM"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Weekly Off-Day
            </span>
            <input
              type="text"
              value={weeklyOffDay}
              onChange={(e) => setWeeklyOffDay(e.target.value)}
              placeholder="Friday"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
          </label>
        </div>

        {isDesktopApp() && workspace ? (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#141422]">
            <div className="min-w-0">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Shop Data Folder
              </div>
              <div className="truncate font-mono text-[11px] text-slate-600 dark:text-slate-400">
                {workspace.workspacePath}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void changeWorkspaceFolder()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-900 hover:bg-slate-100 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Change
            </button>
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
          >
            {forceShow ? 'Cancel' : 'Skip for now'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="cloud-pill-active rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : forceShow ? 'Save Changes' : 'Save & Start'}
          </button>
        </div>
      </form>
    </div>
  );
}
