import { getShopValue, setShopValue } from './storage';

export interface WorkspaceInfo {
  workspacePath: string;
  customersDir: string;
  totalCustomers: number;
  totalFiles?: number;
  totalBytes?: number;
  setupCompleted?: boolean;
}

export interface CustomerIndexEntry {
  id: string;
  name: string;
  phone: string;
  folderName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  printCount: number;
  fileCount: number;
  totalBytes?: number;
}

export interface CustomerRecord {
  id: string;
  category: 'prints' | 'whatsapp' | 'exports' | 'uploads';
  fileName: string;
  relativePath: string;
  fullPath: string;
  mimeType: string;
  sizeBytes: number;
  sha256?: string;
  tags?: string[];
  pinned?: boolean;
  notes?: string;
  toolSlug?: string;
  paperSize?: string;
  summary?: string;
  createdAt: string;
}

export interface CustomerProfile extends CustomerIndexEntry {
  records: CustomerRecord[];
}

export interface CustomerDetail {
  profile: CustomerProfile;
  folderPath: string;
  totalBytes?: number;
}

export interface GlobalFileHit {
  customerId: string;
  customerName: string;
  customerPhone: string;
  folderName: string;
  record: CustomerRecord;
}

export interface RescanSummary {
  customersScanned: number;
  filesAdded: number;
  staleRemoved: number;
  totalFiles: number;
  totalBytes: number;
}

export interface OnboardingInput {
  shopName: string;
  ownerName: string;
  address: string;
  phone: string;
  bkash: string;
  nagad: string;
  openingHours: string;
  weeklyOffDay: string;
  workspacePath?: string;
}

export interface ShopServiceItem {
  id: string;
  name: string;
  price: string;
  enabled: boolean;
  keywords: string[];
  notes: string;
}

export type DownloadPolicy = 'auto' | 'ask_always' | 'ask_above_mb';
export type MessageChannel = 'baileys' | 'meta_cloud' | 'custom_gateway';

export interface ShopContextData {
  shopName: string;
  ownerName: string;
  address: string;
  phone: string;
  paymentNumbers: { bkash: string; nagad: string; rocket: string };
  openingHours: string;
  weeklyOffDay: string;
  services: ShopServiceItem[];
  customRules: string;
  replyMode: 'off' | 'draft' | 'auto';
  aiProvider: 'local' | 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama';
  apiKey: string;
  model: string;
  ollamaUrl: string;
  autoReplyOnAccept: boolean;
  requireCustomerConfirm?: boolean;
}

export interface MaskedField {
  isSet: boolean;
  hint: string;
}

export interface VaultSecretsPayload {
  geminiApiKey: string;
  openaiApiKey: string;
  anthropicApiKey: string;
  openrouterApiKey: string;
  ollamaUrl: string;
  metaPhoneNumberId: string;
  metaWabaId: string;
  metaAccessToken: string;
  metaWebhookVerifyToken: string;
  metaApiVersion: string;
  webhookUrl: string;
  webhookSecret: string;
  customGatewayUrl: string;
  customGatewayAuthHeader: string;
  customGatewayToken: string;
  courierApiKey: string;
}

export interface VaultSecretsMasked {
  geminiApiKey: MaskedField;
  openaiApiKey: MaskedField;
  anthropicApiKey: MaskedField;
  openrouterApiKey: MaskedField;
  ollamaUrl: string;
  metaPhoneNumberId: string;
  metaWabaId: string;
  metaAccessToken: MaskedField;
  metaWebhookVerifyToken: MaskedField;
  metaApiVersion: string;
  webhookUrl: string;
  webhookSecret: MaskedField;
  customGatewayUrl: string;
  customGatewayAuthHeader: string;
  customGatewayToken: MaskedField;
  courierApiKey: MaskedField;
}

export interface SecurityStatus {
  cipher: string;
  kdf: string;
  vaultExists: boolean;
  pinProtected: boolean;
  unlocked: boolean;
  lockoutRemainingSec: number;
  configuredProviders: string[];
  encryptedFilesCount: number;
  bridgeHardening: {
    timingSafeAuth: boolean;
    strictCors: boolean;
    rateLimited: boolean;
    hmacWebhooks: boolean;
  };
}

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseNotes: string;
  assetName: string | null;
  downloadUrl: string | null;
  sizeBytes: number | null;
  releasePageUrl: string;
}

export interface NodeRuntimeStatus {
  available: boolean;
  path: string | null;
  isPortable: boolean;
  version: string | null;
}

export interface DownloadProgressEvent {
  taskId: string;
  label: string;
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  status: 'downloading' | 'complete' | 'error';
}

export interface PendingDownloadRecord {
  id: string;
  customerId: string;
  customerPhone: string;
  customerName: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption?: string;
  receivedAt: string;
  status: 'pending' | 'downloaded' | 'rejected';
}

export interface WhatsAppStatus {
  connectionState: 'disconnected' | 'connecting' | 'qr' | 'connected';
  qrDataUrl: string | null;
  connectedPhone: string | null;
  connectedName: string | null;
  lastError?: string | null;
  pendingPrintJobs?: number;
}

export interface ParsedPrintOrder {
  jobKind: string;
  pageRange: string;
  pages: number[];
  copies: number;
  colorMode: 'bw' | 'color';
  paperSize: 'A4' | '4R' | '5R';
  confidence: number;
  summary: string;
  estimatedCostBdt: number | null;
  rawText: string;
}

export interface WhatsAppMessage {
  id: string;
  customerPhone: string;
  customerName: string;
  direction: 'in' | 'out';
  text: string;
  timestamp: string;
  channel?: MessageChannel;
  filePath?: string;
  fileName?: string;
  mimeType?: string;
  pageCount?: number;
  aiDraftReply?: string;
  aiReplied?: boolean;
  smartSuggestions?: string[];
  printJobId?: string;
}

export interface WhatsAppFileRecord {
  id: string;
  customerId: string;
  customerPhone: string;
  customerName: string;
  fileName: string;
  savedPath: string;
  mimeType: string;
  sizeBytes: number;
  pageCount?: number;
  caption?: string;
  receivedAt: string;
}

export type WhatsAppPrintJobStatus =
  | 'awaiting_customer'
  | 'pending'
  | 'approved'
  | 'printed'
  | 'handed_over'
  | 'dismissed';

export interface WhatsAppPrintJob {
  id: string;
  status: WhatsAppPrintJobStatus;
  customerConfirmed?: boolean;
  tokenNumber?: string;
  printerName?: string;
  printedAt?: string;
  handedOverAt?: string;
  customerId: string;
  customerPhone: string;
  customerName: string;
  filePath: string;
  fileName: string;
  mimeType: string;
  pageCount?: number;
  order: ParsedPrintOrder;
  createdAt: string;
  updatedAt: string;
}

export interface WindowsPrinterInfo {
  name: string;
  driverName: string;
  portName: string;
  brand: string;
  isGenericDriver: boolean;
  isDefault: boolean;
  printerStatus: string;
  jobCount: number;
  shared: boolean;
  officialDriverUrl: string;
}

export interface PrinterQueueJob {
  id: number;
  printerName: string;
  documentName: string;
  userName: string;
  jobStatus: string;
  totalPages: number;
  pagesPrinted: number;
  sizeBytes: number;
  submittedTime: string;
}

export interface WindowsScannerInfo {
  id: string;
  name: string;
  manufacturer: string;
  brand: string;
  description: string;
}

export interface ScannedFileEntry {
  fileName: string;
  fullPath: string;
  folderSource: string;
  mimeType: string;
  sizeBytes: number;
  modifiedAt: string;
  modifiedEpochMs: number;
}

export interface PrintTokenEntry {
  id: string;
  tokenNumber: string;
  tokenSeq: number;
  tokenDate: string;
  status:
    | 'awaiting_customer'
    | 'awaiting_shopkeeper'
    | 'printing'
    | 'printed'
    | 'handed_over'
    | 'dismissed';
  customerId: string;
  customerName: string;
  customerPhone: string;
  fileName: string;
  filePath: string;
  printerName: string;
  copies: number;
  summary: string;
  source: 'whatsapp' | 'direct' | 'scanner' | 'portal';
  whatsappJobId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PortalUploadFileInput {
  fileName: string;
  base64Data: string;
}

export interface PortalStagingPackResult {
  packFolderPath: string;
  summaryPath: string;
  savedFiles: string[];
}

export interface WhatsAppStatePayload {
  status: WhatsAppStatus;
  messages: WhatsAppMessage[];
  files: WhatsAppFileRecord[];
  printJobs: WhatsAppPrintJob[];
  pendingDownloads?: PendingDownloadRecord[];
  downloadPolicy?: DownloadPolicy;
  maxAutoDownloadMb?: number;
}

export const DEFAULT_SHOP_CONTEXT: ShopContextData = {
  shopName: 'Tech With Ibrahim Studio',
  ownerName: 'Ibrahim',
  address: 'Dhaka, Bangladesh',
  phone: '01700000000',
  paymentNumbers: { bkash: '', nagad: '', rocket: '' },
  openingHours: '9:00 AM - 10:00 PM',
  weeklyOffDay: 'Friday',
  services: [
    {
      id: 'bw-print',
      name: 'B&W Print / Photocopy',
      price: 'BDT 3 per page',
      enabled: true,
      keywords: ['print', 'bw', 'photocopy', 'xerox', 'sadakalo'],
      notes: '',
    },
    {
      id: 'color-print',
      name: 'Color Print',
      price: 'BDT 10 per page',
      enabled: true,
      keywords: ['color', 'colour', 'rongin'],
      notes: '',
    },
    {
      id: 'passport-photo',
      name: 'Passport Photo (4 pcs)',
      price: 'BDT 50',
      enabled: true,
      keywords: ['passport', 'photo', 'stamp', 'chobi'],
      notes: 'Ready in 5 minutes',
    },
    {
      id: 'cv-compose',
      name: 'CV Compose & Print',
      price: 'BDT 80',
      enabled: true,
      keywords: ['cv', 'resume', 'biodata'],
      notes: '',
    },
    {
      id: 'govt-job-apply',
      name: 'Online Govt Job Apply',
      price: 'BDT 50 service charge',
      enabled: true,
      keywords: ['job', 'apply', 'teletalk', 'chakri', 'abedon'],
      notes: '',
    },
    {
      id: 'passport-apply',
      name: 'E-Passport Online Application',
      price: 'Not offered',
      enabled: false,
      keywords: ['e-passport', 'passport apply'],
      notes: '',
    },
  ],
  customRules: 'Passport photos are ready in 5 minutes. We do not offer home delivery.',
  replyMode: 'draft',
  aiProvider: 'local',
  apiKey: '',
  model: '',
  ollamaUrl: 'http://127.0.0.1:11434',
  autoReplyOnAccept: true,
  requireCustomerConfirm: true,
};

const WEB_CUSTOMERS_KEY = 'twi:shop:web-customers';
const WEB_RECORDS_KEY = 'twi:shop:web-customer-records';
const WEB_SNAPSHOTS_KEY = 'twi:shop:web-print-snapshots';
const WEB_CONTEXT_KEY = 'twi:shop:context';

export function isDesktopApp(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)
  );
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

const PAPER_CSS: Record<string, string> = {
  A4: '210mm 297mm',
  'A4-landscape': '297mm 210mm',
  '4R': '101.6mm 152.4mm',
  '5R': '127mm 177.8mm',
  '80mm': '80mm auto',
  '58mm': '58mm auto',
};

export function capturePrintRootSnapshot(paperSize: string): string {
  const printRoot = document.getElementById('print-root');
  if (!printRoot) return '';

  const clone = printRoot.cloneNode(true) as HTMLElement;
  const origCanvases = printRoot.querySelectorAll('canvas');
  const cloneCanvases = clone.querySelectorAll('canvas');

  origCanvases.forEach((canvas, idx) => {
    const target = cloneCanvases[idx];
    if (!target) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const img = document.createElement('img');
      img.src = dataUrl;
      img.style.width = canvas.style.width || `${canvas.width}px`;
      img.style.height = canvas.style.height || `${canvas.height}px`;
      img.className = canvas.className;
      target.replaceWith(img);
    } catch {
      // leave canvas as-is if tainted
    }
  });

  const pageSpec = PAPER_CSS[paperSize] || '210mm 297mm';
  const styles = Array.from(document.querySelectorAll('style'))
    .map((s) => s.textContent || '')
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Archived Print - ${paperSize}</title>
<style>
${styles}
@page { size: ${pageSpec}; margin: 0; }
body { margin: 0; background: #fff; color: #0f172a; }
.print-portal-sheet { display: block !important; }
</style>
</head>
<body>${clone.innerHTML}</body>
</html>`;
}

export async function desktopGetWorkspace(): Promise<WorkspaceInfo> {
  if (isDesktopApp()) {
    return tauriInvoke<WorkspaceInfo>('get_shop_workspace');
  }
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  const setupDone = await getShopValue<boolean>('twi:shop:setup-completed', false);
  return {
    workspacePath: 'Browser IndexedDB Archive (Install Windows App for Local Folders)',
    customersDir: 'IndexedDB://twi-shop/customers',
    totalCustomers: list.length,
    totalFiles: list.reduce((sum, c) => sum + c.fileCount, 0),
    totalBytes: list.reduce((sum, c) => sum + (c.totalBytes ?? 0), 0),
    setupCompleted: setupDone,
  };
}

export async function desktopCompleteOnboarding(input: OnboardingInput): Promise<WorkspaceInfo> {
  if (isDesktopApp()) {
    return tauriInvoke<WorkspaceInfo>('complete_shop_onboarding', { input });
  }
  const current = await desktopGetShopContext();
  await desktopSaveShopContext({
    ...current,
    shopName: input.shopName.trim(),
    ownerName: input.ownerName.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    paymentNumbers: {
      ...current.paymentNumbers,
      bkash: input.bkash.trim(),
      nagad: input.nagad.trim(),
    },
    openingHours: input.openingHours.trim() || current.openingHours,
    weeklyOffDay: input.weeklyOffDay.trim() || current.weeklyOffDay,
  });
  await setShopValue('twi:shop:setup-completed', true);
  const ws = await desktopGetWorkspace();
  return { ...ws, setupCompleted: true };
}

export async function desktopSaveCustomerFile(input: {
  customerId?: string | null;
  category: 'prints' | 'whatsapp' | 'exports' | 'uploads';
  fileName: string;
  base64Data: string;
  mimeType: string;
  toolSlug?: string;
  summary?: string;
}): Promise<CustomerRecord> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerRecord>('save_customer_file', {
      customerId: input.customerId ?? null,
      category: input.category,
      fileName: input.fileName,
      base64Data: input.base64Data,
      mimeType: input.mimeType,
      toolSlug: input.toolSlug ?? null,
      summary: input.summary ?? null,
    });
  }
  const targetId = input.customerId || 'walk_in_general';
  const now = new Date().toISOString();
  const id = `rec_${Date.now()}`;
  const rec: CustomerRecord = {
    id,
    category: input.category,
    fileName: input.fileName,
    relativePath: `${input.category}/${input.fileName}`,
    fullPath: `idb://${targetId}/${id}`,
    mimeType: input.mimeType,
    sizeBytes: Math.floor((input.base64Data.length * 3) / 4),
    tags: [],
    pinned: false,
    notes: '',
    toolSlug: input.toolSlug,
    summary: input.summary,
    createdAt: now,
  };
  const allRecords = await getShopValue<Record<string, CustomerRecord[]>>(WEB_RECORDS_KEY, {});
  allRecords[targetId] = [rec, ...(allRecords[targetId] ?? [])];
  await setShopValue(WEB_RECORDS_KEY, allRecords);
  return rec;
}

export async function desktopUpdateCustomerRecord(input: {
  customerId: string;
  recordId: string;
  newFileName?: string;
  tags?: string[];
  pinned?: boolean;
  notes?: string;
}): Promise<CustomerRecord> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerRecord>('update_customer_record', {
      customerId: input.customerId,
      recordId: input.recordId,
      newFileName: input.newFileName ?? null,
      tags: input.tags ?? null,
      pinned: input.pinned ?? null,
      notes: input.notes ?? null,
    });
  }
  const allRecords = await getShopValue<Record<string, CustomerRecord[]>>(WEB_RECORDS_KEY, {});
  const list = allRecords[input.customerId] ?? [];
  const idx = list.findIndex((r) => r.id === input.recordId);
  if (idx < 0) throw new Error('File record not found');
  list[idx] = {
    ...list[idx],
    fileName: input.newFileName?.trim() || list[idx].fileName,
    tags: input.tags ?? list[idx].tags ?? [],
    pinned: input.pinned ?? list[idx].pinned ?? false,
    notes: input.notes ?? list[idx].notes ?? '',
  };
  allRecords[input.customerId] = list;
  await setShopValue(WEB_RECORDS_KEY, allRecords);
  return list[idx];
}

export async function desktopDeleteCustomerRecord(customerId: string, recordId: string): Promise<void> {
  if (isDesktopApp()) {
    await tauriInvoke('delete_customer_record', { customerId, recordId });
    return;
  }
  const allRecords = await getShopValue<Record<string, CustomerRecord[]>>(WEB_RECORDS_KEY, {});
  allRecords[customerId] = (allRecords[customerId] ?? []).filter((r) => r.id !== recordId);
  await setShopValue(WEB_RECORDS_KEY, allRecords);
}

export async function desktopMoveCustomerRecord(
  fromCustomerId: string,
  toCustomerId: string,
  recordId: string,
): Promise<CustomerRecord> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerRecord>('move_customer_record', {
      fromCustomerId,
      toCustomerId,
      recordId,
    });
  }
  const allRecords = await getShopValue<Record<string, CustomerRecord[]>>(WEB_RECORDS_KEY, {});
  const src = allRecords[fromCustomerId] ?? [];
  const idx = src.findIndex((r) => r.id === recordId);
  if (idx < 0) throw new Error('Record not found');
  const [moved] = src.splice(idx, 1);
  allRecords[fromCustomerId] = src;
  allRecords[toCustomerId] = [moved, ...(allRecords[toCustomerId] ?? [])];
  await setShopValue(WEB_RECORDS_KEY, allRecords);
  return moved;
}

export async function desktopRescanWorkspace(): Promise<RescanSummary> {
  if (isDesktopApp()) {
    return tauriInvoke<RescanSummary>('rescan_shop_workspace');
  }
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  return {
    customersScanned: list.length,
    filesAdded: 0,
    staleRemoved: 0,
    totalFiles: list.reduce((s, c) => s + c.fileCount, 0),
    totalBytes: list.reduce((s, c) => s + (c.totalBytes ?? 0), 0),
  };
}

export async function desktopSearchAllFiles(query: string): Promise<GlobalFileHit[]> {
  if (isDesktopApp()) {
    return tauriInvoke<GlobalFileHit[]>('search_all_customer_files', { query });
  }
  const q = query.trim().toLowerCase();
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  const allRecords = await getShopValue<Record<string, CustomerRecord[]>>(WEB_RECORDS_KEY, {});
  const hits: GlobalFileHit[] = [];
  for (const c of list) {
    for (const rec of allRecords[c.id] ?? []) {
      const ok =
        !q ||
        rec.fileName.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (rec.tags ?? []).some((t) => t.toLowerCase().includes(q));
      if (ok) {
        hits.push({
          customerId: c.id,
          customerName: c.name,
          customerPhone: c.phone,
          folderName: c.folderName,
          record: rec,
        });
      }
    }
  }
  return hits;
}

export async function desktopMergeCustomers(sourceId: string, targetId: string): Promise<CustomerIndexEntry> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerIndexEntry>('merge_customers', { sourceId, targetId });
  }
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  const target = list.find((c) => c.id === targetId);
  if (!target) throw new Error('Target customer not found');
  return target;
}

export async function waRequestPairingCode(phone: string): Promise<{ ok: boolean; code: string }> {
  return tauriInvoke<{ ok: boolean; code: string }>('whatsapp_request_pairing_code', { phone });
}

export async function desktopPickAndSetWorkspace(): Promise<WorkspaceInfo | null> {
  if (!isDesktopApp()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const selected = await open({ directory: true, multiple: false, title: 'Select Shop Workspace Folder' });
  if (!selected || typeof selected !== 'string') return null;
  return tauriInvoke<WorkspaceInfo>('set_shop_workspace', { path: selected });
}

export async function desktopListCustomers(query = ''): Promise<CustomerIndexEntry[]> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerIndexEntry[]>('list_customers', { query });
  }
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.notes.toLowerCase().includes(q),
  );
}

export async function desktopUpsertCustomer(input: {
  id?: string;
  name: string;
  phone: string;
  notes?: string;
}): Promise<CustomerIndexEntry> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerIndexEntry>('upsert_customer', {
      id: input.id ?? null,
      name: input.name,
      phone: input.phone,
      notes: input.notes ?? '',
    });
  }
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  const phone = input.phone.replace(/\D/g, '');
  const now = new Date().toISOString();
  const idx = list.findIndex((c) => (input.id ? c.id === input.id : phone && c.phone === phone));
  let entry: CustomerIndexEntry;
  if (idx >= 0) {
    entry = {
      ...list[idx],
      name: input.name.trim(),
      phone: phone || list[idx].phone,
      notes: (input.notes ?? list[idx].notes).trim(),
      updatedAt: now,
    };
    list[idx] = entry;
  } else {
    entry = {
      id: input.id || (phone ? `cust_${phone}` : `cust_${Date.now()}`),
      name: input.name.trim(),
      phone,
      folderName: `${input.name.trim().replace(/\s+/g, '_')}_${phone || 'general'}`,
      notes: (input.notes ?? '').trim(),
      createdAt: now,
      updatedAt: now,
      printCount: 0,
      fileCount: 0,
    };
    list.unshift(entry);
  }
  await setShopValue(WEB_CUSTOMERS_KEY, list);
  return entry;
}

export async function desktopDeleteCustomer(customerId: string): Promise<void> {
  if (isDesktopApp()) {
    await tauriInvoke('delete_customer', { customerId });
    return;
  }
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  await setShopValue(
    WEB_CUSTOMERS_KEY,
    list.filter((c) => c.id !== customerId),
  );
}

export async function desktopGetCustomerDetail(customerId: string): Promise<CustomerDetail> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerDetail>('get_customer_detail', { customerId });
  }
  const list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  const found = list.find((c) => c.id === customerId);
  if (!found) throw new Error('Customer not found');
  const allRecords = await getShopValue<Record<string, CustomerRecord[]>>(WEB_RECORDS_KEY, {});
  return {
    profile: { ...found, records: allRecords[customerId] ?? [] },
    folderPath: `IndexedDB://customers/${found.folderName}`,
  };
}

export async function desktopSaveCustomerPrint(input: {
  customerId?: string | null;
  toolSlug: string;
  paperSize: string;
  htmlSnapshot: string;
  summary?: string;
}): Promise<CustomerRecord> {
  if (isDesktopApp()) {
    return tauriInvoke<CustomerRecord>('save_customer_print', {
      customerId: input.customerId ?? null,
      toolSlug: input.toolSlug,
      paperSize: input.paperSize,
      htmlSnapshot: input.htmlSnapshot,
      summary: input.summary ?? null,
    });
  }
  const targetId = input.customerId || 'walk_in_general';
  let list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
  if (!list.some((c) => c.id === targetId)) {
    const walkIn = await desktopUpsertCustomer({
      id: 'walk_in_general',
      name: 'Walk-In General',
      phone: '',
      notes: 'Default archive for general prints',
    });
    list = await getShopValue<CustomerIndexEntry[]>(WEB_CUSTOMERS_KEY, []);
    if (!walkIn) throw new Error('Could not create Walk-In archive');
  }
  const now = new Date().toISOString();
  const id = `rec_${Date.now()}`;
  const fileName = `${now.slice(0, 19).replace(/[:T]/g, '-')}_${input.toolSlug}_${input.paperSize}.html`;
  const rec: CustomerRecord = {
    id,
    category: 'prints',
    fileName,
    relativePath: `Prints/${fileName}`,
    fullPath: `idb://${targetId}/${id}`,
    mimeType: 'text/html',
    sizeBytes: input.htmlSnapshot.length,
    toolSlug: input.toolSlug,
    paperSize: input.paperSize,
    summary: input.summary,
    createdAt: now,
  };
  const allRecords = await getShopValue<Record<string, CustomerRecord[]>>(WEB_RECORDS_KEY, {});
  allRecords[targetId] = [rec, ...(allRecords[targetId] ?? [])];
  await setShopValue(WEB_RECORDS_KEY, allRecords);

  const snaps = await getShopValue<Record<string, string>>(WEB_SNAPSHOTS_KEY, {});
  snaps[rec.fullPath] = input.htmlSnapshot;
  await setShopValue(WEB_SNAPSHOTS_KEY, snaps);

  const updated = list.map((c) =>
    c.id === targetId
      ? {
          ...c,
          printCount: allRecords[targetId].filter((r) => r.category === 'prints').length,
          fileCount: allRecords[targetId].length,
          updatedAt: now,
        }
      : c,
  );
  await setShopValue(WEB_CUSTOMERS_KEY, updated);
  return rec;
}

export async function desktopReadPrintSnapshot(fullPath: string): Promise<string> {
  if (isDesktopApp()) {
    return tauriInvoke<string>('read_customer_file_text', { fullPath });
  }
  const snaps = await getShopValue<Record<string, string>>(WEB_SNAPSHOTS_KEY, {});
  return snaps[fullPath] || '';
}

export async function desktopReadFileBase64(fullPath: string): Promise<string> {
  if (!isDesktopApp()) {
    throw new Error('Reading local customer files is available in the Windows Desktop App.');
  }
  return tauriInvoke<string>('read_customer_file_base64', { fullPath });
}

export async function desktopOpenPath(path: string): Promise<void> {
  if (!isDesktopApp()) return;
  await tauriInvoke('open_path_in_explorer', { path });
}

export async function desktopGetShopContext(): Promise<ShopContextData> {
  if (isDesktopApp()) {
    return tauriInvoke<ShopContextData>('get_shop_context');
  }
  const saved = await getShopValue<ShopContextData>(WEB_CONTEXT_KEY, DEFAULT_SHOP_CONTEXT);
  return { ...DEFAULT_SHOP_CONTEXT, ...saved };
}

export async function desktopSaveShopContext(context: ShopContextData): Promise<ShopContextData> {
  if (isDesktopApp()) {
    return tauriInvoke<ShopContextData>('save_shop_context', { context });
  }
  await setShopValue(WEB_CONTEXT_KEY, context);
  return context;
}

export async function desktopNotify(title: string, body: string): Promise<void> {
  if (isDesktopApp()) {
    try {
      await tauriInvoke('send_desktop_notification', { title, body });
    } catch {
      // ignore if user muted notifications
    }
    return;
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}

export async function waStart(): Promise<WhatsAppStatus> {
  return tauriInvoke<WhatsAppStatus>('whatsapp_start');
}

export async function waStop(): Promise<void> {
  await tauriInvoke('whatsapp_stop');
}

export async function waLogout(): Promise<void> {
  await tauriInvoke('whatsapp_logout');
}

export async function waGetState(): Promise<WhatsAppStatePayload> {
  if (!isDesktopApp()) {
    return {
      status: { connectionState: 'disconnected', qrDataUrl: null, connectedPhone: null, connectedName: null },
      messages: [],
      files: [],
      printJobs: [],
    };
  }
  return tauriInvoke<WhatsAppStatePayload>('whatsapp_get_state');
}

export async function waApprovePrintJob(jobId: string): Promise<WhatsAppPrintJob> {
  const res = await tauriInvoke<{ ok: boolean; job: WhatsAppPrintJob }>(
    'whatsapp_approve_print_job',
    { jobId },
  );
  return res.job;
}

export async function waCustomerConfirmJob(jobId: string): Promise<WhatsAppPrintJob> {
  const res = await tauriInvoke<{ ok: boolean; job: WhatsAppPrintJob }>(
    'whatsapp_customer_confirm_job',
    { jobId },
  );
  return res.job;
}

export async function waMarkJobPrinted(
  jobId: string,
  printerName?: string,
): Promise<WhatsAppPrintJob> {
  const res = await tauriInvoke<{ ok: boolean; job: WhatsAppPrintJob }>(
    'whatsapp_mark_job_printed',
    { jobId, printerName: printerName ?? null },
  );
  return res.job;
}

export async function waHandoverJob(jobId: string): Promise<WhatsAppPrintJob> {
  const res = await tauriInvoke<{ ok: boolean; job: WhatsAppPrintJob }>(
    'whatsapp_handover_job',
    { jobId },
  );
  return res.job;
}

export async function waDismissPrintJob(jobId: string): Promise<void> {
  await tauriInvoke('whatsapp_dismiss_print_job', { jobId });
}

export async function waSendMessage(
  phone: string,
  text: string,
  customerName?: string,
): Promise<void> {
  await tauriInvoke('whatsapp_send_message', { phone, text, customerName });
}

export async function waTestAi(payload: {
  message: string;
  fileName?: string;
  pageCount?: number;
  shopContext: ShopContextData;
}): Promise<{
  parsedOrder: ParsedPrintOrder | null;
  aiReply: {
    replyText: string;
    needsOwner: boolean;
    providerUsed: string;
    matchedIntent: string;
    smartSuggestions?: string[];
  };
}> {
  if (isDesktopApp()) {
    return tauriInvoke('whatsapp_test_ai', {
      message: payload.message,
      fileName: payload.fileName ?? null,
      pageCount: payload.pageCount ?? null,
      shopContext: payload.shopContext,
    });
  }
  return {
    parsedOrder: null,
    aiReply: {
      replyText: `${payload.shopContext.shopName}: Desktop WhatsApp bridge runs inside the Windows App (.exe). Your saved Shop Context (${payload.shopContext.services.filter((s) => s.enabled).length} enabled services) will power instant replies there.`,
      needsOwner: false,
      providerUsed: 'local',
      matchedIntent: 'web_preview',
      smartSuggestions: [
        `Thanks for messaging ${payload.shopContext.shopName}! Please send your file or order details.`,
        `Location: ${payload.shopContext.address}. Open: ${payload.shopContext.openingHours}.`,
        `For quick assistance, call ${payload.shopContext.phone}.`,
      ],
    },
  };
}

// --- Security Vault & E2E Encryption ---

export const EMPTY_VAULT_SECRETS: VaultSecretsPayload = {
  geminiApiKey: '',
  openaiApiKey: '',
  anthropicApiKey: '',
  openrouterApiKey: '',
  ollamaUrl: 'http://127.0.0.1:11434',
  metaPhoneNumberId: '',
  metaWabaId: '',
  metaAccessToken: '',
  metaWebhookVerifyToken: '',
  metaApiVersion: 'v21.0',
  webhookUrl: '',
  webhookSecret: '',
  customGatewayUrl: '',
  customGatewayAuthHeader: 'Authorization',
  customGatewayToken: '',
  courierApiKey: '',
};

export async function desktopGetSecurityStatus(): Promise<SecurityStatus> {
  if (isDesktopApp()) {
    return tauriInvoke<SecurityStatus>('get_security_status');
  }
  return {
    cipher: 'AES-256-GCM',
    kdf: 'Argon2id',
    vaultExists: false,
    pinProtected: false,
    unlocked: true,
    lockoutRemainingSec: 0,
    configuredProviders: [],
    encryptedFilesCount: 0,
    bridgeHardening: {
      timingSafeAuth: true,
      strictCors: true,
      rateLimited: true,
      hmacWebhooks: true,
    },
  };
}

export async function desktopGetVaultSecretsMasked(): Promise<VaultSecretsMasked> {
  if (isDesktopApp()) {
    return tauriInvoke<VaultSecretsMasked>('get_vault_secrets_masked');
  }
  const emptyField: MaskedField = { isSet: false, hint: '' };
  return {
    geminiApiKey: emptyField,
    openaiApiKey: emptyField,
    anthropicApiKey: emptyField,
    openrouterApiKey: emptyField,
    ollamaUrl: 'http://127.0.0.1:11434',
    metaPhoneNumberId: '',
    metaWabaId: '',
    metaAccessToken: emptyField,
    metaWebhookVerifyToken: emptyField,
    metaApiVersion: 'v21.0',
    webhookUrl: '',
    webhookSecret: emptyField,
    customGatewayUrl: '',
    customGatewayAuthHeader: 'Authorization',
    customGatewayToken: emptyField,
    courierApiKey: emptyField,
  };
}

export async function desktopGetVaultSecretsForEdit(): Promise<VaultSecretsPayload> {
  if (isDesktopApp()) {
    return tauriInvoke<VaultSecretsPayload>('get_vault_secrets_for_edit');
  }
  return { ...EMPTY_VAULT_SECRETS };
}

export async function desktopSaveVaultSecrets(secrets: VaultSecretsPayload): Promise<SecurityStatus> {
  if (!isDesktopApp()) {
    throw new Error('Encrypted Vault storage requires the Windows Desktop App.');
  }
  return tauriInvoke<SecurityStatus>('save_vault_secrets', { secrets });
}

export async function desktopSetVaultPin(newPin: string, currentPin?: string): Promise<SecurityStatus> {
  return tauriInvoke<SecurityStatus>('set_vault_pin', {
    newPin,
    currentPin: currentPin ?? null,
  });
}

export async function desktopUnlockVault(pin: string): Promise<SecurityStatus> {
  return tauriInvoke<SecurityStatus>('unlock_vault', { pin });
}

export async function desktopLockVault(): Promise<SecurityStatus> {
  return tauriInvoke<SecurityStatus>('lock_vault');
}

export async function desktopRemoveVaultPin(currentPin: string): Promise<SecurityStatus> {
  return tauriInvoke<SecurityStatus>('remove_vault_pin', { currentPin });
}

export async function desktopResetVault(): Promise<SecurityStatus> {
  if (!isDesktopApp()) {
    throw new Error('Encrypted Vault requires the Windows Desktop App.');
  }
  return tauriInvoke<SecurityStatus>('reset_vault');
}

export async function desktopEncryptCustomerFile(fullPath: string): Promise<string> {
  return tauriInvoke<string>('encrypt_customer_file', { fullPath });
}

export async function desktopDecryptCustomerFileBase64(fullPath: string): Promise<string> {
  return tauriInvoke<string>('decrypt_customer_file_base64', { fullPath });
}

export async function desktopDecryptCustomerFileToDisk(fullPath: string): Promise<string> {
  return tauriInvoke<string>('decrypt_customer_file_to_disk', { fullPath });
}

// --- Auto-Updater & Portable Node Runtime Downloader ---

export async function desktopCheckAppUpdate(): Promise<AppUpdateInfo> {
  if (!isDesktopApp()) {
    return {
      currentVersion: '1.3.4',
      latestVersion: '1.3.4',
      updateAvailable: false,
      releaseNotes: '',
      assetName: null,
      downloadUrl: null,
      sizeBytes: null,
      releasePageUrl: 'https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/latest',
    };
  }
  return tauriInvoke<AppUpdateInfo>('check_app_update');
}

export async function desktopDownloadAndInstallUpdate(
  downloadUrl: string,
  fileName: string,
): Promise<{ ok: boolean; path: string; sizeBytes: number }> {
  return tauriInvoke('download_and_install_update', { downloadUrl, fileName });
}

export async function desktopCheckNodeRuntime(): Promise<NodeRuntimeStatus> {
  if (!isDesktopApp()) {
    return { available: false, path: null, isPortable: false, version: null };
  }
  return tauriInvoke<NodeRuntimeStatus>('check_node_runtime');
}

export async function desktopDownloadPortableNode(): Promise<{
  ok: boolean;
  path: string;
  version: string;
  sizeBytes: number;
}> {
  return tauriInvoke('download_portable_node_runtime');
}

// --- Expanded WhatsApp APIs & Smart Suggestions ---

export async function waCloudApiTest(): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  return tauriInvoke('whatsapp_cloud_api_test');
}

export async function waCloudApiSend(
  phone: string,
  text: string,
  templateName?: string,
): Promise<{ ok: boolean; message?: WhatsAppMessage; error?: string }> {
  return tauriInvoke('whatsapp_cloud_api_send', {
    phone,
    text,
    templateName: templateName ?? null,
  });
}

export async function waGatewaySend(
  phone: string,
  text: string,
): Promise<{ ok: boolean; status?: number; message?: WhatsAppMessage }> {
  return tauriInvoke('whatsapp_gateway_send', { phone, text });
}

export async function waWebhookTest(): Promise<{ ok: boolean; status?: number; error?: string }> {
  return tauriInvoke('whatsapp_webhook_test');
}

export async function waGetSuggestions(
  message: string,
  customerName?: string,
  hasFile = false,
): Promise<string[]> {
  if (!isDesktopApp()) {
    return [
      'Thanks for reaching out! Please send your file or order details here.',
      'Please confirm how many copies you need and whether B&W or Color.',
      'We will reply with the exact total and ready time shortly.',
    ];
  }
  const res = await tauriInvoke<{ ok: boolean; suggestions: string[] }>('whatsapp_get_suggestions', {
    message,
    customerName: customerName ?? null,
    hasFile,
  });
  return res.suggestions ?? [];
}

export async function waAcceptDownload(downloadId: string): Promise<void> {
  await tauriInvoke('whatsapp_accept_download', { downloadId });
}

export async function waRejectDownload(downloadId: string): Promise<void> {
  await tauriInvoke('whatsapp_reject_download', { downloadId });
}

export async function waUpdateDownloadPolicy(
  policy: DownloadPolicy,
  maxAutoMb = 10,
): Promise<void> {
  await tauriInvoke('whatsapp_update_download_policy', { policy, maxAutoMb });
}

// --- Advanced AI Copilot Rust Vault Proxy ---

export async function desktopAiCopilotChat(input: {
  provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama';
  model?: string;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{ ok: boolean; provider: string; model: string; reply: string }> {
  return tauriInvoke('ai_copilot_chat', {
    provider: input.provider,
    model: input.model ?? null,
    systemPrompt: input.systemPrompt,
    messages: input.messages,
  });
}

// --- v1.3.0 Printers, Live Scanner Feed, Daily Token Queue & BD Portal Staging Packs ---

const WEB_TOKENS_KEY = 'twi:shop:web-print-tokens';

function todayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function desktopListPrinters(): Promise<WindowsPrinterInfo[]> {
  if (!isDesktopApp()) return [];
  return tauriInvoke<WindowsPrinterInfo[]>('list_windows_printers');
}

export async function desktopGetPrinterQueueJobs(
  printerName?: string,
): Promise<PrinterQueueJob[]> {
  if (!isDesktopApp()) return [];
  return tauriInvoke<PrinterQueueJob[]>('get_printer_queue_jobs', {
    printerName: printerName ?? null,
  });
}

export async function desktopOpenPrinterSettings(): Promise<void> {
  if (!isDesktopApp()) return;
  await tauriInvoke('open_windows_printer_settings');
}

export async function desktopDirectPrintFile(
  filePath: string,
  printerName?: string,
  copies = 1,
): Promise<string> {
  if (!isDesktopApp()) {
    throw new Error('Direct Windows printing requires the Desktop App (.exe).');
  }
  return tauriInvoke<string>('direct_print_file', {
    filePath,
    printerName: printerName ?? null,
    copies,
  });
}

export interface DirectPrintResult {
  message: string;
  filePath: string;
}

export async function desktopDirectPrintBase64(
  fileName: string,
  base64Data: string,
  printerName?: string,
  copies = 1,
): Promise<DirectPrintResult> {
  if (!isDesktopApp()) {
    throw new Error('Direct Windows printing requires the Desktop App (.exe).');
  }
  return tauriInvoke<DirectPrintResult>('direct_print_base64', {
    fileName,
    base64Data,
    printerName: printerName ?? null,
    copies,
  });
}

export async function desktopOpenExternalUrl(url: string): Promise<void> {
  const clean = url.trim();
  if (!/^https?:\/\//i.test(clean)) return;
  if (isDesktopApp()) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(clean);
      return;
    } catch {
      // Fallback below if opener plugin fails
    }
  }
  window.open(clean, '_blank', 'noopener,noreferrer');
}

export async function desktopListScanners(): Promise<WindowsScannerInfo[]> {
  if (!isDesktopApp()) return [];
  return tauriInvoke<WindowsScannerInfo[]>('list_windows_scanners');
}

export async function desktopTriggerWiaScan(input: {
  scannerId?: string;
  dpi?: number;
  colorMode?: 'color' | 'gray' | 'bw';
  customerId?: string;
}): Promise<ScannedFileEntry> {
  if (!isDesktopApp()) {
    throw new Error('Direct WIA scanning requires the Windows Desktop App (.exe).');
  }
  return tauriInvoke<ScannedFileEntry>('trigger_wia_scan', {
    scannerId: input.scannerId ?? null,
    dpi: input.dpi ?? 300,
    colorMode: input.colorMode ?? 'color',
    customerId: input.customerId ?? null,
  });
}

export async function desktopGetScanWatchFolders(): Promise<string[]> {
  if (!isDesktopApp()) return [];
  return tauriInvoke<string[]>('get_scan_watch_folders');
}

export async function desktopSetScanWatchFolders(folders: string[]): Promise<string[]> {
  if (!isDesktopApp()) return folders;
  return tauriInvoke<string[]>('set_scan_watch_folders', { folders });
}

export async function desktopListScannedFiles(limit = 40): Promise<ScannedFileEntry[]> {
  if (!isDesktopApp()) return [];
  return tauriInvoke<ScannedFileEntry[]>('list_scanned_files', { limit });
}

export async function desktopReadScanFileBase64(scanPath: string): Promise<string> {
  return tauriInvoke<string>('read_scan_file_base64', { scanPath });
}

export async function desktopAssignScanToCustomer(
  scanPath: string,
  customerId: string,
): Promise<CustomerRecord> {
  return tauriInvoke<CustomerRecord>('assign_scan_to_customer', {
    scanPath,
    customerId,
  });
}

export async function desktopListPrintTokens(): Promise<PrintTokenEntry[]> {
  if (isDesktopApp()) {
    return tauriInvoke<PrintTokenEntry[]>('list_print_tokens');
  }
  const today = todayDateKey();
  const list = await getShopValue<PrintTokenEntry[]>(WEB_TOKENS_KEY, []);
  return list.filter((t) => t.tokenDate === today);
}

export async function desktopCreatePrintToken(input: {
  customerId: string;
  customerName: string;
  customerPhone: string;
  fileName: string;
  filePath: string;
  printerName?: string;
  copies?: number;
  summary?: string;
  source?: 'whatsapp' | 'direct' | 'scanner' | 'portal';
  status?: PrintTokenEntry['status'];
  whatsappJobId?: string;
}): Promise<PrintTokenEntry> {
  if (isDesktopApp()) {
    return tauriInvoke<PrintTokenEntry>('create_print_token', {
      customerId: input.customerId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      fileName: input.fileName,
      filePath: input.filePath,
      printerName: input.printerName ?? null,
      copies: input.copies ?? 1,
      summary: input.summary ?? null,
      source: input.source ?? 'direct',
      status: input.status ?? 'awaiting_shopkeeper',
      whatsappJobId: input.whatsappJobId ?? null,
    });
  }
  const today = todayDateKey();
  const existing = (await getShopValue<PrintTokenEntry[]>(WEB_TOKENS_KEY, [])).filter(
    (t) => t.tokenDate === today,
  );
  if (input.whatsappJobId) {
    const dup = existing.find((t) => t.whatsappJobId === input.whatsappJobId);
    if (dup) return dup;
  }
  const seq = existing.reduce((m, t) => Math.max(m, t.tokenSeq), 0) + 1;
  const now = new Date().toISOString();
  const entry: PrintTokenEntry = {
    id: `tok_${Date.now()}_${seq}`,
    tokenNumber: `T-${String(seq).padStart(3, '0')}`,
    tokenSeq: seq,
    tokenDate: today,
    status: input.status ?? 'awaiting_shopkeeper',
    customerId: input.customerId,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    fileName: input.fileName,
    filePath: input.filePath,
    printerName: input.printerName ?? '',
    copies: input.copies ?? 1,
    summary: input.summary ?? 'Direct Print',
    source: input.source ?? 'direct',
    whatsappJobId: input.whatsappJobId ?? null,
    createdAt: now,
    updatedAt: now,
  };
  await setShopValue(WEB_TOKENS_KEY, [entry, ...existing]);
  return entry;
}

export async function desktopUpdatePrintTokenStatus(
  tokenId: string,
  status: PrintTokenEntry['status'],
  printerName?: string,
): Promise<PrintTokenEntry> {
  if (isDesktopApp()) {
    return tauriInvoke<PrintTokenEntry>('update_print_token_status', {
      tokenId,
      status,
      printerName: printerName ?? null,
    });
  }
  const list = await getShopValue<PrintTokenEntry[]>(WEB_TOKENS_KEY, []);
  const idx = list.findIndex((t) => t.id === tokenId || t.tokenNumber === tokenId);
  if (idx < 0) throw new Error('Token not found');
  list[idx] = {
    ...list[idx],
    status,
    printerName: printerName || list[idx].printerName,
    updatedAt: new Date().toISOString(),
  };
  await setShopValue(WEB_TOKENS_KEY, list);
  return list[idx];
}

export async function desktopLookupPrintToken(query: string): Promise<PrintTokenEntry | null> {
  if (isDesktopApp()) {
    return tauriInvoke<PrintTokenEntry | null>('lookup_print_token', { query });
  }
  const list = await desktopListPrintTokens();
  const q = query.trim().toUpperCase();
  if (!q) return null;
  const num = Number(q.replace(/^T-?/, ''));
  const normalized = Number.isFinite(num) && num > 0 ? `T-${String(num).padStart(3, '0')}` : q;
  return (
    list.find(
      (t) => t.tokenNumber.toUpperCase() === normalized || t.customerPhone.includes(q),
    ) ?? null
  );
}

export async function desktopPreparePortalStagingPack(input: {
  customerId?: string | null;
  portalSlug: string;
  portalName: string;
  summaryText: string;
  existingFilePaths: string[];
  uploadedFiles: PortalUploadFileInput[];
}): Promise<PortalStagingPackResult> {
  if (isDesktopApp()) {
    return tauriInvoke<PortalStagingPackResult>('prepare_portal_staging_pack', {
      customerId: input.customerId ?? null,
      portalSlug: input.portalSlug,
      portalName: input.portalName,
      summaryText: input.summaryText,
      existingFilePaths: input.existingFilePaths,
      uploadedFiles: input.uploadedFiles,
    });
  }
  return {
    packFolderPath: `WebPreview/PortalPacks/${input.portalSlug}`,
    summaryPath: `WebPreview/PortalPacks/${input.portalSlug}/${input.portalSlug}_application_data.txt`,
    savedFiles: [`${input.portalSlug}_application_data.txt`, ...input.uploadedFiles.map((f) => f.fileName)],
  };
}

export interface NativeWordPdfResult {
  engine: 'ms-word' | 'libreoffice';
  pdfBase64: string;
  fileName: string;
}

export async function desktopConvertWordToPdfNative(
  fileName: string,
  base64Data: string,
): Promise<NativeWordPdfResult> {
  if (!isDesktopApp()) {
    throw new Error('NATIVE_OFFICE_UNAVAILABLE: Desktop app required.');
  }
  return tauriInvoke<NativeWordPdfResult>('convert_word_to_pdf_native', {
    fileName,
    base64Data,
  });
}

export async function desktopPickScanFolder(): Promise<string | null> {
  if (!isDesktopApp()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const selected = await open({ directory: true, multiple: false, title: 'Select Scanner Output Folder' });
  return typeof selected === 'string' ? selected : null;
}

export function announceTokenSpeech(tokenNumber: string, customerName?: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const spokenToken = tokenNumber.replace('-', ' ');
    const who = customerName ? ` for ${customerName}` : '';
    const msg = `Print complete. Token ${spokenToken}${who} is ready for pickup.`;
    const utter = new SpeechSynthesisUtterance(msg);
    utter.rate = 0.96;
    utter.pitch = 1.0;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors on systems without TTS voices
  }
}

export function reprintHtmlSnapshot(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  const trigger = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 1500);
    }
  };
  window.setTimeout(trigger, 300);
}
