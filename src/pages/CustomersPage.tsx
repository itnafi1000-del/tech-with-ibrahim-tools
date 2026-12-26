import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  Edit3,
  Eye,
  FileText,
  FolderCog,
  FolderOpen,
  Lock,
  MessageCircle,
  Pin,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import {
  desktopDeleteCustomer,
  desktopDeleteCustomerRecord,
  desktopDecryptCustomerFileToDisk,
  desktopEncryptCustomerFile,
  desktopGetCustomerDetail,
  desktopMergeCustomers,
  desktopMoveCustomerRecord,
  desktopReadPrintSnapshot,
  desktopRescanWorkspace,
  desktopSaveCustomerFile,
  desktopSearchAllFiles,
  desktopUpdateCustomerRecord,
  isDesktopApp,
  reprintHtmlSnapshot,
  type CustomerDetail,
  type CustomerIndexEntry,
  type CustomerRecord,
  type GlobalFileHit,
} from '../lib/desktop';

const QUICK_TAGS = ['NID', 'Passport', 'CV', 'Certificate', 'Urgent'] as const;

type SortKey = 'recent' | 'prints' | 'size' | 'name';

function formatBytes(bytes = 0): string {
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

  const [searchMode, setSearchMode] = useState<'customers' | 'files'>('customers');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [selectedId, setSelectedId] = useState<string | null>(activeCustomer?.id ?? null);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [globalHits, setGlobalHits] = useState<GlobalFileHit[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'prints' | 'whatsapp' | 'exports' | 'uploads'
  >('all');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Per-record interactive controls
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [movingRecord, setMovingRecord] = useState<CustomerRecord | null>(null);
  const [moveTargetId, setMoveTargetId] = useState('');
  const [previewHtml, setPreviewHtml] = useState<{ title: string; html: string } | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [showMerge, setShowMerge] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const reloadDetail = async (id: string) => {
    try {
      const d = await desktopGetCustomerDetail(id);
      setDetail(d);
    } catch {
      setDetail(null);
    }
  };

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    void reloadDetail(selectedId);
  }, [selectedId, customers]);

  useEffect(() => {
    if (searchMode !== 'files') return;
    let alive = true;
    desktopSearchAllFiles(search)
      .then((hits) => {
        if (alive) setGlobalHits(hits);
      })
      .catch(() => {
        if (alive) setGlobalHits([]);
      });
    return () => {
      alive = false;
    };
  }, [searchMode, search, customers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'prints') return b.printCount - a.printCount;
      if (sortBy === 'size') return (b.totalBytes ?? 0) - (a.totalBytes ?? 0);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [customers, search, sortBy]);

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

  const handleRescan = async () => {
    setBusy(true);
    try {
      const res = await desktopRescanWorkspace();
      await refreshCustomers();
      flash(
        `Sync complete: ${res.customersScanned} folders scanned, ${res.filesAdded} new file(s) found, ${res.staleRemoved} stale removed.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadFile = async (file: File) => {
    if (!detail) return;
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      let binary = '';
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const b64 = btoa(binary);
      await desktopSaveCustomerFile({
        customerId: detail.profile.id,
        category: 'uploads',
        fileName: file.name,
        base64Data: b64,
        mimeType: file.type || 'application/octet-stream',
        summary: 'Uploaded directly in Archive',
      });
      await refreshCustomers();
      await reloadDetail(detail.profile.id);
      flash(`Saved "${file.name}" (SHA-256 deduplicated)`);
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePin = async (rec: CustomerRecord) => {
    if (!detail) return;
    await desktopUpdateCustomerRecord({
      customerId: detail.profile.id,
      recordId: rec.id,
      pinned: !rec.pinned,
    });
    await reloadDetail(detail.profile.id);
  };

  const handleToggleTag = async (rec: CustomerRecord, tag: string) => {
    if (!detail) return;
    const current = rec.tags ?? [];
    const next = current.includes(tag)
      ? current.filter((t) => t !== tag)
      : [...current, tag];
    await desktopUpdateCustomerRecord({
      customerId: detail.profile.id,
      recordId: rec.id,
      tags: next,
    });
    await reloadDetail(detail.profile.id);
  };

  const handleRenameSubmit = async (rec: CustomerRecord) => {
    if (!detail || !renameValue.trim()) return;
    await desktopUpdateCustomerRecord({
      customerId: detail.profile.id,
      recordId: rec.id,
      newFileName: renameValue.trim(),
    });
    setRenamingId(null);
    await reloadDetail(detail.profile.id);
    flash('File renamed.');
  };

  const handleMoveConfirm = async () => {
    if (!detail || !movingRecord || !moveTargetId) return;
    await desktopMoveCustomerRecord(detail.profile.id, moveTargetId, movingRecord.id);
    setMovingRecord(null);
    setMoveTargetId('');
    await refreshCustomers();
    await reloadDetail(detail.profile.id);
    flash('File moved to selected customer.');
  };

  const handleDeleteRecord = async (rec: CustomerRecord) => {
    if (!detail) return;
    if (!window.confirm(`Permanently delete "${rec.fileName}"?`)) return;
    await desktopDeleteCustomerRecord(detail.profile.id, rec.id);
    await refreshCustomers();
    await reloadDetail(detail.profile.id);
    flash('File deleted.');
  };

  const handleToggleEncryptRecord = async (rec: CustomerRecord) => {
    if (!detail || !isDesktopApp()) return;
    const isEncrypted = rec.fileName.toLowerCase().endsWith('.twienc');
    setBusy(true);
    try {
      if (isEncrypted) {
        await desktopDecryptCustomerFileToDisk(rec.fullPath);
        flash(`Decrypted "${rec.fileName}" back to normal file.`);
      } else {
        await desktopEncryptCustomerFile(rec.fullPath);
        flash(`Encrypted "${rec.fileName}" with AES-256-GCM (.twienc).`);
      }
      await refreshCustomers();
      await reloadDetail(detail.profile.id);
    } catch (err) {
      flash(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleMerge = async () => {
    if (!detail || !mergeTargetId) return;
    if (!window.confirm('Merge all files from this profile into the target customer and delete this duplicate?')) return;
    await desktopMergeCustomers(detail.profile.id, mergeTargetId);
    setShowMerge(false);
    setSelectedId(mergeTargetId);
    setMergeTargetId('');
    await refreshCustomers();
    flash('Customer profiles merged successfully.');
  };

  const handleReprint = async (rec: CustomerRecord) => {
    const html = await desktopReadPrintSnapshot(rec.fullPath);
    if (html) reprintHtmlSnapshot(html);
  };

  const handlePreview = async (rec: CustomerRecord) => {
    if (rec.mimeType === 'text/html') {
      const html = await desktopReadPrintSnapshot(rec.fullPath);
      if (html) setPreviewHtml({ title: rec.fileName, html });
      return;
    }
    if (isDesktopApp()) {
      await openPath(rec.fullPath);
    }
  };

  const handleDeleteCustomer = async (entry: CustomerIndexEntry) => {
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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-neutral-300 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-950">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-neutral-950 dark:text-white">
            <Users className="h-5 w-5" />
            Customers &amp; File Archive
          </h1>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400 sm:text-sm">
            SHA-256 deduplicated folders, pinning, tags, cross-customer global search, move/merge, and 1-click re-printing.
          </p>
          {workspace ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-100 px-2.5 py-1 text-xs font-mono text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
              <FolderOpen className="h-3.5 w-3.5" />
              {workspace.workspacePath} · {formatBytes(workspace.totalBytes ?? 0)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRescan()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            title="Scan Windows folder for newly copied or deleted files"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            Sync Folder
          </button>
          {isDesktopApp() ? (
            <>
              <button
                type="button"
                onClick={() => workspace && void openPath(workspace.workspacePath)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Open Folder
              </button>
              <button
                type="button"
                onClick={() => void changeWorkspaceFolder()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-3 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                <FolderCog className="h-3.5 w-3.5" />
                Change Folder
              </button>
            </>
          ) : null}
        </div>
      </div>

      {statusMsg ? (
        <div className="rounded-xl border border-neutral-900 bg-neutral-950 px-4 py-2 text-xs font-semibold text-white dark:border-white dark:bg-white dark:text-black">
          {statusMsg}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left column: Add + Search Customers OR Search All Files */}
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleAddCustomer}
            className="rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950"
          >
            <h2 className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wide text-neutral-950 uppercase dark:text-white">
              <Plus className="h-3.5 w-3.5" />
              New Customer Profile
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Customer Name *"
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone (e.g. 017...)"
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
              />
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="flex-1 rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                Save
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="mb-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => setSearchMode('customers')}
                className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  searchMode === 'customers'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                    : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300'
                }`}
              >
                Customers ({customers.length})
              </button>
              <button
                type="button"
                onClick={() => setSearchMode('files')}
                className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  searchMode === 'files'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                    : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300'
                }`}
              >
                Global File Search
              </button>
            </div>

            <div className="mb-3 flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-neutral-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    searchMode === 'customers'
                      ? 'Search name or phone digits...'
                      : 'Search filename, tag, phone...'
                  }
                  className="w-full rounded-xl border border-neutral-300 bg-neutral-50 py-2 pr-3 pl-9 text-xs text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
                />
              </div>
              {searchMode === 'customers' ? (
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="rounded-xl border border-neutral-300 bg-neutral-50 px-2 text-xs text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  aria-label="Sort customers"
                >
                  <option value="recent">Recent</option>
                  <option value="prints">Most Prints</option>
                  <option value="size">Largest</option>
                  <option value="name">Name A–Z</option>
                </select>
              ) : null}
            </div>

            {searchMode === 'customers' ? (
              filteredCustomers.length === 0 ? (
                <p className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                  No customer profiles yet.
                </p>
              ) : (
                <div className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
                  {filteredCustomers.map((c) => {
                    const isSelected = selectedId === c.id;
                    const isActive = activeCustomer?.id === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          isSelected
                            ? 'border-neutral-950 bg-neutral-100 dark:border-white dark:bg-neutral-900'
                            : 'border-neutral-200 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-bold text-neutral-950 dark:text-white">
                                {c.name}
                              </span>
                              {isActive ? (
                                <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-black">
                                  Active
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                              {c.phone || 'No phone'} · {c.printCount} prints · {c.fileCount} files · {formatBytes(c.totalBytes ?? 0)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectCustomer(c);
                            }}
                            className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-[11px] font-semibold text-neutral-900 hover:bg-neutral-950 hover:text-white dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:hover:bg-white dark:hover:text-black"
                            title="Set Active Customer"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : globalHits.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-500">
                No matching files across all customers.
              </p>
            ) : (
              <div className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
                {globalHits.map((hit) => (
                  <button
                    key={`${hit.customerId}_${hit.record.id}`}
                    type="button"
                    onClick={() => setSelectedId(hit.customerId)}
                    className="w-full rounded-xl border border-neutral-200 p-3 text-left transition hover:border-neutral-950 dark:border-neutral-800 dark:hover:border-white"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-950 dark:text-white">
                      {hit.record.pinned ? <Pin className="h-3 w-3" /> : null}
                      <span className="truncate">{hit.record.fileName}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                      {hit.customerName} ({hit.customerPhone || 'No phone'}) · {hit.record.category.toUpperCase()}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Selected Customer File Vault */}
        <div className="rounded-2xl border border-neutral-300 bg-white p-5 lg:col-span-7 dark:border-neutral-800 dark:bg-neutral-950">
          {!detail ? (
            <div className="flex h-72 flex-col items-center justify-center text-center text-neutral-500 dark:text-neutral-400">
              <FileText className="mb-2 h-8 w-8 opacity-40" />
              <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                Select a customer profile
              </p>
              <p className="mt-1 text-xs">
                Manage prints, WhatsApp files, uploads, tags, pins, rename, move &amp; re-print in one click.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-neutral-800">
                <div>
                  <h2 className="text-lg font-bold text-neutral-950 dark:text-white">
                    {detail.profile.name}
                  </h2>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    {detail.profile.phone || 'No phone'} · {detail.profile.records.length} files · {formatBytes(detail.totalBytes ?? 0)} ·{' '}
                    <code className="font-mono">{detail.profile.folderName}</code>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectCustomer(detail.profile)}
                    className="inline-flex items-center gap-1 rounded-xl bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Set Active
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-900"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Add File
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadFile(f);
                      e.target.value = '';
                    }}
                  />
                  {customers.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setShowMerge((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-900"
                      title="Merge into another customer profile"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      Merge
                    </button>
                  ) : null}
                  {isDesktopApp() ? (
                    <button
                      type="button"
                      onClick={() => void openPath(detail.folderPath)}
                      className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-900"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleDeleteCustomer(detail.profile)}
                    className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-neutral-700 dark:text-red-400 dark:hover:bg-red-950/30"
                    title="Delete customer profile"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {showMerge ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-xs dark:border-neutral-700 dark:bg-neutral-900">
                  <span className="font-semibold">Merge all files into:</span>
                  <select
                    value={mergeTargetId}
                    onChange={(e) => setMergeTargetId(e.target.value)}
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-neutral-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                  >
                    <option value="">Select target customer...</option>
                    {customers
                      .filter((c) => c.id !== detail.profile.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone || 'no phone'})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!mergeTargetId}
                    onClick={() => void handleMerge()}
                    className="rounded-lg bg-neutral-950 px-3 py-1 font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-black"
                  >
                    Confirm Merge
                  </button>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'prints', 'whatsapp', 'exports', 'uploads'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      categoryFilter === cat
                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {visibleRecords.length === 0 ? (
                <p className="py-12 text-center text-xs text-neutral-500 dark:text-neutral-400">
                  No archived items in this category yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {visibleRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className={`rounded-xl border p-3.5 transition ${
                        rec.pinned
                          ? 'border-neutral-950 bg-neutral-50 dark:border-white dark:bg-neutral-900'
                          : 'border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {renamingId === rec.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                className="flex-1 rounded-lg border border-neutral-400 bg-white px-2 py-1 text-xs text-neutral-950 dark:border-white/20 dark:bg-[#141422] dark:text-white dark:focus:bg-[#1b1b2e]"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => void handleRenameSubmit(rec)}
                                className="rounded-lg bg-neutral-950 px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-black"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                className="rounded-lg border border-neutral-300 px-2 py-1 text-[11px] dark:border-neutral-700"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              {rec.category === 'whatsapp' ? (
                                <MessageCircle className="h-4 w-4 shrink-0" />
                              ) : (
                                <Printer className="h-4 w-4 shrink-0" />
                              )}
                              <span className="truncate text-xs font-bold text-neutral-950 dark:text-white">
                                {rec.fileName}
                              </span>
                              {rec.pinned ? (
                                <span className="rounded bg-neutral-950 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase dark:bg-white dark:text-black">
                                  Pinned
                                </span>
                              ) : null}
                            </div>
                          )}

                          <p className="mt-1 text-[11px] text-neutral-600 dark:text-neutral-400">
                            {rec.category.toUpperCase()} · {formatBytes(rec.sizeBytes)}
                            {rec.paperSize ? ` · ${rec.paperSize}` : ''}
                            {rec.summary ? ` · ${rec.summary}` : ''} ·{' '}
                            {new Date(rec.createdAt).toLocaleString()}
                          </p>

                          {/* Quick Tags */}
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            <Tag className="mr-0.5 h-3 w-3 text-neutral-400" />
                            {QUICK_TAGS.map((tag) => {
                              const active = (rec.tags ?? []).includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => void handleToggleTag(rec, tag)}
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                                    active
                                      ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                                      : 'border border-neutral-300 text-neutral-600 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          {rec.mimeType === 'text/html' ? (
                            <button
                              type="button"
                              onClick={() => void handleReprint(rec)}
                              className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              Re-Print
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => void handlePreview(rec)}
                            className="rounded-lg border border-neutral-300 p-1.5 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                            title="Preview / Open"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleTogglePin(rec)}
                            className={`rounded-lg border p-1.5 ${
                              rec.pinned
                                ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-black'
                                : 'border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300'
                            }`}
                            title={rec.pinned ? 'Unpin' : 'Pin to top'}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(rec.id);
                              setRenameValue(rec.fileName);
                            }}
                            className="rounded-lg border border-neutral-300 p-1.5 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                            title="Rename file"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {customers.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => setMovingRecord(rec)}
                              className="rounded-lg border border-neutral-300 p-1.5 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                              title="Move to another customer"
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                          {isDesktopApp() ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleEncryptRecord(rec)}
                              className={`rounded-lg border p-1.5 ${
                                rec.fileName.toLowerCase().endsWith('.twienc')
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                  : 'border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
                              }`}
                              title={
                                rec.fileName.toLowerCase().endsWith('.twienc')
                                  ? 'Decrypt AES-256 file'
                                  : 'Encrypt file with AES-256-GCM'
                              }
                            >
                              {rec.fileName.toLowerCase().endsWith('.twienc') ? (
                                <Unlock className="h-3.5 w-3.5" />
                              ) : (
                                <Lock className="h-3.5 w-3.5" />
                              )}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => void handleDeleteRecord(rec)}
                            className="rounded-lg border border-neutral-300 p-1.5 text-red-600 hover:bg-red-50 dark:border-neutral-700 dark:text-red-400 dark:hover:bg-red-950/30"
                            title="Delete file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Move File Modal */}
      {movingRecord ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 shadow-2xl dark:border-neutral-700 dark:bg-neutral-950">
            <h3 className="text-sm font-bold text-neutral-950 dark:text-white">
              Move File to Customer
            </h3>
            <p className="mt-1 truncate text-xs text-neutral-600 dark:text-neutral-400">
              {movingRecord.fileName}
            </p>
            <select
              value={moveTargetId}
              onChange={(e) => setMoveTargetId(e.target.value)}
              className="mt-3 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <option value="">Choose destination customer...</option>
              {customers
                .filter((c) => c.id !== detail?.profile.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone || 'no phone'})
                  </option>
                ))}
            </select>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovingRecord(null)}
                className="rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-semibold dark:border-neutral-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!moveTargetId}
                onClick={() => void handleMoveConfirm()}
                className="rounded-xl bg-neutral-950 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-black"
              >
                Move File
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Print Snapshot Preview Modal */}
      {previewHtml ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="flex h-[85vh] w-full max-w-4xl flex-col rounded-2xl border border-neutral-700 bg-white shadow-2xl dark:bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
              <span className="truncate text-sm font-bold text-neutral-950 dark:text-white">
                {previewHtml.title}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => reprintHtmlSnapshot(previewHtml.html)}
                  className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-black"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewHtml(null)}
                  className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              title={previewHtml.title}
              srcDoc={previewHtml.html}
              className="h-full w-full flex-1 bg-white"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
