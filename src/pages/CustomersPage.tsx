import { useEffect, useState, type FormEvent } from 'react';
import {
  FileText,
  FolderCog,
  FolderOpen,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import {
  desktopDeleteCustomer,
  desktopGetCustomerDetail,
  desktopReadPrintSnapshot,
  isDesktopApp,
  reprintHtmlSnapshot,
  type CustomerDetail,
  type CustomerIndexEntry,
  type CustomerRecord,
} from '../lib/desktop';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CustomersPage() {
  const {
    workspace,
    customers,
    activeCustomer,
    selectCustomer,
    refreshCustomers,
    createOrUpdateCustomer,
    changeWorkspaceFolder,
    openPath,
  } = useCustomer();

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(activeCustomer?.id ?? null);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'prints' | 'whatsapp' | 'exports' | 'uploads'>('all');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let alive = true;
    desktopGetCustomerDetail(selectedId)
      .then((d) => {
        if (alive) setDetail(d);
      })
      .catch(() => {
        if (alive) setDetail(null);
      });
    return () => {
      alive = false;
    };
  }, [selectedId, customers]);

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.notes.toLowerCase().includes(q)
    );
  });

  const handleAddCustomer = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const created = await createOrUpdateCustomer({
        name: newName.trim(),
        phone: newPhone.trim(),
        notes: newNotes.trim(),
      });
      setSelectedId(created.id);
      setNewName('');
      setNewPhone('');
      setNewNotes('');
    } finally {
      setBusy(false);
    }
  };

  const handleReprint = async (rec: CustomerRecord) => {
    const html = await desktopReadPrintSnapshot(rec.fullPath);
    if (html) {
      reprintHtmlSnapshot(html);
    }
  };

  const handleDelete = async (entry: CustomerIndexEntry) => {
    if (!window.confirm(`Delete customer profile "${entry.name}" and its local folder?`)) return;
    await desktopDeleteCustomer(entry.id);
    if (activeCustomer?.id === entry.id) selectCustomer(null);
    if (selectedId === entry.id) setSelectedId(null);
    await refreshCustomers();
  };

  const visibleRecords =
    detail?.profile.records.filter(
      (r) => categoryFilter === 'all' || r.category === categoryFilter,
    ) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <Users className="h-5 w-5 text-indigo-500" />
            Customer Profiles & Print Archive
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Every customer gets a dedicated folder organized by name and phone number. Prints, WhatsApp files, and exports are saved automatically for instant re-printing.
          </p>
          {workspace ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <FolderOpen className="h-3.5 w-3.5 text-amber-500" />
              {workspace.workspacePath}
            </p>
          ) : null}
        </div>
        {isDesktopApp() ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => workspace && void openPath(workspace.workspacePath)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FolderOpen className="h-4 w-4 text-amber-500" />
              Open Shop Folder
            </button>
            <button
              type="button"
              onClick={() => void changeWorkspaceFolder()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <FolderCog className="h-4 w-4" />
              Change Folder
            </button>
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleAddCustomer}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Plus className="h-4 w-4 text-indigo-500" />
              Add New Customer Profile
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Customer Name *"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone (e.g. 017...)"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or phone digits..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {filtered.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No customer profiles yet. Add one above or send a file via WhatsApp.
              </p>
            ) : (
              <div className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
                {filtered.map((c) => {
                  const isSelected = selectedId === c.id;
                  const isActive = activeCustomer?.id === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer rounded-xl border p-3 transition ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {c.name}
                            </span>
                            {isActive ? (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                Active
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {c.phone || 'No phone number'} · {c.printCount} prints · {c.fileCount} total files
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectCustomer(c);
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          title="Set as Active Customer for auto-saving prints"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          {!detail ? (
            <div className="flex h-64 flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
              <FileText className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-700" />
              <p className="text-sm font-semibold">Select a customer profile</p>
              <p className="mt-1 text-xs">
                View saved prints, WhatsApp documents, exports, and re-print in one click.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {detail.profile.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {detail.profile.phone || 'No phone'} · Folder: <code className="font-mono">{detail.profile.folderName}</code>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => selectCustomer(detail.profile)}
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Set Active
                  </button>
                  {isDesktopApp() ? (
                    <button
                      type="button"
                      onClick={() => void openPath(detail.folderPath)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-amber-500" />
                      Open Folder
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleDelete(detail.profile)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    title="Delete customer profile"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'prints', 'whatsapp', 'exports', 'uploads'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      categoryFilter === cat
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {visibleRecords.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  No archived items in this category yet. Print any document with this customer selected to save it automatically.
                </p>
              ) : (
                <div className="space-y-2">
                  {visibleRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {rec.category === 'whatsapp' ? (
                            <MessageCircle className="h-4 w-4 shrink-0 text-emerald-500" />
                          ) : (
                            <Printer className="h-4 w-4 shrink-0 text-indigo-500" />
                          )}
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {rec.fileName}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {rec.category.toUpperCase()} · {formatBytes(rec.sizeBytes)}
                          {rec.paperSize ? ` · ${rec.paperSize}` : ''}
                          {rec.summary ? ` · ${rec.summary}` : ''} ·{' '}
                          {new Date(rec.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {rec.mimeType === 'text/html' ? (
                          <button
                            type="button"
                            onClick={() => void handleReprint(rec)}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Re-Print
                          </button>
                        ) : null}
                        {isDesktopApp() ? (
                          <button
                            type="button"
                            onClick={() => void openPath(rec.fullPath)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            Show
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
