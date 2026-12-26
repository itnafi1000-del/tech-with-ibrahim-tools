import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  Cloud,
  Download,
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
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Webhook,
  XCircle,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import {
  AutoDownloadModal,
  type AutoDownloadRequest,
} from '../components/Desktop/AutoDownloadModal';
import {
  announceTokenSpeech,
  DEFAULT_SHOP_CONTEXT,
  desktopCreatePrintToken,
  desktopDirectPrintFile,
  desktopGetShopContext,
  desktopListPrinters,
  desktopNotify,
  desktopOpenPath,
  desktopReadFileBase64,
  desktopSaveShopContext,
  isDesktopApp,
  waAcceptDownload,
  waApprovePrintJob,
  waCloudApiSend,
  waCloudApiTest,
  waCustomerConfirmJob,
  waDismissPrintJob,
  waGatewaySend,
  waGetState,
  waGetSuggestions,
  waHandoverJob,
  waLogout,
  waMarkJobPrinted,
  waRejectDownload,
  waRequestPairingCode,
  waSendMessage,
  waStart,
  waStop,
  waTestAi,
  waUpdateDownloadPolicy,
  waWebhookTest,
  type DownloadPolicy,
  type ParsedPrintOrder,
  type ShopContextData,
  type WhatsAppMessage,
  type WhatsAppPrintJob,
  type WhatsAppStatePayload,
  type WindowsPrinterInfo,
} from '../lib/desktop';

type TabId = 'chats' | 'orders' | 'files' | 'apis' | 'context';
type SendChannel = 'baileys' | 'meta_cloud' | 'custom_gateway';

interface ConversationThread {
  phone: string;
  name: string;
  messages: WhatsAppMessage[];
  lastMessage: WhatsAppMessage;
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function openSettingsTab(tab: 'profile' | 'api' | 'ai') {
  window.dispatchEvent(new CustomEvent('twi:open-settings', { detail: { tab } }));
}

function humanizeBridgeError(raw: string): { summary: string; isNodeMissing: boolean } {
  if (raw.includes('NODE_RUNTIME_MISSING')) {
    return {
      summary: 'Portable Node.js runtime is needed once to power WhatsApp Bridge on this PC.',
      isNodeMissing: true,
    };
  }
  if (raw.includes('EISDIR')) {
    return {
      summary: 'A Windows path formatting issue occurred while launching the bridge. Please update or click Retry.',
      isNodeMissing: false,
    };
  }
  if (raw.includes('not connected')) {
    return {
      summary: 'WhatsApp is not linked yet. Scan the QR code, or switch channel to Meta Cloud API / Custom Gateway.',
      isNodeMissing: false,
    };
  }
  return {
    summary: raw.length > 180 ? `${raw.slice(0, 180)}...` : raw,
    isNodeMissing: false,
  };
}

export function WhatsAppPage() {
  const [tab, setTab] = useState<TabId>('chats');
  const [state, setState] = useState<WhatsAppStatePayload>({
    status: { connectionState: 'disconnected', qrDataUrl: null, connectedPhone: null, connectedName: null },
    messages: [],
    files: [],
    printJobs: [],
    pendingDownloads: [],
    downloadPolicy: 'ask_above_mb',
    maxAutoDownloadMb: 10,
  });
  const [shopContext, setShopContext] = useState<ShopContextData>(DEFAULT_SHOP_CONTEXT);
  const [contextSavedMsg, setContextSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloadReq, setDownloadReq] = useState<AutoDownloadRequest | null>(null);

  // Pairing code fallback
  const [pairPhone, setPairPhone] = useState('');
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [printers, setPrinters] = useState<WindowsPrinterInfo[]>([]);
  const [targetPrinter, setTargetPrinter] = useState<string>('');

  // Live 2-Column Chat & Reply composer
  const [selectedPhone, setSelectedPhone] = useState<string>('');
  const [composerPhone, setComposerPhone] = useState<string>('');
  const [composerText, setComposerText] = useState<string>('');
  const [composerChannel, setComposerChannel] = useState<SendChannel>('baileys');
  const [generatingAiDraft, setGeneratingAiDraft] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [extraSuggestions, setExtraSuggestions] = useState<Record<string, string[]>>({});

  // Meta Cloud API & Custom Gateway test panel
  const [apiPhone, setApiPhone] = useState('');
  const [apiText, setApiText] = useState('');
  const [apiTemplate, setApiTemplate] = useState('');
  const [apiStatus, setApiStatus] = useState<string | null>(null);

  // Live AI Simulator
  const [simMsg, setSimMsg] = useState('Bhai PDF 2-5 pages, 3 copies black and white print please');
  const [simFile, setSimFile] = useState('assignment.pdf');
  const [simPages, setSimPages] = useState(10);
  const [simResult, setSimResult] = useState<{
    parsedOrder: ParsedPrintOrder | null;
    aiReply: {
      replyText: string;
      needsOwner: boolean;
      providerUsed: string;
      matchedIntent: string;
      smartSuggestions?: string[];
    };
  } | null>(null);

  const seenJobsRef = useRef<Set<string>>(new Set());

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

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
    if (isDesktopApp()) {
      void desktopListPrinters()
        .then((list) => {
          setPrinters(list);
          const def = list.find((p) => p.isDefault);
          setTargetPrinter((prev) => prev || def?.name || list[0]?.name || '');
        })
        .catch(() => {});
    }
    if (!isDesktopApp()) return;
    const timer = window.setInterval(() => void pollState(), 2500);
    return () => window.clearInterval(timer);
  }, [loadContext, pollState]);

  // Group messages into customer conversation threads
  const threads = useMemo<ConversationThread[]>(() => {
    const map = new Map<string, WhatsAppMessage[]>();
    for (const m of state.messages) {
      const key = m.customerPhone || 'unknown';
      const arr = map.get(key) ?? [];
      arr.push(m);
      map.set(key, arr);
    }
    const list: ConversationThread[] = [];
    for (const [phone, msgs] of map.entries()) {
      const sorted = [...msgs].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      const last = sorted[sorted.length - 1];
      const latestIn = [...sorted].reverse().find((x) => x.direction === 'in');
      list.push({
        phone,
        name: latestIn?.customerName || last.customerName || phone,
        messages: sorted,
        lastMessage: last,
      });
    }
    list.sort((a, b) => b.lastMessage.timestamp.localeCompare(a.lastMessage.timestamp));
    return list;
  }, [state.messages]);

  useEffect(() => {
    if (!selectedPhone && threads.length > 0) {
      setSelectedPhone(threads[0].phone);
      setComposerPhone(threads[0].phone);
    }
  }, [threads, selectedPhone]);

  const activeThread = useMemo(
    () => threads.find((t) => t.phone === selectedPhone) ?? null,
    [threads, selectedPhone],
  );

  const latestIncoming = useMemo(() => {
    if (!activeThread) return null;
    return [...activeThread.messages].reverse().find((m) => m.direction === 'in') ?? null;
  }, [activeThread]);

  const activeSuggestions = useMemo(() => {
    if (!latestIncoming) return [];
    if (latestIncoming.smartSuggestions && latestIncoming.smartSuggestions.length > 0) {
      return latestIncoming.smartSuggestions;
    }
    return extraSuggestions[latestIncoming.id] ?? [];
  }, [latestIncoming, extraSuggestions]);

  const updateAiQuickSetting = async (patch: Partial<ShopContextData>) => {
    const next = { ...shopContext, ...patch };
    setShopContext(next);
    try {
      const saved = await desktopSaveShopContext(next);
      setShopContext(saved);
      flashNotice(
        `AI setting saved: ${saved.replyMode.toUpperCase()} · ${saved.aiProvider.toUpperCase()}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleConnect = async () => {
    setBusy(true);
    setError(null);
    setPairCode(null);
    try {
      await waStart();
      await pollState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      if (msg.includes('NODE_RUNTIME_MISSING')) {
        setDownloadReq({
          kind: 'node-runtime',
          reason: 'Node.js is not installed on this PC yet. Allow this one-time private download so WhatsApp QR & APIs run smoothly.',
        });
      }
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
      const printer = targetPrinter || undefined;
      if (isDesktopApp()) {
        await desktopDirectPrintFile(job.filePath, printer, job.order.copies || 1);
        const updatedJob = await waMarkJobPrinted(job.id, printer);
        const token = updatedJob.tokenNumber || job.tokenNumber;
        const tokEntry = await desktopCreatePrintToken({
          customerId: job.customerId,
          customerName: job.customerName,
          customerPhone: job.customerPhone,
          fileName: job.fileName,
          filePath: job.filePath,
          printerName: printer,
          copies: job.order.copies || 1,
          summary: job.order.summary,
          source: 'whatsapp',
          status: 'printed',
          whatsappJobId: job.id,
        });
        const displayToken = token || tokEntry.tokenNumber;
        announceTokenSpeech(displayToken, job.customerName);
        await desktopNotify(
          `Print Complete — Token ${displayToken}`,
          `Hand over ${job.fileName} to ${job.customerName}. (Token NOT printed on document.)`,
        );
        await pollState();
        flashNotice(`Printed directly (no token on doc)! Ready Pickup Token: ${displayToken}`);
        return;
      }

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
      flashNotice('Print order accepted and sent to print viewer.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCustomerConfirmOnBehalf = async (jobId: string) => {
    setError(null);
    try {
      const updated = await waCustomerConfirmJob(jobId);
      await pollState();
      flashNotice(`Confirmed for customer! Reference Token: ${updated.tokenNumber || 'assigned'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleHandoverJob = async (jobId: string, tokenNum?: string) => {
    setError(null);
    try {
      await waHandoverJob(jobId);
      await pollState();
      flashNotice(`Marked Token ${tokenNum || ''} as handed over!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDismissJob = async (jobId: string) => {
    await waDismissPrintJob(jobId);
    await pollState();
  };

  const handleSendReply = async (phone: string, text: string, customerName?: string, channel?: SendChannel) => {
    const cleanPhone = phone.trim();
    const cleanText = text.trim();
    if (!cleanPhone || !cleanText) return;
    setError(null);
    setSendingReply(true);
    const ch = channel ?? composerChannel;
    try {
      if (ch === 'meta_cloud') {
        const res = await waCloudApiSend(cleanPhone, cleanText);
        if (!res.ok) throw new Error(res.error || 'Meta Cloud API rejected the message.');
      } else if (ch === 'custom_gateway') {
        const res = await waGatewaySend(cleanPhone, cleanText);
        if (!res.ok) throw new Error(`Custom Gateway returned HTTP ${res.status}.`);
      } else {
        await waSendMessage(cleanPhone, cleanText, customerName);
      }
      setComposerText('');
      await pollState();
      flashNotice(`Reply sent via ${ch.replace('_', ' ')} to ${customerName || cleanPhone}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSendingReply(false);
    }
  };

  const handleAiDraftForComposer = async () => {
    const sourceMsg = latestIncoming?.text || composerText.trim() || 'Hello, what services do you offer?';
    setGeneratingAiDraft(true);
    setError(null);
    try {
      const res = await waTestAi({
        message: sourceMsg,
        fileName: latestIncoming?.fileName,
        pageCount: latestIncoming?.pageCount,
        shopContext,
      });
      setComposerText(res.aiReply.replyText);
      if (latestIncoming && res.aiReply.smartSuggestions?.length) {
        setExtraSuggestions((prev) => ({
          ...prev,
          [latestIncoming.id]: res.aiReply.smartSuggestions!,
        }));
      }
      flashNotice(`AI (${res.aiReply.providerUsed}) wrote a reply draft — review and click Send!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGeneratingAiDraft(false);
    }
  };

  const handleFetchSuggestions = async (m: WhatsAppMessage) => {
    const list = await waGetSuggestions(m.text, m.customerName, Boolean(m.fileName));
    setExtraSuggestions((prev) => ({ ...prev, [m.id]: list }));
  };

  const handlePolicyChange = async (policy: DownloadPolicy) => {
    try {
      await waUpdateDownloadPolicy(policy, state.maxAutoDownloadMb ?? 10);
      await pollState();
      flashNotice(`Incoming file permission updated: ${policy}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveContext = async () => {
    const saved = await desktopSaveShopContext(shopContext);
    setShopContext(saved);
    setContextSavedMsg('Shop AI Knowledge Base saved (API keys live securely in Settings -> API Keys).');
    window.setTimeout(() => setContextSavedMsg(null), 3500);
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

  const handleMetaTest = async () => {
    setApiStatus(null);
    try {
      const res = await waCloudApiTest();
      setApiStatus(res.ok ? `Meta Cloud API Connected: ${JSON.stringify(res.data)}` : `Failed: ${res.error}`);
    } catch (err) {
      setApiStatus(`Meta Test Failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleMetaSend = async () => {
    setApiStatus(null);
    try {
      const res = await waCloudApiSend(apiPhone, apiText, apiTemplate || undefined);
      setApiStatus(res.ok ? 'Message sent via official Meta WhatsApp Cloud API.' : `Failed: ${res.error}`);
      await pollState();
    } catch (err) {
      setApiStatus(`Meta Send Failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleGatewaySend = async () => {
    setApiStatus(null);
    try {
      const res = await waGatewaySend(apiPhone, apiText);
      setApiStatus(res.ok ? `Sent via Custom Gateway (HTTP ${res.status}).` : `Gateway returned HTTP ${res.status}`);
      await pollState();
    } catch (err) {
      setApiStatus(`Gateway Send Failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleWebhookPing = async () => {
    setApiStatus(null);
    try {
      const res = await waWebhookTest();
      setApiStatus(
        res.ok
          ? `Signed HMAC-SHA256 webhook delivered (HTTP ${res.status}).`
          : `Webhook failed: ${res.error || res.status}`,
      );
    } catch (err) {
      setApiStatus(`Webhook Failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const pendingJobs = state.printJobs.filter(
    (j) => j.status === 'pending' || j.status === 'awaiting_customer',
  );
  const pendingDownloads = (state.pendingDownloads ?? []).filter((d) => d.status === 'pending');
  const rawErr = error || state.status.lastError || '';
  const friendlyErr = rawErr ? humanizeBridgeError(rawErr) : null;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="cloud-glass-card flex flex-wrap items-start justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="cloud-pill-active flex h-9 w-9 items-center justify-center rounded-xl">
              <MessageCircle className="h-4 w-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-950 dark:text-white">
              WhatsApp Automation Hub
            </h1>
            <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
              Live Reply + AI Auto-Reply
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Read customer messages, reply manually or with 1-click AI drafts, or turn on automatic AI replies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-white/[0.05] dark:text-white">
            <span
              className={`h-2 w-2 rounded-full ${
                state.status.connectionState === 'connected'
                  ? 'bg-emerald-500'
                  : state.status.connectionState === 'qr' || state.status.connectionState === 'connecting'
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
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
                className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <Square className="h-3.5 w-3.5" />
                  Disconnect
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/40 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Unlink
                </button>
              </>
            )
          ) : null}
        </div>
      </div>

      {/* Always-Visible AI Auto-Reply & API Quick Control Strip */}
      <div className="cloud-glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Bot className="h-4 w-4 text-indigo-500" />
            AI Reply Mode:
          </span>
          {(
            [
              ['off', 'OFF'],
              ['draft', 'Draft & Suggestions'],
              ['auto', 'AI Auto-Reply ON'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => void updateAiQuickSetting({ replyMode: mode })}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                shopContext.replyMode === mode
                  ? mode === 'auto'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'cloud-pill-active'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-[#141422] dark:text-slate-300 dark:hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={shopContext.aiProvider}
            onChange={(e) =>
              void updateAiQuickSetting({
                aiProvider: e.target.value as ShopContextData['aiProvider'],
              })
            }
            aria-label="Active AI Reply Engine"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
          >
            <option value="local">Local AI (Free, No Key)</option>
            <option value="gemini">Google Gemini API</option>
            <option value="openai">OpenAI GPT API</option>
            <option value="anthropic">Anthropic Claude API</option>
            <option value="openrouter">OpenRouter API</option>
            <option value="ollama">Local Ollama</option>
          </select>

          <button
            type="button"
            onClick={() => openSettingsTab('api')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25"
          >
            <KeyRound className="h-3.5 w-3.5" />
            API Keys
          </button>
        </div>
      </div>

      {!isDesktopApp() ? (
        <div className="cloud-glass-card rounded-2xl p-4 text-xs text-slate-700 dark:text-slate-300">
          <strong>Desktop Feature:</strong> Live WhatsApp QR, Meta Cloud API bridge, and signed webhooks run inside the <strong>Tech With Ibrahim Tools Windows Desktop App (.exe)</strong>. You can preview replies &amp; Shop AI Context below.
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      ) : null}

      {friendlyErr ? (
        <div className="cloud-glass-card rounded-2xl border-red-400/40 bg-red-50/90 p-4 text-xs text-red-900 dark:bg-red-500/10 dark:text-red-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">{friendlyErr.summary}</p>
            <div className="flex gap-2">
              {friendlyErr.isNodeMissing ? (
                <button
                  type="button"
                  onClick={() =>
                    setDownloadReq({
                      kind: 'node-runtime',
                      reason: 'Allow downloading the official portable Node.js runtime once to enable WhatsApp automation.',
                    })
                  }
                  className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" />
                  Allow &amp; Download Runtime
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void handleConnect()}
                className="rounded-xl border border-red-400/50 px-3 py-1.5 text-xs font-semibold hover:bg-red-500/10"
              >
                Retry
              </button>
            </div>
          </div>
          {rawErr !== friendlyErr.summary ? (
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] opacity-75">Technical details</summary>
              <pre className="mt-1 overflow-x-auto rounded-lg bg-black/10 p-2 text-[10px] dark:bg-black/30">
                {rawErr}
              </pre>
            </details>
          ) : null}
        </div>
      ) : null}

      {/* Connecting spinner */}
      {isDesktopApp() && state.status.connectionState === 'connecting' ? (
        <div className="cloud-glass-card flex flex-col items-center rounded-2xl p-8 text-center">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-indigo-500" />
          <h2 className="text-sm font-bold text-slate-950 dark:text-white">
            Generating WhatsApp QR Code...
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Usually appears within 2–5 seconds. Make sure your PC is online.
          </p>
        </div>
      ) : null}

      {/* Live QR Card */}
      {state.status.connectionState === 'qr' && state.status.qrDataUrl ? (
        <div className="cloud-glass-card grid gap-4 rounded-2xl border-indigo-500/40 p-6 md:grid-cols-2">
          <div className="flex flex-col items-center text-center">
            <QrCode className="mb-2 h-6 w-6 text-indigo-500" />
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Option 1: Scan QR Code
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              WhatsApp on Phone → Linked Devices → Link a Device
            </p>
            <img
              src={state.status.qrDataUrl}
              alt="WhatsApp Login QR"
              className="mt-4 h-60 w-60 rounded-2xl border-4 border-indigo-500/30 bg-white p-2 shadow-xl"
            />
          </div>

          <div className="flex flex-col justify-center border-t border-slate-200 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-white/[0.08]">
            <KeyRound className="mb-2 h-5 w-5 text-indigo-500" />
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Option 2: Link with 8-Digit Code
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              On your phone choose &ldquo;Link with phone number instead&rdquo; and enter this code.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="tel"
                value={pairPhone}
                onChange={(e) => setPairPhone(e.target.value)}
                placeholder="e.g. 01712345678"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-400 dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400"
              />
              <button
                type="button"
                disabled={busy || !pairPhone.trim()}
                onClick={() => void handleRequestPairCode()}
                className="cloud-pill-active rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-40"
              >
                Get Code
              </button>
            </div>
            {pairCode ? (
              <div className="mt-4 rounded-xl border border-indigo-500/50 bg-indigo-500/10 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-widest text-indigo-700 dark:text-indigo-200">
                {pairCode}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Tabs */}
      <div className="cloud-glass-card flex flex-wrap items-center gap-1.5 rounded-2xl p-2">
        {(
          [
            { id: 'chats', label: `Chats & Reply (${threads.length})`, icon: Sparkles },
            { id: 'orders', label: `Print Orders (${pendingJobs.length})`, icon: Printer },
            { id: 'files', label: `Files Inbox (${state.files.length})`, icon: FileText },
            { id: 'apis', label: 'APIs & Webhooks', icon: Cloud },
            { id: 'context', label: 'AI Knowledge Base', icon: Bot },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? 'cloud-pill-active'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.08]'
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
            className="ml-auto inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/[0.08]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        ) : null}
      </div>

      {/* TAB 1 (PRIMARY): 2-Column Live Customer Inbox & Direct/AI Reply Console */}
      {tab === 'chats' ? (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: Customer Conversations List */}
          <div className="cloud-glass-card flex h-[540px] flex-col overflow-hidden rounded-2xl lg:col-span-4">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
              <h2 className="text-xs font-bold text-slate-950 dark:text-white">
                Customer Messages ({threads.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedPhone('');
                  setComposerPhone('');
                  setComposerText('');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 px-2 py-1 text-[10px] font-bold text-indigo-700 hover:bg-indigo-500/25 dark:text-indigo-200"
              >
                <Plus className="h-3 w-3" /> New Reply
              </button>
            </div>
            <div className="pane-scroll flex-1 space-y-1 overflow-y-auto p-2">
              {threads.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No incoming customer chats yet. When a customer messages your WhatsApp or Meta Cloud API, their conversation appears here automatically.
                </div>
              ) : (
                threads.map((t) => {
                  const active = selectedPhone === t.phone;
                  return (
                    <button
                      key={t.phone}
                      type="button"
                      onClick={() => {
                        setSelectedPhone(t.phone);
                        setComposerPhone(t.phone);
                      }}
                      className={`w-full rounded-xl p-3 text-left transition ${
                        active
                          ? 'cloud-pill-active'
                          : 'hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold">{t.name}</span>
                        <span className="shrink-0 text-[10px] opacity-75">
                          {t.messages.length}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] opacity-80">{t.phone}</p>
                      <p className="mt-1 truncate text-[11px] opacity-90">
                        {t.lastMessage.direction === 'out' ? 'You/AI: ' : ''}
                        {t.lastMessage.text}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Live Chat Thread + Smart Suggestions + Always-Ready Reply Box */}
          <div className="cloud-glass-card flex h-[540px] flex-col overflow-hidden rounded-2xl lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  {activeThread ? `${activeThread.name} (${activeThread.phone})` : 'Send Reply / Start Conversation'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {shopContext.replyMode === 'auto'
                    ? `AI Auto-Reply is ON (${shopContext.aiProvider.toUpperCase()})`
                    : `AI Draft & 3 Suggestions ready (${shopContext.aiProvider.toUpperCase()})`}
                </p>
              </div>
              {latestIncoming ? (
                <button
                  type="button"
                  onClick={() => void handleFetchSuggestions(latestIncoming)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200"
                >
                  <Sparkles className="h-3 w-3" /> Refresh Suggestions
                </button>
              ) : null}
            </div>

            {/* Thread Messages */}
            <div className="pane-scroll flex-1 space-y-2.5 overflow-y-auto p-4">
              {!activeThread ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
                  <MessageCircle className="mb-2 h-8 w-8 opacity-40" />
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    Type any phone number and reply below
                  </p>
                  <p className="mt-1 max-w-sm">
                    Select a customer on the left once messages arrive, or click &ldquo;AI Write Reply&rdquo; to generate an instant grounded answer.
                  </p>
                </div>
              ) : (
                activeThread.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.direction === 'out' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.direction === 'out'
                          ? 'cloud-pill-active'
                          : 'border border-slate-200 bg-slate-100 text-slate-900 dark:border-white/10 dark:bg-[#161625] dark:text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-line">{m.text}</p>
                      <div className="mt-1 flex items-center gap-2 text-[9px] opacity-75">
                        <span>{new Date(m.timestamp).toLocaleTimeString()}</span>
                        {m.aiReplied ? (
                          <span className="rounded bg-white/20 px-1.5 py-0.5 font-bold">
                            AI Auto-Replied
                          </span>
                        ) : null}
                        {m.channel ? (
                          <span className="uppercase">{m.channel.replace('_', ' ')}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Always-On 3 Smart Suggestions Strip */}
            {activeSuggestions.length > 0 ? (
              <div className="border-t border-slate-200 bg-indigo-50/70 px-3 py-2 dark:border-white/[0.08] dark:bg-indigo-500/10">
                <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold text-indigo-700 uppercase dark:text-indigo-200">
                  <Sparkles className="h-3 w-3" />
                  3 Quick Reply Suggestions (Click to Edit or Send)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeSuggestions.map((sug, idx) => (
                    <div
                      key={idx}
                      className="flex max-w-full items-center gap-1 rounded-lg border border-indigo-300/50 bg-white px-2 py-1 text-[11px] text-slate-900 dark:border-white/15 dark:bg-[#141422] dark:text-slate-100"
                    >
                      <button
                        type="button"
                        onClick={() => setComposerText(sug)}
                        className="max-w-[260px] truncate text-left hover:text-indigo-600 dark:hover:text-indigo-300"
                        title={sug}
                      >
                        {sug}
                      </button>
                      <button
                        type="button"
                        disabled={sendingReply || !composerPhone.trim()}
                        onClick={() =>
                          void handleSendReply(composerPhone, sug, activeThread?.name)
                        }
                        className="cloud-pill-active shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold"
                      >
                        Send
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Always-Ready Reply Composer */}
            <div className="space-y-2 border-t border-slate-200 bg-white/80 p-3 dark:border-white/[0.08] dark:bg-[#0e0d16]">
              <div className="flex flex-wrap gap-2">
                <input
                  type="tel"
                  value={composerPhone}
                  onChange={(e) => setComposerPhone(e.target.value)}
                  placeholder="Customer phone (e.g. 01712345678)"
                  className="min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#1b1b2e]"
                />
                <select
                  value={composerChannel}
                  onChange={(e) => setComposerChannel(e.target.value as SendChannel)}
                  aria-label="Reply delivery channel"
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                >
                  <option value="baileys">Direct WhatsApp</option>
                  <option value="meta_cloud">Meta Cloud API</option>
                  <option value="custom_gateway">Custom Gateway API</option>
                </select>
                <button
                  type="button"
                  disabled={generatingAiDraft}
                  onClick={() => void handleAiDraftForComposer()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/45 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25"
                >
                  <Bot className="h-3.5 w-3.5" />
                  {generatingAiDraft ? 'Writing...' : 'AI Write Reply'}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendReply(composerPhone, composerText, activeThread?.name);
                    }
                  }}
                  placeholder="Type your reply to the customer..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#1b1b2e]"
                />
                <button
                  type="button"
                  disabled={sendingReply || !composerPhone.trim() || !composerText.trim()}
                  onClick={() =>
                    void handleSendReply(composerPhone, composerText, activeThread?.name)
                  }
                  className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sendingReply ? 'Sending...' : 'Send Reply'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: Print Orders (2-Step Customer -> Shopkeeper Confirm + Daily Token) */}
      {tab === 'orders' ? (
        <div className="space-y-3">
          {isDesktopApp() ? (
            <div className="cloud-glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 text-xs">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  Direct Print Target (Unmodified Document — NO Token Stamped)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Customers confirm on WhatsApp first, then you click Confirm &amp; Direct Print.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={targetPrinter}
                  onChange={(e) => setTargetPrinter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                >
                  <option value="">Windows Default Printer</option>
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.brand})
                    </option>
                  ))}
                </select>
                <Link
                  to="/print-center"
                  className="rounded-xl border border-indigo-400/40 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200"
                >
                  Token Queue
                </Link>
              </div>
            </div>
          ) : null}

          {state.printJobs.length === 0 ? (
            <div className="cloud-glass-card rounded-2xl border-dashed p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No WhatsApp print orders yet. When a customer sends a PDF or photo with instructions like &ldquo;pages 2-5, 3 copies B&amp;W&rdquo;, it asks them to confirm and appears here for 1-click direct print.
            </div>
          ) : (
            state.printJobs.map((job) => (
              <div
                key={job.id}
                className="cloud-glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {job.tokenNumber ? (
                      <span className="cloud-pill-active rounded-md px-2 py-0.5 text-[11px] font-extrabold">
                        {job.tokenNumber}
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        job.status === 'awaiting_customer'
                          ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                          : job.status === 'printed'
                            ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                            : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                      }`}
                    >
                      {job.status.replace('_', ' ')}
                    </span>
                    <span className="text-sm font-bold text-slate-950 dark:text-white">
                      {job.customerName} ({job.customerPhone})
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {job.order.summary}
                    {job.order.estimatedCostBdt !== null ? ` · Est. BDT ${job.order.estimatedCostBdt}` : ''}
                  </p>
                  {job.order.rawText ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Message: &ldquo;{job.order.rawText}&rdquo;
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {job.status === 'awaiting_customer' ? (
                    <button
                      type="button"
                      onClick={() => void handleCustomerConfirmOnBehalf(job.id)}
                      className="rounded-xl border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
                    >
                      Confirm on Behalf
                    </button>
                  ) : null}
                  {job.status === 'pending' || job.status === 'awaiting_customer' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleApproveAndPrint(job)}
                        className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                      >
                        <Printer className="h-4 w-4" />
                        Confirm &amp; Direct Print
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDismissJob(job.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300"
                      >
                        <XCircle className="h-4 w-4" />
                        Dismiss
                      </button>
                    </>
                  ) : null}
                  {job.status === 'printed' ? (
                    <>
                      {job.tokenNumber ? (
                        <button
                          type="button"
                          onClick={() => announceTokenSpeech(job.tokenNumber!, job.customerName)}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          Call {job.tokenNumber}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void handleHandoverJob(job.id, job.tokenNumber)}
                        className="cloud-pill-active inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Handed Over
                      </button>
                    </>
                  ) : null}
                  {isDesktopApp() ? (
                    <button
                      type="button"
                      onClick={() => void desktopOpenPath(job.filePath)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200"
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

      {/* TAB 3: Files Inbox + Permission Controls */}
      {tab === 'files' ? (
        <div className="space-y-3">
          <div className="cloud-glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Incoming WhatsApp File Permission:
            </span>
            <select
              value={state.downloadPolicy ?? 'ask_above_mb'}
              onChange={(e) => void handlePolicyChange(e.target.value as DownloadPolicy)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
            >
              <option value="ask_above_mb">Auto-download up to 10 MB (Ask for larger)</option>
              <option value="ask_always">Always Ask Permission Before Downloading</option>
              <option value="auto">Auto-download All Incoming Files</option>
            </select>
          </div>

          {pendingDownloads.length > 0 ? (
            <div className="cloud-glass-card space-y-2 rounded-2xl border-indigo-400/50 p-4">
              <p className="text-xs font-bold text-indigo-600 dark:text-indigo-300">
                Waiting for Your Download Permission ({pendingDownloads.length})
              </p>
              {pendingDownloads.map((pd) => (
                <div
                  key={pd.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{pd.fileName}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      From {pd.customerName} ({pd.customerPhone}) · {(pd.sizeBytes / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        waAcceptDownload(pd.id).then(() => pollState());
                      }}
                      className="cloud-pill-active inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Allow &amp; Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        waRejectDownload(pd.id).then(() => pollState());
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-white/15"
                    >
                      Skip
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {state.files.length === 0 ? (
            <div className="cloud-glass-card rounded-2xl border-dashed p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              All approved WhatsApp files are automatically saved inside each customer&apos;s Windows folder and listed here.
            </div>
          ) : (
            state.files.map((f) => (
              <div
                key={f.id}
                className="cloud-glass-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                    {f.fileName}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {f.customerName} ({f.customerPhone}) · {(f.sizeBytes / 1024).toFixed(1)} KB
                    {f.pageCount ? ` · ${f.pageCount} pages` : ''}
                  </p>
                </div>
                {isDesktopApp() ? (
                  <button
                    type="button"
                    onClick={() => void desktopOpenPath(f.savedPath)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200"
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

      {/* TAB 4: Official Meta Cloud API & Custom REST Webhooks */}
      {tab === 'apis' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="cloud-glass-card space-y-4 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
                  <Cloud className="h-4 w-4 text-indigo-500" />
                  Official Meta Cloud API (v21.0)
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Credentials are stored AES-256-GCM encrypted inside Settings → API Keys.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSettingsTab('api')}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Edit Keys
              </button>
            </div>

            <div className="space-y-2">
              <input
                value={apiPhone}
                onChange={(e) => setApiPhone(e.target.value)}
                placeholder="Recipient Phone (e.g. 01712345678)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#1b1b2e]"
              />
              <textarea
                rows={3}
                value={apiText}
                onChange={(e) => setApiText(e.target.value)}
                placeholder="Message text to send..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#1b1b2e]"
              />
              <input
                value={apiTemplate}
                onChange={(e) => setApiTemplate(e.target.value)}
                placeholder="Optional approved Meta template name (e.g. hello_world)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-[#1b1b2e]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!isDesktopApp()}
                onClick={() => void handleMetaTest()}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 dark:border-white/15 dark:hover:bg-white/10"
              >
                Test Meta Connection
              </button>
              <button
                type="button"
                disabled={!isDesktopApp() || !apiPhone.trim()}
                onClick={() => void handleMetaSend()}
                className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                Send via Meta API
              </button>
            </div>
          </div>

          <div className="cloud-glass-card space-y-4 rounded-2xl p-5">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
                <Webhook className="h-4 w-4 text-indigo-500" />
                Custom REST Gateway &amp; Signed Webhooks
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Outbound events include <code className="font-mono">X-TWI-Signature: sha256=...</code> HMAC-SHA256 verification.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">Inbound Webhook Endpoint:</p>
              <code className="mt-1 block font-mono text-[11px]">
                GET / POST http://127.0.0.1:&lt;bridge-port&gt;/webhooks/meta
              </code>
              <p className="mt-1 text-[11px]">
                Protected with timing-safe Verify Token &amp; <code className="font-mono">X-Hub-Signature-256</code> HMAC checks.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!isDesktopApp() || !apiPhone.trim() || !apiText.trim()}
                onClick={() => void handleGatewaySend()}
                className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                Send via Custom Gateway
              </button>
              <button
                type="button"
                disabled={!isDesktopApp()}
                onClick={() => void handleWebhookPing()}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 dark:border-white/15 dark:hover:bg-white/10"
              >
                Test Signed Webhook
              </button>
            </div>

            {apiStatus ? (
              <div className="rounded-xl border border-indigo-400/35 bg-indigo-500/10 p-3 text-xs font-medium text-indigo-800 dark:text-indigo-200">
                {apiStatus}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* TAB 5: Shop AI Knowledge Base */}
      {tab === 'context' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="cloud-glass-card space-y-4 rounded-2xl p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Shop AI Context &amp; Services
              </h2>
              <button
                type="button"
                onClick={() => void handleSaveContext()}
                className="cloud-pill-active rounded-xl px-4 py-1.5 text-xs font-semibold"
              >
                Save Knowledge Base
              </button>
            </div>
            {contextSavedMsg ? (
              <p className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {contextSavedMsg}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold">Shop Name</span>
                <input
                  value={shopContext.shopName}
                  onChange={(e) => setShopContext({ ...shopContext, shopName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold">Owner Name</span>
                <input
                  value={shopContext.ownerName}
                  onChange={(e) => setShopContext({ ...shopContext, ownerName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold">Shop Address</span>
                <input
                  value={shopContext.address}
                  onChange={(e) => setShopContext({ ...shopContext, address: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold">Contact Phone</span>
                <input
                  value={shopContext.phone}
                  onChange={(e) => setShopContext({ ...shopContext, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold">Opening Hours</span>
                <input
                  value={shopContext.openingHours}
                  onChange={(e) => setShopContext({ ...shopContext, openingHours: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                />
              </label>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Services &amp; Pricing</span>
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
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-200 px-2 py-1 text-[11px] font-semibold dark:bg-white/10"
                >
                  <Plus className="h-3 w-3" /> Add Service
                </button>
              </div>
              {shopContext.services.map((svc, i) => (
                <div
                  key={svc.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 p-2 dark:border-white/10"
                >
                  <input
                    type="checkbox"
                    checked={svc.enabled}
                    onChange={(e) => {
                      const next = [...shopContext.services];
                      next[i] = { ...svc, enabled: e.target.checked };
                      setShopContext({ ...shopContext, services: next });
                    }}
                    className="col-span-1 h-4 w-4 accent-indigo-600"
                  />
                  <input
                    value={svc.name}
                    onChange={(e) => {
                      const next = [...shopContext.services];
                      next[i] = { ...svc, name: e.target.value };
                      setShopContext({ ...shopContext, services: next });
                    }}
                    className="col-span-4 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                  />
                  <input
                    value={svc.price}
                    onChange={(e) => {
                      const next = [...shopContext.services];
                      next[i] = { ...svc, price: e.target.value };
                      setShopContext({ ...shopContext, services: next });
                    }}
                    className="col-span-3 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                  />
                  <input
                    value={svc.keywords.join(', ')}
                    onChange={(e) => {
                      const next = [...shopContext.services];
                      next[i] = {
                        ...svc,
                        keywords: e.target.value.split(',').map((k) => k.trim()).filter(Boolean),
                      };
                      setShopContext({ ...shopContext, services: next });
                    }}
                    className="col-span-3 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShopContext({
                        ...shopContext,
                        services: shopContext.services.filter((s) => s.id !== svc.id),
                      })
                    }
                    className="col-span-1 flex justify-center text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-3 dark:border-white/10">
              <button
                type="button"
                onClick={() => openSettingsTab('api')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Open Settings → API Keys
              </button>
              <Link
                to="/security"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-300"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Open Security Vault (PIN Lock)
              </Link>
            </div>
          </div>

          <div className="cloud-glass-card space-y-3 rounded-2xl p-5 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              Live AI &amp; Suggestions Simulator
            </h2>
            <textarea
              rows={3}
              value={simMsg}
              onChange={(e) => setSimMsg(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={simFile}
                onChange={(e) => setSimFile(e.target.value)}
                placeholder="Attachment filename"
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
              />
              <input
                type="number"
                value={simPages}
                onChange={(e) => setSimPages(Number(e.target.value))}
                placeholder="PDF pages"
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleRunSimulator()}
              className="cloud-pill-active w-full rounded-xl py-2 text-xs font-semibold"
            >
              Simulate Message &amp; Suggestions
            </button>

            {simResult ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-black/30">
                <div>
                  <div className="font-bold">Detected Print Order:</div>
                  <p className="mt-1">
                    {simResult.parsedOrder
                      ? `${simResult.parsedOrder.summary}${simResult.parsedOrder.estimatedCostBdt !== null ? ` · Est. BDT ${simResult.parsedOrder.estimatedCostBdt}` : ''}`
                      : 'No print job detected.'}
                  </p>
                </div>
                <div>
                  <div className="font-bold">
                    AI Reply ({simResult.aiReply.providerUsed}):
                  </div>
                  <p className="mt-1 whitespace-pre-line opacity-90">{simResult.aiReply.replyText}</p>
                </div>
                {simResult.aiReply.smartSuggestions && simResult.aiReply.smartSuggestions.length > 0 ? (
                  <div>
                    <div className="font-bold text-indigo-600 dark:text-indigo-300">
                      3 Smart Suggestions:
                    </div>
                    <ul className="mt-1 list-disc space-y-1 pl-4 opacity-90">
                      {simResult.aiReply.smartSuggestions.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <AutoDownloadModal
        request={downloadReq}
        onClose={() => setDownloadReq(null)}
        onComplete={(kind) => {
          if (kind === 'node-runtime') {
            setDownloadReq(null);
            void handleConnect();
          }
        }}
      />
    </div>
  );
}
