import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  PenTool,
  Upload,
  Wrench,
} from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import { getAllBdPortals, getAnyBdPortalBySlug } from '../data/bdPortals';
import { TOOLS } from '../data/tools';
import {
  desktopGetCustomerDetail,
  desktopOpenExternalUrl,
  desktopOpenPath,
  desktopPreparePortalStagingPack,
  isDesktopApp,
  type CustomerRecord,
  type PortalStagingPackResult,
  type PortalUploadFileInput,
} from '../lib/desktop';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function BdPortalDetailPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const allPortals = useMemo(() => getAllBdPortals(), []);
  const portal = useMemo(() => getAnyBdPortalBySlug(slug), [slug]);
  const { customers, activeCustomer, selectCustomer, refreshCustomers } = useCustomer();

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(activeCustomer?.id ?? '');
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [customerRecords, setCustomerRecords] = useState<CustomerRecord[]>([]);
  const [selectedExistingPaths, setSelectedExistingPaths] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [packResult, setPackResult] = useState<PortalStagingPackResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? activeCustomer ?? null,
    [customers, selectedCustomerId, activeCustomer],
  );

  // Sync active customer from header bar
  useEffect(() => {
    if (!selectedCustomerId && activeCustomer?.id) {
      setSelectedCustomerId(activeCustomer.id);
    }
  }, [activeCustomer?.id, selectedCustomerId]);

  // Pre-fill form fields from customer profile
  useEffect(() => {
    if (!portal) return;
    setFieldValues((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const f of portal.formFields) {
        if (!next[f.key] && selectedCustomer) {
          if (f.source === 'name') next[f.key] = selectedCustomer.name;
          if (f.source === 'phone') next[f.key] = selectedCustomer.phone;
          if (f.source === 'notes') next[f.key] = selectedCustomer.notes;
        }
      }
      return next;
    });
  }, [portal, selectedCustomer]);

  // Load selected customer's saved files for 1-click staging
  useEffect(() => {
    let alive = true;
    if (!selectedCustomer?.id) {
      setCustomerRecords([]);
      return;
    }
    void desktopGetCustomerDetail(selectedCustomer.id)
      .then((detail) => {
        if (alive) {
          setCustomerRecords(detail.profile.records ?? []);
        }
      })
      .catch(() => {
        if (alive) setCustomerRecords([]);
      });
    return () => {
      alive = false;
    };
  }, [selectedCustomer?.id]);

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  };

  if (!portal) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="cloud-glass-card rounded-2xl p-8 text-center">
          <p className="text-base font-bold text-slate-950 dark:text-white">Portal guide not found</p>
          <Link
            to="/bd-portal"
            className="cloud-pill-active mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to BD Services Portal</span>
          </Link>
        </div>
      </div>
    );
  }

  const relatedTools = portal.relatedToolSlugs
    .map((s) => TOOLS.find((t) => t.slug === s))
    .filter((t): t is (typeof TOOLS)[number] => Boolean(t));

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showNotice(`Copied ${label} — press Ctrl+V on the website!`);
    } catch {
      showNotice(`Copy failed — select manually.`);
    }
  };

  const buildSummaryText = () =>
    portal.formFields
      .map((f) => `${f.label}: ${fieldValues[f.key] || ''}`)
      .join('\n');

  const handleSaveStagingPack = async () => {
    setBusy(true);
    try {
      const uploadedFiles: PortalUploadFileInput[] = [];
      for (const file of newFiles) {
        uploadedFiles.push({
          fileName: file.name,
          base64Data: await fileToBase64(file),
        });
      }
      const res = await desktopPreparePortalStagingPack({
        customerId: selectedCustomer?.id ?? null,
        portalSlug: portal.slug,
        portalName: portal.name,
        summaryText: buildSummaryText(),
        existingFilePaths: selectedExistingPaths,
        uploadedFiles,
      });
      setPackResult(res);
      await refreshCustomers();
      try {
        await navigator.clipboard.writeText(res.packFolderPath);
        showNotice(
          `Saved pack (${res.savedFiles.length} files) & copied folder path! Press Ctrl+V in the browser file picker.`,
        );
      } catch {
        showNotice(`Saved pack (${res.savedFiles.length} files) under customer folder.`);
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to create portal pack.');
    } finally {
      setBusy(false);
    }
  };

  const toggleExistingPath = (fullPath: string) => {
    setSelectedExistingPaths((prev) =>
      prev.includes(fullPath) ? prev.filter((p) => p !== fullPath) : [...prev, fullPath],
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/bd-portal"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All BD Portals</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={portal.slug}
            onChange={(e) => navigate(`/bd-portal/${e.target.value}`)}
            aria-label="Switch Website Guide"
            className="max-w-[260px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-950 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white"
          >
            {allPortals.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.shortName} ({p.category})
              </option>
            ))}
          </select>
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
            className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <span>Open Official Website</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {toast ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          {toast}
        </div>
      ) : null}

      {/* Header Card */}
      <section className="cloud-glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <span className="inline-block rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
              {portal.category}
            </span>
            <h1 className="mt-2 text-xl font-extrabold text-slate-950 sm:text-2xl dark:text-white">
              {portal.name}
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              {portal.summary}
            </p>
            <p className="mt-2 break-all font-mono text-[11px] text-indigo-600 dark:text-indigo-300">
              {portal.officialUrl}
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:w-72 lg:grid-cols-1">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Typical Fee
              </p>
              <p className="mt-0.5 text-xs font-bold text-slate-950 dark:text-white">
                {portal.feeRange}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Payment Methods
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-900 dark:text-slate-200">
                {portal.paymentMethods.join(', ')}
              </p>
            </div>
          </div>
        </div>

        {/* Photo & Signature Specs */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-500/25 bg-indigo-50/70 p-3 dark:bg-indigo-500/10">
            <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
            <div>
              <p className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                Photo Requirement
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200">{portal.photoSpec}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
            <PenTool className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
            <div>
              <p className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                Signature Requirement
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200">{portal.signatureSpec}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: Requirements + Guide + Related Tools */}
        <div className="space-y-4 lg:col-span-5">
          <section className="cloud-glass-card rounded-2xl p-4">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Required Documents Checklist
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Tick each document once collected from the customer.
            </p>
            <ul className="mt-3 space-y-2">
              {portal.requiredDocuments.map((doc, idx) => (
                <li key={idx}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white/80 p-2.5 text-xs transition hover:border-indigo-400 dark:border-white/10 dark:bg-white/[0.04]">
                    <input
                      type="checkbox"
                      checked={Boolean(checkedDocs[idx])}
                      onChange={() =>
                        setCheckedDocs((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
                    />
                    <span
                      className={
                        checkedDocs[idx]
                          ? 'text-slate-400 line-through'
                          : 'text-slate-900 dark:text-slate-100'
                      }
                    >
                      {doc}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className="cloud-glass-card rounded-2xl p-4">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Step-by-Step Shop Workflow
            </h2>
            <ol className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-200">
              {portal.stepByStepGuide.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="cloud-pill-active flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {relatedTools.length > 0 ? (
            <section className="cloud-glass-card rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-indigo-500" />
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  Prepare Files with Offline Tools
                </h2>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {relatedTools.map((tool) => (
                  <Link
                    key={tool.slug}
                    to={`/tools/${tool.slug}`}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                  >
                    {tool.title}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* RIGHT COLUMN: Customer Quick-Copy Form Fields + Staging Pack Builder */}
        <div className="space-y-4 lg:col-span-7">
          <section className="cloud-glass-card rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  Customer Form Data &amp; 1-Click Copy
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Keep this open next to the browser window for instant Copy/Paste into the portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText(buildSummaryText(), 'all fields')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                <span>Copy All Fields</span>
              </button>
            </div>

            <div className="mt-4">
              <label className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
                Link Customer Profile
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCustomerId(id);
                  const found = customers.find((c) => c.id === id) ?? null;
                  if (found) selectCustomer(found);
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-950 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white"
              >
                <option value="">Walk-In General (no profile selected)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {portal.formFields.map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    {field.label}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={fieldValues[field.key] ?? ''}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#18182a]"
                    />
                    <button
                      type="button"
                      onClick={() => void copyText(fieldValues[field.key] ?? '', field.label)}
                      title={`Copy ${field.label}`}
                      className="shrink-0 rounded-xl border border-slate-300 bg-white p-2 text-slate-700 hover:border-indigo-500 hover:text-indigo-600 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-200"
                    >
                      <ClipboardCopy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Staging Pack Builder */}
          <section className="cloud-glass-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <FolderPlus className="h-4 w-4 text-indigo-500" />
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Customer Portal Staging Pack (Instant Ctrl+V Upload)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Bundles selected files + your form summary inside{' '}
              <code className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] dark:bg-white/10">
                CustomerFolder/PortalPacks/{portal.slug}/
              </code>{' '}
              and copies the folder path to your clipboard so you can press{' '}
              <strong>Ctrl+V</strong> inside the website file upload dialog.
            </p>

            {/* Existing Customer Files */}
            {customerRecords.length > 0 ? (
              <div className="mt-3">
                <p className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
                  Pick from {selectedCustomer?.name}&apos;s Saved Files ({customerRecords.length})
                </p>
                <div className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {customerRecords.map((rec) => {
                    const checked = selectedExistingPaths.includes(rec.fullPath);
                    return (
                      <label
                        key={rec.id}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleExistingPath(rec.fullPath)}
                            className="h-3.5 w-3.5 accent-indigo-600"
                          />
                          <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {rec.fileName}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] uppercase text-slate-700 dark:bg-white/10 dark:text-slate-300">
                          {rec.category}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Attach New Files (Admit Card / Receipt / Photo / Signature) */}
            <div className="mt-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/60 p-4 text-center transition hover:border-indigo-500 dark:border-white/20 dark:bg-white/[0.03]">
                <Upload className="h-5 w-5 text-indigo-500" />
                <span className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                  Add Photo, Signature, NID PDF, Admit Card or Payment Receipt
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Saved cleanly under customer folder for future re-prints
                </span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files ?? []);
                    if (picked.length > 0) setNewFiles((prev) => [...prev, ...picked]);
                  }}
                />
              </label>
              {newFiles.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {newFiles.map((f, idx) => (
                    <span
                      key={`${f.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-200"
                    >
                      <span>{f.name}</span>
                      <button
                        type="button"
                        onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="font-bold hover:text-rose-500"
                      >
                        x
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveStagingPack()}
                className="cloud-pill-active inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60"
              >
                <FolderPlus className="h-4 w-4" />
                <span>
                  {busy
                    ? 'Saving Pack...'
                    : `Save Pack Under ${selectedCustomer?.name || 'Walk-In General'}`}
                </span>
              </button>
              {!isDesktopApp() ? (
                <span className="self-center text-[11px] text-amber-700 dark:text-amber-300">
                  Tip: Use the Windows Desktop App (.exe) to write real folders on disk.
                </span>
              ) : null}
            </div>

            {packResult ? (
              <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-50/80 p-3.5 dark:bg-emerald-500/10">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Portal Pack Ready ({packResult.savedFiles.length} files saved)</span>
                  </div>
                </div>
                <p className="mt-1.5 break-all font-mono text-[11px] text-slate-800 dark:text-slate-200">
                  {packResult.packFolderPath}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(packResult.packFolderPath, 'folder path')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-900 dark:border-white/15 dark:bg-white/10 dark:text-white"
                  >
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    <span>Copy Folder Path (Ctrl+V)</span>
                  </button>
                  {isDesktopApp() ? (
                    <button
                      type="button"
                      onClick={() => void desktopOpenPath(packResult.packFolderPath)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-900 dark:border-white/15 dark:bg-white/10 dark:text-white"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>Open Pack Folder in Explorer</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
