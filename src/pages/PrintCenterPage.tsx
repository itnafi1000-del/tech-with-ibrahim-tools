import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Printer,
  RefreshCw,
  ScanLine,
  Search,
  Settings,
  Ticket,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import {
  announceTokenSpeech,
  desktopAssignScanToCustomer,
  desktopCreatePrintToken,
  desktopDirectPrintBase64,
  desktopDirectPrintFile,
  desktopGetPrinterQueueJobs,
  desktopGetScanWatchFolders,
  desktopListPrinters,
  desktopListScannedFiles,
  desktopListScanners,
  desktopListPrintTokens,
  desktopLookupPrintToken,
  desktopNotify,
  desktopOpenExternalUrl,
  desktopOpenPath,
  desktopOpenPrinterSettings,
  desktopPickScanFolder,
  desktopSetScanWatchFolders,
  desktopTriggerWiaScan,
  desktopUpdatePrintTokenStatus,
  isDesktopApp,
  type PrintTokenEntry,
  type PrinterQueueJob,
  type ScannedFileEntry,
  type WindowsPrinterInfo,
  type WindowsScannerInfo,
} from '../lib/desktop';

type CenterTab = 'queue' | 'scanner' | 'printers' | 'drivers';

interface VendorDriverGuide {
  brand: string;
  models: string;
  officialUrl: string;
  scanFolderTip: string;
  checklist: string[];
}

const VENDOR_GUIDES: VendorDriverGuide[] = [
  {
    brand: 'Toshiba',
    models: 'e-STUDIO 2323AM / 2523A / 2823AM / 2020AC / 3015AC',
    officialUrl: 'https://business.toshiba.com/support-downloads',
    scanFolderTip: 'Set SMB Scan-to-Folder destination to C:\\Scans or your Shop Scans folder.',
    checklist: [
      'Install Toshiba Universal Printer Driver (PCL6 or PS3) instead of Microsoft IPP Class Driver.',
      'For USB/LAN e-STUDIO scanners, install Toshiba Scan Utility / TWAIN-WIA driver.',
      'Point SMB Scan-to-Folder to C:\\Scans so scans appear automatically in Live Scanner Feed.',
    ],
  },
  {
    brand: 'Epson',
    models: 'L3210 / L3250 / L3256 / L5290 / L8050 / M1120',
    officialUrl: 'https://epson.com/Support/sl/s',
    scanFolderTip: 'Default Epson Scan 2 output folder (Pictures\\Epson Scan 2) is auto-watched.',
    checklist: [
      'Install full Epson Driver & Epson Scan 2 package from Epson Support.',
      'Enable borderless / photo glossy media profiles for Passport Photo Sheet jobs.',
      'Set Epson Scan 2 save destination to Pictures\\Epson Scan 2 (already watched automatically).',
    ],
  },
  {
    brand: 'Canon',
    models: 'PIXMA G2010 / G3010 / G3020 / imageRUNNER 2425 / 2625',
    officialUrl: 'https://www.usa.canon.com/support',
    scanFolderTip: 'Set Canon IJ Scan Utility / imageRUNNER SMB path to Documents\\Scanned Documents.',
    checklist: [
      'Install Canon Full Driver & Software Package (avoid Windows generic WSD driver).',
      'Enable IJ Scan Utility WIA support for 1-click scanning directly from this dashboard.',
      'On imageRUNNER copiers, configure SMB folder to C:\\Scans for instant scan capture.',
    ],
  },
  {
    brand: 'HP',
    models: 'LaserJet 1020 / M404 / Smart Tank 580 / MFP M126a / M227',
    officialUrl: 'https://support.hp.com/drivers',
    scanFolderTip: 'Default Windows Scanned Documents folder is watched automatically.',
    checklist: [
      'Install HP Full Feature Software & Drivers (PCL6) for duplex & page-range accuracy.',
      'Ensure HP WIA scan driver is registered so WIA direct scan detects the MFP unit.',
      'Save HP Scan output to Documents\\Scanned Documents or your Shop Scans folder.',
    ],
  },
  {
    brand: 'Brother',
    models: 'HL-L2320D / DCP-L2540DW / DCP-T420W / MFC-L2700D',
    officialUrl: 'https://support.brother.com/g/b/countrytop.aspx',
    scanFolderTip: 'Default Brother Pictures\\ControlCenter4 folder is auto-watched.',
    checklist: [
      'Install Brother Full Driver & Software Package (PCL6 + WIA).',
      'ControlCenter4 default folder is automatically monitored by Live Scanner Feed.',
    ],
  },
  {
    brand: 'Ricoh',
    models: 'MP 2014 / MP 2555 / IM 2702 / Aficio Series',
    officialUrl: 'https://support.ricoh.com/bb/html/dr_ut_e/rc3/model/index.htm',
    scanFolderTip: 'Map Ricoh SMB Scan-to-Folder to C:\\Scans.',
    checklist: [
      'Use Ricoh PCL6 Universal Print Driver for fast multi-copy PDF spooling.',
      'Configure SMBv2/v3 shared scan folder to C:\\Scans for automatic arrival alerts.',
    ],
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function tokenBadgeClass(status: PrintTokenEntry['status']): string {
  switch (status) {
    case 'awaiting_customer':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'awaiting_shopkeeper':
      return 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-500/30';
    case 'printing':
      return 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30';
    case 'printed':
      return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30';
    case 'handed_over':
      return 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300 border-slate-300 dark:border-white/15';
    case 'dismissed':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    r.readAsDataURL(file);
  });
}

export function PrintCenterPage() {
  const { customers, activeCustomer } = useCustomer();
  const [tab, setTab] = useState<CenterTab>('queue');

  const [printers, setPrinters] = useState<WindowsPrinterInfo[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState<string>('');
  const [queueJobs, setQueueJobs] = useState<PrinterQueueJob[]>([]);

  const [scanners, setScanners] = useState<WindowsScannerInfo[]>([]);
  const [selectedScanner, setSelectedScanner] = useState<string>('');
  const [scanDpi, setScanDpi] = useState<number>(300);
  const [scanColor, setScanColor] = useState<'color' | 'gray' | 'bw'>('color');
  const [watchFolders, setWatchFolders] = useState<string[]>([]);
  const [scannedFiles, setScannedFiles] = useState<ScannedFileEntry[]>([]);
  const [assignCustomerByPath, setAssignCustomerByPath] = useState<Record<string, string>>({});

  const [tokens, setTokens] = useState<PrintTokenEntry[]>([]);
  const [lookupInput, setLookupInput] = useState('');
  const [lookupHit, setLookupHit] = useState<PrintTokenEntry | null | 'none'>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [quickCopies, setQuickCopies] = useState(1);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setErrorMsg(null);
    setNotice(msg);
    window.setTimeout(() => setNotice((c) => (c === msg ? null : c)), 4500);
  }, []);

  const showError = useCallback((msg: string) => {
    setNotice(null);
    setErrorMsg(msg);
  }, []);

  const refreshTokens = useCallback(async () => {
    try {
      setTokens(await desktopListPrintTokens());
    } catch {
      // ignore
    }
  }, []);

  const refreshHardware = useCallback(async () => {
    if (!isDesktopApp()) return;
    try {
      const [pList, qList, sList, folders, scans] = await Promise.all([
        desktopListPrinters(),
        desktopGetPrinterQueueJobs(),
        desktopListScanners(),
        desktopGetScanWatchFolders(),
        desktopListScannedFiles(40),
      ]);
      setPrinters(pList);
      setSelectedPrinter((prev) => {
        if (prev && pList.some((p) => p.name === prev)) return prev;
        const def = pList.find((p) => p.isDefault);
        return def?.name ?? pList[0]?.name ?? '';
      });
      setQueueJobs(qList);
      setScanners(sList);
      setSelectedScanner((prev) => prev || sList[0]?.id || '');
      setWatchFolders(folders);
      setScannedFiles(scans);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to query Windows printers/scanners.');
    }
  }, [showError]);

  useEffect(() => {
    void refreshTokens();
    void refreshHardware();
    if (!isDesktopApp()) return;
    const timer = window.setInterval(() => {
      void desktopListScannedFiles(40).then(setScannedFiles).catch(() => {});
      void desktopGetPrinterQueueJobs().then(setQueueJobs).catch(() => {});
      void refreshTokens();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [refreshTokens, refreshHardware]);

  const handleLookup = async () => {
    if (!lookupInput.trim()) {
      setLookupHit(null);
      return;
    }
    const found = await desktopLookupPrintToken(lookupInput);
    setLookupHit(found ?? 'none');
  };

  const handleConfirmAndPrintToken = async (tok: PrintTokenEntry) => {
    setBusy(true);
    try {
      const printer = selectedPrinter || tok.printerName || undefined;
      await desktopUpdatePrintTokenStatus(tok.id, 'printing', printer);
      const result = await desktopDirectPrintFile(tok.filePath, printer, tok.copies);
      const updated = await desktopUpdatePrintTokenStatus(tok.id, 'printed', printer);
      await refreshTokens();
      if (voiceEnabled) {
        announceTokenSpeech(updated.tokenNumber, updated.customerName);
      }
      await desktopNotify(
        `Print Complete — Token ${updated.tokenNumber}`,
        `Hand over ${updated.fileName} to ${updated.customerName}. (Token NOT printed on document.)`,
      );
      showNotice(`${result} Token ${updated.tokenNumber} is ready for pickup!`);
    } catch (err) {
      await desktopUpdatePrintTokenStatus(tok.id, 'awaiting_shopkeeper').catch(() => {});
      showError(err instanceof Error ? err.message : 'Direct print failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTokenStatus = async (tok: PrintTokenEntry, status: PrintTokenEntry['status']) => {
    try {
      const updated = await desktopUpdatePrintTokenStatus(tok.id, status);
      await refreshTokens();
      if (status === 'printed' && voiceEnabled) {
        announceTokenSpeech(updated.tokenNumber, updated.customerName);
      }
      showNotice(`Token ${updated.tokenNumber} marked as ${status.replace('_', ' ')}.`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to update token.');
    }
  };

  const handleQuickDirectPrintFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const b64 = await fileToBase64(file);
      const printed = await desktopDirectPrintBase64(
        file.name,
        b64,
        selectedPrinter || undefined,
        quickCopies,
      );
      const tok = await desktopCreatePrintToken({
        customerId: activeCustomer?.id ?? 'walk_in_general',
        customerName: activeCustomer?.name ?? 'Walk-In Customer',
        customerPhone: activeCustomer?.phone ?? '',
        fileName: file.name,
        filePath: printed.filePath,
        printerName: selectedPrinter,
        copies: quickCopies,
        summary: `Quick Direct Print (${quickCopies}x)`,
        source: 'direct',
        status: 'printed',
      });
      await refreshTokens();
      if (voiceEnabled) {
        announceTokenSpeech(tok.tokenNumber, tok.customerName);
      }
      await desktopNotify(
        `Print Complete — Token ${tok.tokenNumber}`,
        `Direct print sent (${file.name}). Token is NOT printed on the document.`,
      );
      showNotice(`Printed '${file.name}' directly! Pickup Token: ${tok.tokenNumber}`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Direct print failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTriggerScan = async () => {
    setBusy(true);
    try {
      const scanned = await desktopTriggerWiaScan({
        scannerId: selectedScanner || undefined,
        dpi: scanDpi,
        colorMode: scanColor,
        customerId: activeCustomer?.id,
      });
      setScannedFiles(await desktopListScannedFiles(40));
      showNotice(
        `Scanned '${scanned.fileName}' (${scanDpi} DPI)${activeCustomer ? ` and saved to ${activeCustomer.name}` : ''}.`,
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : 'WIA scan failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrintScannedFile = async (scan: ScannedFileEntry) => {
    setBusy(true);
    try {
      const targetId = assignCustomerByPath[scan.fullPath] || activeCustomer?.id || 'walk_in_general';
      const cust = customers.find((c) => c.id === targetId);
      const tok = await desktopCreatePrintToken({
        customerId: targetId,
        customerName: cust?.name ?? 'Walk-In Customer',
        customerPhone: cust?.phone ?? '',
        fileName: scan.fileName,
        filePath: scan.fullPath,
        printerName: selectedPrinter,
        copies: 1,
        summary: 'Printed from Live Scanner Feed',
        source: 'scanner',
        status: 'printing',
      });
      await desktopDirectPrintFile(scan.fullPath, selectedPrinter || undefined, 1);
      await desktopUpdatePrintTokenStatus(tok.id, 'printed', selectedPrinter || undefined);
      await refreshTokens();
      if (voiceEnabled) {
        announceTokenSpeech(tok.tokenNumber, tok.customerName);
      }
      showNotice(`Printed scan '${scan.fileName}'! Pickup Token: ${tok.tokenNumber}`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to print scanned file.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssignScan = async (scan: ScannedFileEntry) => {
    const cid = assignCustomerByPath[scan.fullPath] || activeCustomer?.id;
    if (!cid) {
      showError('Please choose a customer profile first to assign this scan.');
      return;
    }
    try {
      await desktopAssignScanToCustomer(scan.fullPath, cid);
      const cust = customers.find((c) => c.id === cid);
      showNotice(`Assigned '${scan.fileName}' to ${cust?.name ?? 'customer'} folder!`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to assign scan.');
    }
  };

  const handleAddWatchFolder = async () => {
    const picked = await desktopPickScanFolder();
    if (!picked) return;
    if (watchFolders.includes(picked)) return;
    const updated = await desktopSetScanWatchFolders([...watchFolders, picked]);
    setWatchFolders(updated);
    setScannedFiles(await desktopListScannedFiles(40));
    showNotice(`Watching new scan folder: ${picked}`);
  };

  const handleRemoveWatchFolder = async (folder: string) => {
    const updated = await desktopSetScanWatchFolders(watchFolders.filter((f) => f !== folder));
    setWatchFolders(updated);
    setScannedFiles(await desktopListScannedFiles(40));
  };

  const genericPrinters = printers.filter((p) => p.isGenericDriver);
  const readyCount = tokens.filter((t) => t.status === 'printed').length;
  const pendingCount = tokens.filter(
    (t) => t.status === 'awaiting_customer' || t.status === 'awaiting_shopkeeper',
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header Banner */}
      <section className="cloud-glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              <Printer className="h-3.5 w-3.5" />
              <span>Automatic Print &amp; Live Scanner Center</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
              Print Queue, Tokens &amp; Scanner Hub
            </h1>
            <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              2-step confirmed printing with daily sequential pickup tokens. Token numbers are{' '}
              <strong>never printed or stamped</strong> onto customer documents — they are shown
              and announced for the shopkeeper only.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                voiceEnabled
                  ? 'border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
                  : 'border-slate-300 bg-white text-slate-700 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-300'
              }`}
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>Voice Alert {voiceEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void refreshTokens();
                void refreshHardware();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
            <Link
              to="/bd-portal"
              className="cloud-pill-active rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              BD Services Portal
            </Link>
          </div>
        </div>

        {/* Printer Selector + Summary Stats */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <label className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Active Windows Printer (Direct Unmodified Output)
            </label>
            <select
              value={selectedPrinter}
              onChange={(e) => setSelectedPrinter(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-950 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white"
            >
              <option value="">Windows Default Printer</option>
              {printers.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name} ({p.brand}) {p.isDefault ? '[Default]' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2 md:col-span-6">
            <div className="rounded-xl border border-slate-200 bg-white/80 p-2.5 text-center dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-lg font-extrabold text-indigo-600 dark:text-indigo-300">
                {pendingCount}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Pending
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white/80 p-2.5 text-center dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-300">
                {readyCount}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Ready Pickup
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white/80 p-2.5 text-center dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {scannedFiles.length}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Live Scans
              </p>
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: 'queue' as const, label: `Token Queue (${tokens.length})`, icon: Ticket },
            { id: 'scanner' as const, label: `Live Scanner Feed (${scannedFiles.length})`, icon: ScanLine },
            { id: 'printers' as const, label: `Printers & Spooler (${printers.length})`, icon: Printer },
            {
              id: 'drivers' as const,
              label: `Drivers Hub${genericPrinters.length > 0 ? ` (${genericPrinters.length} alert)` : ''}`,
              icon: HardDrive,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'cloud-pill-active'
                    : 'border border-slate-300 bg-white text-slate-800 hover:border-indigo-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {notice ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          {notice}
        </div>
      ) : null}
      {errorMsg ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900 dark:bg-rose-500/15 dark:text-rose-200">
          {errorMsg}
        </div>
      ) : null}

      {/* TAB 1: Daily Token Print Queue */}
      {tab === 'queue' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Token Lookup Bar */}
            <div className="cloud-glass-card rounded-2xl p-4 lg:col-span-7">
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Instant Token Lookup (Customer Counter)
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Type token number (e.g. &quot;4&quot; or &quot;T-004&quot;) or phone number to find the printed file instantly.
              </p>
              <div className="mt-3 flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleLookup();
                    }}
                    placeholder="Enter token # (e.g. 4) or phone..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm font-semibold text-slate-950 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleLookup()}
                  className="cloud-pill-active rounded-xl px-4 py-2 text-xs font-bold"
                >
                  Find Token
                </button>
              </div>
              {lookupHit === 'none' ? (
                <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-300">
                  No token found matching &quot;{lookupInput}&quot; today.
                </p>
              ) : lookupHit ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/40 bg-indigo-50 p-3 dark:bg-indigo-500/15">
                  <div>
                    <p className="text-sm font-extrabold text-indigo-800 dark:text-indigo-200">
                      {lookupHit.tokenNumber} — {lookupHit.customerName} ({lookupHit.customerPhone || 'Walk-In'})
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-200">
                      {lookupHit.fileName} · {lookupHit.copies}x · Status: {lookupHit.status}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => announceTokenSpeech(lookupHit.tokenNumber, lookupHit.customerName)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 dark:border-white/15 dark:bg-white/10 dark:text-white"
                    >
                      Announce
                    </button>
                    {lookupHit.status !== 'handed_over' ? (
                      <button
                        type="button"
                        onClick={() => void handleTokenStatus(lookupHit, 'handed_over')}
                        className="cloud-pill-active rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        Hand Over
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Quick Print Unmodified Local File */}
            <div className="cloud-glass-card rounded-2xl p-4 lg:col-span-5">
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Quick Print File + Auto Token
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Prints any PDF or image directly (unmodified, no token on document) and assigns the next daily token.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Copies:
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={quickCopies}
                  onChange={(e) => setQuickCopies(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                />
                <label className="cloud-pill-active flex-1 cursor-pointer rounded-xl px-3 py-2 text-center text-xs font-bold">
                  Choose File &amp; Print Now
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.bmp,.webp,.tif,.tiff,.doc,.docx"
                    className="hidden"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleQuickDirectPrintFile(f);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Active Daily Token List */}
          <section className="cloud-glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Today&apos;s Print Tokens (Auto-Resets Daily to T-001)
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Token numbers are strictly for counter handover — never stamped on pages.
              </span>
            </div>

            {tokens.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No print tokens created today yet. Approved WhatsApp orders and Quick Prints will appear here automatically.
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {tokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/80 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="flex items-start gap-3">
                      <div className="cloud-pill-active flex h-12 w-16 shrink-0 flex-col items-center justify-center rounded-xl">
                        <span className="text-sm font-extrabold tracking-tight">
                          {tok.tokenNumber}
                        </span>
                        <span className="text-[9px] uppercase opacity-80">{tok.source}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-950 dark:text-white">
                            {tok.customerName}
                          </span>
                          {tok.customerPhone ? (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {tok.customerPhone}
                            </span>
                          ) : null}
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${tokenBadgeClass(tok.status)}`}
                          >
                            {tok.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-700 dark:text-slate-200">
                          {tok.fileName} · {tok.copies}x · {tok.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(tok.status === 'awaiting_customer' || tok.status === 'awaiting_shopkeeper') ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleConfirmAndPrintToken(tok)}
                          className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-60"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Confirm &amp; Print</span>
                        </button>
                      ) : null}
                      {tok.status === 'printed' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => announceTokenSpeech(tok.tokenNumber, tok.customerName)}
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Call Token</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleTokenStatus(tok, 'handed_over')}
                            className="cloud-pill-active inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Handed Over</span>
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 2: Live Scanner Feed & Direct WIA Scan */}
      {tab === 'scanner' ? (
        <div className="space-y-4">
          <section className="cloud-glass-card rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  Direct WIA Scanner Control (Toshiba / Epson / Canon / HP / Brother)
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Trigger a physical scan directly from your dashboard, or drop scans from vendor apps into any watched folder below.
                </p>
              </div>
              <button
                type="button"
                disabled={busy || !isDesktopApp()}
                onClick={() => void handleTriggerScan()}
                className="cloud-pill-active inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50"
              >
                <ScanLine className="h-4 w-4" />
                <span>{busy ? 'Scanning...' : 'Scan Document Now'}</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Scanner Device
                </label>
                <select
                  value={selectedScanner}
                  onChange={(e) => setSelectedScanner(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                >
                  {scanners.length === 0 ? (
                    <option value="">Auto-detect default WIA scanner</option>
                  ) : (
                    scanners.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.brand})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Resolution (DPI)
                </label>
                <select
                  value={scanDpi}
                  onChange={(e) => setScanDpi(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                >
                  <option value={150}>150 DPI (Fast Draft)</option>
                  <option value={300}>300 DPI (Recommended Standard)</option>
                  <option value={600}>600 DPI (High Quality Photos / ID)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Color Mode
                </label>
                <select
                  value={scanColor}
                  onChange={(e) => setScanColor(e.target.value as 'color' | 'gray' | 'bw')}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                >
                  <option value="color">Full Color</option>
                  <option value="gray">Grayscale</option>
                  <option value="bw">Black &amp; White Text</option>
                </select>
              </div>
            </div>
          </section>

          {/* Watched Scan Folders */}
          <section className="cloud-glass-card rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Auto-Watched Scanner Folders ({watchFolders.length})
              </h3>
              {isDesktopApp() ? (
                <button
                  type="button"
                  onClick={() => void handleAddWatchFolder()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:border-indigo-500 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Add Folder</span>
                </button>
              ) : null}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {watchFolders.length === 0 ? (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Desktop App automatically watches Shop Scans, Windows Scanned Documents, Epson Scan 2, Brother ControlCenter4, and C:\Scans.
                </span>
              ) : (
                watchFolders.map((folder) => (
                  <span
                    key={folder}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1 font-mono text-[11px] text-slate-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                  >
                    <span>{folder}</span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveWatchFolder(folder)}
                      title="Stop watching folder"
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </section>

          {/* Live Scanned Files Feed */}
          <section className="cloud-glass-card rounded-2xl p-4">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Live Scanned Files Feed ({scannedFiles.length})
            </h3>
            {scannedFiles.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No scanned files detected yet. Any scan saved to a watched folder automatically appears here every 6 seconds.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {scannedFiles.map((scan) => (
                  <div
                    key={scan.fullPath}
                    className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white/80 p-3.5 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-xs font-bold text-slate-950 dark:text-white">
                          {scan.fileName}
                        </p>
                        <span className="shrink-0 rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                          {scan.folderSource}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {formatBytes(scan.sizeBytes)} · {new Date(scan.modifiedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={assignCustomerByPath[scan.fullPath] ?? activeCustomer?.id ?? ''}
                        onChange={(e) =>
                          setAssignCustomerByPath((prev) => ({
                            ...prev,
                            [scan.fullPath]: e.target.value,
                          }))
                        }
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-950 dark:border-white/15 dark:bg-[#141422] dark:text-white"
                      >
                        <option value="">Select customer...</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleAssignScan(scan)}
                        title="Save into customer folder"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-900 dark:border-white/15 dark:bg-white/10 dark:text-white"
                      >
                        <UserPlus className="h-3 w-3" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePrintScannedFile(scan)}
                        className="cloud-pill-active inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Printer className="h-3 w-3" />
                        <span>Print</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void desktopOpenPath(scan.fullPath)}
                        title="Open file in Windows"
                        className="rounded-lg border border-slate-300 bg-white p-1 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-200"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 3: Installed Printers & Live Windows Spooler */}
      {tab === 'printers' ? (
        <div className="space-y-4">
          <section className="cloud-glass-card rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  Installed Windows Printers ({printers.length})
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Real hardware status, brand detection, and driver health directly from Windows Print Spooler.
                </p>
              </div>
              {isDesktopApp() ? (
                <button
                  type="button"
                  onClick={() => void desktopOpenPrinterSettings()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Windows Printer Settings</span>
                </button>
              ) : null}
            </div>

            {printers.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {isDesktopApp()
                  ? 'No installed printers returned yet. Click Refresh or check Windows Printer Settings.'
                  : 'Hardware printer inspection requires the Windows Desktop App (.exe).'}
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {printers.map((p) => (
                  <div
                    key={p.name}
                    className="rounded-2xl border border-slate-200 bg-white/80 p-3.5 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-950 dark:text-white">
                          {p.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          Driver: {p.driverName} · Port: {p.portName}
                        </p>
                      </div>
                      <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                        {p.brand}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10px] font-bold">
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                        {p.printerStatus}
                      </span>
                      {p.isDefault ? (
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-indigo-700 dark:text-indigo-300">
                          Default
                        </span>
                      ) : null}
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-slate-700 dark:bg-white/10 dark:text-slate-300">
                        {p.jobCount} spool jobs
                      </span>
                      {p.isGenericDriver ? (
                        <a
                          href={p.officialDriverUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => {
                            if (isDesktopApp()) {
                              e.preventDefault();
                              void desktopOpenExternalUrl(p.officialDriverUrl);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-800 dark:text-amber-200"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          <span>Generic Driver — Get Official</span>
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="cloud-glass-card rounded-2xl p-4">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Live Windows Spooler Queue ({queueJobs.length})
            </h2>
            {queueJobs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No active print jobs waiting in Windows Spooler right now.
              </p>
            ) : (
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500 dark:border-white/10 dark:text-slate-400">
                      <th className="py-2 pr-3">Job</th>
                      <th className="py-2 pr-3">Document</th>
                      <th className="py-2 pr-3">Printer</th>
                      <th className="py-2 pr-3">Pages</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queueJobs.map((j) => (
                      <tr key={`${j.printerName}-${j.id}`} className="border-b border-slate-100 dark:border-white/[0.06]">
                        <td className="py-2 pr-3 font-mono font-bold">#{j.id}</td>
                        <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">{j.documentName}</td>
                        <td className="py-2 pr-3">{j.printerName}</td>
                        <td className="py-2 pr-3">{j.pagesPrinted}/{j.totalPages}</td>
                        <td className="py-2 font-semibold text-indigo-600 dark:text-indigo-300">{j.jobStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 4: Official Brand Drivers & Setup Hub */}
      {tab === 'drivers' ? (
        <div className="space-y-4">
          {genericPrinters.length > 0 ? (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-50 p-4 dark:bg-amber-500/10">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
                <div>
                  <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    Generic Driver Detected ({genericPrinters.length})
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-200/90">
                    These printers are using generic Windows class drivers. Install the official vendor driver below for reliable duplex, page ranges, color matching, and WIA scanning:
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {genericPrinters.map((gp) => (
                      <a
                        key={gp.name}
                        href={gp.officialDriverUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          if (isDesktopApp()) {
                            e.preventDefault();
                            void desktopOpenExternalUrl(gp.officialDriverUrl);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <span>{gp.name} ({gp.brand})</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {VENDOR_GUIDES.map((g) => (
              <div key={g.brand} className="cloud-glass-card flex flex-col justify-between rounded-2xl p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-950 dark:text-white">
                        {g.brand}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Popular shop models: {g.models}
                      </p>
                    </div>
                    <a
                      href={g.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        if (isDesktopApp()) {
                          e.preventDefault();
                          void desktopOpenExternalUrl(g.officialUrl);
                        }
                      }}
                      className="cloud-pill-active inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold"
                    >
                      <span>Official Drivers</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-2.5 rounded-xl border border-indigo-500/20 bg-indigo-50/70 px-3 py-2 text-[11px] font-medium text-indigo-900 dark:bg-indigo-500/10 dark:text-indigo-200">
                    Scan Tip: {g.scanFolderTip}
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                    {g.checklist.map((c, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
