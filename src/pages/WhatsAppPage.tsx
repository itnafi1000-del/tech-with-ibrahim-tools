import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  FileText,
  FolderOpen,
  KeyRound,
  LogOut,
  MessageCircle,
  Play,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import {
  DEFAULT_SHOP_CONTEXT,
  desktopGetShopContext,
  desktopNotify,
  desktopOpenPath,
  desktopReadFileBase64,
  desktopSaveShopContext,
  isDesktopApp,
  waApprovePrintJob,
  waDismissPrintJob,
  waGetState,
  waLogout,
  waRequestPairingCode,
  waSendMessage,
  waStart,
  waStop,
  waTestAi,
  type ParsedPrintOrder,
  type ShopContextData,
  type WhatsAppPrintJob,
  type WhatsAppStatePayload,
} from '../lib/desktop';

type TabId = 'orders' | 'files' | 'chats' | 'context';

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function WhatsAppPage() {
  const [tab, setTab] = useState<TabId>('orders');
  const [state, setState] = useState<WhatsAppStatePayload>({
    status: { connectionState: 'disconnected', qrDataUrl: null, connectedPhone: null, connectedName: null },
    messages: [],
    files: [],
    printJobs: [],
  });
  const [shopContext, setShopContext] = useState<ShopContextData>(DEFAULT_SHOP_CONTEXT);
  const [contextSavedMsg, setContextSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Pairing code fallback
  const [pairPhone, setPairPhone] = useState('');
  const [pairCode, setPairCode] = useState<string | null>(null);

  // Reply box
  const [replyTarget, setReplyTarget] = useState<string>('');
  const [replyDraft, setReplyDraft] = useState<string>('');

  // Live AI Simulator
  const [simMsg, setSimMsg] = useState('Bhai ei PDF er 2 theke 5 page 3 copy black and white print diben?');
  const [simFile, setSimFile] = useState('assignment.pdf');
  const [simPages, setSimPages] = useState(10);
  const [simResult, setSimResult] = useState<{
    parsedOrder: ParsedPrintOrder | null;
    aiReply: { replyText: string; needsOwner: boolean; providerUsed: string; matchedIntent: string };
  } | null>(null);

  const seenJobsRef = useRef<Set<string>>(new Set());

  const loadContext = useCallback(async () => {
    const ctx = await desktopGetShopContext();
    setShopContext(ctx);
  }, []);

  const pollState = useCallback(async () => {
    if (!isDesktopApp()) return;
    try {
      const next = await waGetState();
      setState(next);
      for (const job of next.printJobs) {
        if (job.status === 'pending' && !seenJobsRef.current.has(job.id)) {
          seenJobsRef.current.add(job.id);
          void desktopNotify(`New Print Order — ${job.customerName}`, job.order.summary);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    void loadContext();
    void pollState();
    if (!isDesktopApp()) return;
    const timer = window.setInterval(() => void pollState(), 2000);
    return () => window.clearInterval(timer);
  }, [loadContext, pollState]);

  const handleConnect = async () => {
    setBusy(true);
    setError(null);
    setPairCode(null);
    try {
      await waStart();
      await pollState();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPairCode = async () => {
    if (!pairPhone.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await waRequestPairingCode(pairPhone.trim());
      setPairCode(res.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setPairCode(null);
    try {
      await waStop();
      await pollState();
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (!window.confirm('Unlink this WhatsApp account and clear saved session?')) return;
    setBusy(true);
    setPairCode(null);
    try {
      await waLogout();
      await pollState();
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAndPrint = async (job: WhatsAppPrintJob) => {
    setError(null);
    try {
      const b64 = await desktopReadFileBase64(job.filePath);
      const rawBytes = base64ToUint8Array(b64);

      if (job.mimeType.includes('pdf') || job.fileName.toLowerCase().endsWith('.pdf')) {
        const srcDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
        const outDoc = await PDFDocument.create();
        const total = srcDoc.getPageCount();
        const targetPages =
          job.order.pages.length > 0
            ? job.order.pages.filter((p) => p >= 1 && p <= total)
            : Array.from({ length: total }, (_, i) => i + 1);
        const indices = targetPages.map((p) => p - 1);
        const copied = await outDoc.copyPages(srcDoc, indices);
        copied.forEach((p) => outDoc.addPage(p));
        const sliced = await outDoc.save();
        const blob = new Blob(
          [sliced.buffer.slice(sliced.byteOffset, sliced.byteOffset + sliced.byteLength) as ArrayBuffer],
          { type: 'application/pdf' },
        );
        const url = URL.createObjectURL(blob);
        const win = window.open(url, '_blank');
        if (win) win.addEventListener('load', () => win.print());
      } else {
        await desktopOpenPath(job.filePath);
      }

      await waApprovePrintJob(job.id);
      await pollState();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDismissJob = async (jobId: string) => {
    await waDismissPrintJob(jobId);
    await pollState();
  };

  const handleSendReply = async (phone: string, text: string, customerName?: string) => {
    if (!phone || !text.trim()) return;
    setError(null);
    try {
      await waSendMessage(phone, text.trim(), customerName);
      setReplyDraft('');
      setReplyTarget('');
      await pollState();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveContext = async () => {
    const saved = await desktopSaveShopContext(shopContext);
    setShopContext(saved);
    setContextSavedMsg('Shop AI Knowledge Base saved successfully.');
    window.setTimeout(() => setContextSavedMsg(null), 3000);
  };

  const handleRunSimulator = async () => {
    setError(null);
    try {
      const res = await waTestAi({
        message: simMsg,
        fileName: simFile.trim() || undefined,
        pageCount: simPages > 0 ? simPages : undefined,
        shopContext,
      });
      setSimResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const pendingJobs = state.printJobs.filter((j) => j.status === 'pending');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-neutral-300 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-950">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="flex items-center gap-2 text-xl font-bold text-neutral-950 dark:text-white">
              <MessageCircle className="h-5 w-5" />
              WhatsApp Automation Hub
            </h1>
            <span className="rounded-full border border-neutral-300 bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200">
              Optional Module
            </span>
          </div>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400 sm:text-sm">
            Scan QR code or use an 8-digit pairing code to connect your shop WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-neutral-50 px-3 py-1 text-xs font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white">
            <span
              className={`h-2 w-2 rounded-full ${
                state.status.connectionState === 'connected'
                  ? 'bg-emerald-500'
                  : state.status.connectionState === 'qr' ||
                      state.status.connectionState === 'connecting'
                    ? 'bg-amber-500'
                    : 'bg-neutral-400'
              }`}
            />
            {state.status.connectionState.toUpperCase()}
            {state.status.connectedPhone ? ` (${state.status.connectedPhone})` : ''}
          </span>

          {isDesktopApp() ? (
            state.status.connectionState === 'disconnected' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConnect()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                <Play className="h-3.5 w-3.5" />
                Connect WhatsApp
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDisconnect()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-900"
                >
                  <Square className="h-3.5 w-3.5" />
                  Disconnect
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-neutral-700 dark:text-red-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Unlink
                </button>
              </>
            )
          ) : null}
        </div>
      </div>

      {!isDesktopApp() ? (
        <div className="rounded-2xl border border-neutral-300 bg-neutral-50 p-4 text-xs text-neutral-800 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
          <strong>Desktop Feature:</strong> Live WhatsApp QR connection runs inside the <strong>Tech With Ibrahim Tools Windows Desktop App (.exe)</strong>. You can still configure your Shop AI Knowledge Base below.
        </div>
      ) : null}

      {error || state.status.lastError ? (
        <div className="rounded-xl border border-red-400 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
          {error || state.status.lastError}
        </div>
      ) : null}

      {/* Connecting state */}
      {isDesktopApp() && state.status.connectionState === 'connecting' ? (
        <div className="flex flex-col items-center rounded-2xl border border-neutral-300 bg-white p-8 text-center dark:border-neutral-800 dark:bg-neutral-950">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-neutral-900 dark:text-white" />
          <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
            Generating WhatsApp QR Code...
          </h2>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            Usually appears within 2–5 seconds. Make sure your PC is online.
          </p>
        </div>
      ) : null}

      {/* Live QR Card */}
      {state.status.connectionState === 'qr' && state.status.qrDataUrl ? (
        <div className="grid gap-4 rounded-2xl border border-neutral-950 bg-white p-6 shadow-md md:grid-cols-2 dark:border-white dark:bg-neutral-950">
          <div className="flex flex-col items-center text-center">
            <QrCode className="mb-2 h-6 w-6 text-neutral-950 dark:text-white" />
            <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
              Option 1: Scan QR Code
            </h2>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              WhatsApp on Phone → Linked Devices → Link a Device
            </p>
            <img
              src={state.status.qrDataUrl}
              alt="WhatsApp Login QR"
              className="mt-4 h-60 w-60 rounded-xl border-2 border-neutral-950 bg-white p-2"
            />
          </div>

          <div className="flex flex-col justify-center border-t border-neutral-200 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-neutral-800">
            <KeyRound className="mb-2 h-5 w-5 text-neutral-950 dark:text-white" />
            <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
              Option 2: Link with 8-Digit Code
            </h2>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              On your phone choose &ldquo;Link with phone number instead&rdquo; and enter this code.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="tel"
                value={pairPhone}
                onChange={(e) => setPairPhone(e.target.value)}
                placeholder="e.g. 01712345678"
                className="flex-1 rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
              <button
                type="button"
                disabled={busy || !pairPhone.trim()}
                onClick={() => void handleRequestPairCode()}
                className="rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-40 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                Get Code
              </button>
            </div>
            {pairCode ? (
              <div className="mt-4 rounded-xl border-2 border-neutral-950 bg-neutral-100 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-widest text-neutral-950 dark:border-white dark:bg-neutral-900 dark:text-white">
                {pairCode}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-2 dark:border-neutral-800">
        {(
          [
            { id: 'orders', label: `Print Orders (${pendingJobs.length})`, icon: Printer },
            { id: 'files', label: `Files Inbox (${state.files.length})`, icon: FileText },
            { id: 'chats', label: `Chats & AI Drafts (${state.messages.length})`, icon: MessageCircle },
            { id: 'context', label: 'Shop AI Knowledge Base', icon: Bot },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-black'
                  : 'border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
        {isDesktopApp() ? (
          <button
            type="button"
            onClick={() => void pollState()}
            className="ml-auto inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        ) : null}
      </div>

      {/* TAB 1: Print Orders */}
      {tab === 'orders' ? (
        <div className="space-y-3">
          {state.printJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-xs text-neutral-600 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-400">
              No WhatsApp print orders yet. When a customer sends a PDF or photo with instructions like &ldquo;pages 2-5, 3 copies B&amp;W&rdquo;, it will appear here with a desktop notification for 1-click approval.
            </div>
          ) : (
            state.printJobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold text-white uppercase dark:bg-white dark:text-black">
                      {job.status}
                    </span>
                    <span className="text-sm font-bold text-neutral-950 dark:text-white">
                      {job.customerName} ({job.customerPhone})
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    {job.order.summary}
                    {job.order.estimatedCostBdt !== null ? ` · Est. BDT ${job.order.estimatedCostBdt}` : ''}
                  </p>
                  {job.order.rawText ? (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      Message: &ldquo;{job.order.rawText}&rdquo;
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {job.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleApproveAndPrint(job)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept &amp; Print
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDismissJob(job.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300"
                      >
                        <XCircle className="h-4 w-4" />
                        Dismiss
                      </button>
                    </>
                  ) : null}
                  {isDesktopApp() ? (
                    <button
                      type="button"
                      onClick={() => void desktopOpenPath(job.filePath)}
                      className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200"
                    >
                      <FolderOpen className="h-4 w-4" />
                      Show File
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* TAB 2: Files Inbox */}
      {tab === 'files' ? (
        <div className="space-y-2">
          {state.files.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-xs text-neutral-600 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-400">
              All files received on WhatsApp will be saved automatically to each customer&apos;s Windows folder and listed here.
            </div>
          ) : (
            state.files.map((f) => (
              <div
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-300 bg-white p-3.5 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-neutral-950 dark:text-white">
                    {f.fileName}
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    {f.customerName} ({f.customerPhone}) · {(f.sizeBytes / 1024).toFixed(1)} KB
                    {f.pageCount ? ` · ${f.pageCount} pages` : ''}
                  </p>
                </div>
                {isDesktopApp() ? (
                  <button
                    type="button"
                    onClick={() => void desktopOpenPath(f.savedPath)}
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Open in Explorer
                  </button>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* TAB 3: Chats & AI Drafts */}
      {tab === 'chats' ? (
        <div className="space-y-3">
          {state.messages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-xs text-neutral-600 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-400">
              No WhatsApp messages yet.
            </div>
          ) : (
            state.messages.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-950 dark:text-white">
                    {m.direction === 'out' ? 'You -> ' : ''}
                    {m.customerName} ({m.customerPhone})
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {new Date(m.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-neutral-800 dark:text-neutral-200">{m.text}</p>
                {m.aiDraftReply && !m.aiReplied ? (
                  <div className="mt-3 rounded-xl border border-neutral-300 bg-neutral-100 p-3 dark:border-neutral-700 dark:bg-neutral-900">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-neutral-950 dark:text-white">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Suggested Reply (Draft)
                    </div>
                    <p className="text-xs text-neutral-800 dark:text-neutral-200">{m.aiDraftReply}</p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleSendReply(m.customerPhone, m.aiDraftReply!, m.customerName)
                      }
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-3 py-1 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black"
                    >
                      <Send className="h-3 w-3" />
                      Send Reply
                    </button>
                  </div>
                ) : null}
                {m.direction === 'in' ? (
                  <div className="mt-2">
                    {replyTarget === m.id ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          placeholder="Type manual reply..."
                          className="flex-1 rounded-lg border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSendReply(m.customerPhone, replyDraft, m.customerName)}
                          className="rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-black"
                        >
                          Send
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTarget(m.id);
                          setReplyDraft('');
                        }}
                        className="text-xs font-semibold text-neutral-900 underline dark:text-white"
                      >
                        Reply manually
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* TAB 4: Shop AI Knowledge Base */}
      {tab === 'context' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-neutral-300 bg-white p-5 lg:col-span-7 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
                Shop AI Context &amp; Services (shop-context.json)
              </h2>
              <button
                type="button"
                onClick={() => void handleSaveContext()}
                className="rounded-xl bg-neutral-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                Save Knowledge Base
              </button>
            </div>
            {contextSavedMsg ? (
              <p className="rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-black">
                {contextSavedMsg}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Shop Name</span>
                <input
                  value={shopContext.shopName}
                  onChange={(e) => setShopContext({ ...shopContext, shopName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Owner Name</span>
                <input
                  value={shopContext.ownerName}
                  onChange={(e) => setShopContext({ ...shopContext, ownerName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Shop Address</span>
                <input
                  value={shopContext.address}
                  onChange={(e) => setShopContext({ ...shopContext, address: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Contact Phone</span>
                <input
                  value={shopContext.phone}
                  onChange={(e) => setShopContext({ ...shopContext, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Opening Hours</span>
                <input
                  value={shopContext.openingHours}
                  onChange={(e) => setShopContext({ ...shopContext, openingHours: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Weekly Off-Day</span>
                <input
                  value={shopContext.weeklyOffDay}
                  onChange={(e) => setShopContext({ ...shopContext, weeklyOffDay: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">bKash Number</span>
                <input
                  value={shopContext.paymentNumbers.bkash}
                  onChange={(e) =>
                    setShopContext({
                      ...shopContext,
                      paymentNumbers: { ...shopContext.paymentNumbers, bkash: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              </label>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-900 dark:text-white">
                  Services &amp; Pricing (Toggle ON/OFF per your shop)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setShopContext({
                      ...shopContext,
                      services: [
                        ...shopContext.services,
                        {
                          id: `svc_${Date.now()}`,
                          name: 'New Service',
                          price: 'BDT 50',
                          enabled: true,
                          keywords: [],
                          notes: '',
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-neutral-200 px-2 py-1 text-[11px] font-semibold text-neutral-900 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-white"
                >
                  <Plus className="h-3 w-3" /> Add Service
                </button>
              </div>
              <div className="space-y-2">
                {shopContext.services.map((svc, i) => (
                  <div
                    key={svc.id}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl border border-neutral-200 p-2 dark:border-neutral-800"
                  >
                    <input
                      type="checkbox"
                      checked={svc.enabled}
                      onChange={(e) => {
                        const next = [...shopContext.services];
                        next[i] = { ...svc, enabled: e.target.checked };
                        setShopContext({ ...shopContext, services: next });
                      }}
                      className="col-span-1 h-4 w-4 accent-neutral-950 dark:accent-white"
                    />
                    <input
                      value={svc.name}
                      onChange={(e) => {
                        const next = [...shopContext.services];
                        next[i] = { ...svc, name: e.target.value };
                        setShopContext({ ...shopContext, services: next });
                      }}
                      placeholder="Service name"
                      className="col-span-4 rounded-lg border border-neutral-300 bg-neutral-50 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                    />
                    <input
                      value={svc.price}
                      onChange={(e) => {
                        const next = [...shopContext.services];
                        next[i] = { ...svc, price: e.target.value };
                        setShopContext({ ...shopContext, services: next });
                      }}
                      placeholder="Price"
                      className="col-span-3 rounded-lg border border-neutral-300 bg-neutral-50 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                    />
                    <input
                      value={svc.keywords.join(', ')}
                      onChange={(e) => {
                        const next = [...shopContext.services];
                        next[i] = {
                          ...svc,
                          keywords: e.target.value
                            .split(',')
                            .map((k) => k.trim())
                            .filter(Boolean),
                        };
                        setShopContext({ ...shopContext, services: next });
                      }}
                      placeholder="keywords"
                      className="col-span-3 rounded-lg border border-neutral-300 bg-neutral-50 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShopContext({
                          ...shopContext,
                          services: shopContext.services.filter((s) => s.id !== svc.id),
                        })
                      }
                      className="col-span-1 flex justify-center text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <label className="block text-xs">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                Custom Shop Rules / FAQ Context
              </span>
              <textarea
                rows={3}
                value={shopContext.customRules}
                onChange={(e) => setShopContext({ ...shopContext, customRules: e.target.value })}
                className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
            </label>

            <div className="grid gap-3 border-t border-neutral-200 pt-3 sm:grid-cols-2 dark:border-neutral-800">
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Reply Mode</span>
                <select
                  value={shopContext.replyMode}
                  onChange={(e) =>
                    setShopContext({
                      ...shopContext,
                      replyMode: e.target.value as ShopContextData['replyMode'],
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                >
                  <option value="off">OFF (Receive files only)</option>
                  <option value="draft">Draft Only (Review before sending)</option>
                  <option value="auto">Auto-Reply (Grounded facts only)</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">AI Provider</span>
                <select
                  value={shopContext.aiProvider}
                  onChange={(e) =>
                    setShopContext({
                      ...shopContext,
                      aiProvider: e.target.value as ShopContextData['aiProvider'],
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                >
                  <option value="local">Built-in Local Engine (Zero API Key)</option>
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI API</option>
                  <option value="ollama">Local Ollama</option>
                </select>
              </label>
              {shopContext.aiProvider === 'gemini' || shopContext.aiProvider === 'openai' ? (
                <label className="block text-xs sm:col-span-2">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    API Key (stored locally in shop-context.json)
                  </span>
                  <input
                    type="password"
                    value={shopContext.apiKey}
                    onChange={(e) => setShopContext({ ...shopContext, apiKey: e.target.value })}
                    placeholder="Paste API key..."
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  />
                </label>
              ) : null}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-neutral-300 bg-white p-5 lg:col-span-5 dark:border-neutral-800 dark:bg-neutral-950">
            <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-950 dark:text-white">
              <Sparkles className="h-4 w-4" />
              Live AI &amp; Print-Order Simulator
            </h2>
            <textarea
              rows={3}
              value={simMsg}
              onChange={(e) => setSimMsg(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={simFile}
                onChange={(e) => setSimFile(e.target.value)}
                placeholder="Attachment filename"
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
              <input
                type="number"
                value={simPages}
                onChange={(e) => setSimPages(Number(e.target.value))}
                placeholder="PDF pages"
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleRunSimulator()}
              className="w-full rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            >
              Simulate Message
            </button>

            {simResult ? (
              <div className="space-y-3 rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-xs dark:border-neutral-800 dark:bg-black">
                <div>
                  <div className="font-bold text-neutral-950 dark:text-white">
                    Detected Print Order:
                  </div>
                  {simResult.parsedOrder ? (
                    <p className="mt-1 font-medium text-neutral-800 dark:text-neutral-200">
                      {simResult.parsedOrder.summary}
                      {simResult.parsedOrder.estimatedCostBdt !== null
                        ? ` · Est. BDT ${simResult.parsedOrder.estimatedCostBdt}`
                        : ''}
                    </p>
                  ) : (
                    <p className="mt-1 text-neutral-500">No print job detected.</p>
                  )}
                </div>
                <div>
                  <div className="font-bold text-neutral-950 dark:text-white">
                    AI Reply ({simResult.aiReply.providerUsed} · {simResult.aiReply.matchedIntent}):
                  </div>
                  <p className="mt-1 whitespace-pre-line text-neutral-700 dark:text-neutral-300">
                    {simResult.aiReply.replyText}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
