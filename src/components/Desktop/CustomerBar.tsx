import { useState, type FormEvent } from 'react';
import { FolderOpen, Plus, Search, UserCheck, Users, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCustomer } from '../../context/CustomerContext';
import { useShop } from '../../context/ShopContext';
import { isDesktopApp } from '../../lib/desktop';

export function CustomerBar() {
  const {
    workspace,
    customers,
    activeCustomer,
    selectCustomer,
    createOrUpdateCustomer,
    openPath,
  } = useCustomer();
  const { shopModeEnabled } = useShop();

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Always show in Desktop App or when Shop Mode is enabled
  if (!isDesktopApp() && !shopModeEnabled) {
    return null;
  }

  const filtered = customers.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createOrUpdateCustomer({ name: name.trim(), phone: phone.trim(), notes: notes.trim() });
      setName('');
      setPhone('');
      setNotes('');
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-b border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            <UserCheck className="h-3.5 w-3.5 text-indigo-500" />
            Active Customer
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              className="inline-flex min-w-[200px] items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <span className="truncate">
                {activeCustomer
                  ? `${activeCustomer.name}${activeCustomer.phone ? ` · ${activeCustomer.phone}` : ''}`
                  : 'Walk-In General (Select Customer)'}
              </span>
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>

            {dropdownOpen ? (
              <div className="absolute left-0 z-50 mt-1 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or phone..."
                  autoFocus
                  className="mb-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="max-h-56 space-y-0.5 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      selectCustomer(null);
                      setDropdownOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                      !activeCustomer
                        ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>Walk-In General</span>
                    <span className="text-[10px] text-slate-400">Default</span>
                  </button>
                  {filtered.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        selectCustomer(c);
                        setDropdownOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                        activeCustomer?.id === c.id
                          ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{c.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {c.phone || 'No phone'}
                        </div>
                      </div>
                      <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                        {c.printCount} prints
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Customer</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isDesktopApp() && workspace ? (
            <button
              type="button"
              onClick={() => {
                const folder = activeCustomer
                  ? `${workspace.customersDir}\\${activeCustomer.folderName}`
                  : workspace.workspacePath;
                void openPath(folder);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Open folder in Windows Explorer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-amber-500" />
              <span className="hidden sm:inline">Open Folder</span>
            </button>
          ) : null}

          <Link
            to="/customers"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Users className="h-3.5 w-3.5 text-indigo-500" />
            <span>Archive ({customers.length})</span>
          </Link>
        </div>
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Create Customer Profile
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahim Uddin"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01712345678"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Regular studio client"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Create & Select'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
