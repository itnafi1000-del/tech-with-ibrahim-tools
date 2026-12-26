import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import QRCode from 'qrcode';
import { PDFDocument } from 'pdf-lib';
import { normalizeBdPhone, parsePrintOrder } from './printParser';
import { generateShopAiReply, generateSmartSuggestions } from './shopAiEngine';
import type {
  BridgeEvent,
  BridgeFileRecord,
  BridgeMessage,
  BridgePrintJob,
  DownloadPolicy,
  PendingDownloadRecord,
  ShopContext,
  VaultBridgeConfig,
} from './types';

function stripExtendedPrefix(p: string): string {
  if (p.startsWith('\\\\?\\UNC\\')) {
    return `\\\\${p.slice('\\\\?\\UNC\\'.length)}`;
  }
  if (p.startsWith('\\\\?\\')) {
    return p.slice('\\\\?\\'.length);
  }
  return p;
}

function parseArgs(): { port: number; token: string; shopRoot: string } {
  const args = process.argv.slice(2);
  let port = 0;
  let token = process.env.TWI_BRIDGE_TOKEN || '';
  let shopRoot = process.env.TWI_SHOP_ROOT || '';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) {
      port = Number(args[++i]) || 0;
    } else if (args[i] === '--token' && args[i + 1]) {
      token = args[++i];
    } else if (args[i] === '--shop-root' && args[i + 1]) {
      shopRoot = args[++i];
    }
  }

  shopRoot = stripExtendedPrefix(shopRoot || path.join(process.cwd(), 'twi-shop-data'));
  if (!token) {
    token = crypto.randomBytes(24).toString('hex');
  }
  return { port, token, shopRoot };
}

const config = parseArgs();
const logger = pino({ level: 'silent' });
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

// In-memory runtime secrets pushed from Rust AES-256-GCM vault (never written to disk)
let runtimeSecrets: VaultBridgeConfig = {};

// Download permission policy
let downloadPolicy: DownloadPolicy = 'ask_above_mb';
let maxAutoDownloadMb = 10;
const pendingMediaMap = new Map<
  string,
  {
    msg: WAMessage;
    customer: { id: string; name: string; phone: string; folderPath: string; whatsappDir: string };
    record: PendingDownloadRecord;
    caption: string;
    remoteJid: string;
  }
>();

// Sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function isRateLimited(bucketKey: string, maxPerMinute: number): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const arr = (rateBuckets.get(bucketKey) || []).filter((t) => t > windowStart);
  if (arr.length >= maxPerMinute) {
    rateBuckets.set(bucketKey, arr);
    return true;
  }
  arr.push(now);
  rateBuckets.set(bucketKey, arr);
  return false;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  return /^(https?:\/\/(localhost|127\.0\.0\.1|tauri\.localhost)(:\d+)?|tauri:\/\/localhost)$/i.test(
    origin,
  );
}

function isAllowedHost(host: string | undefined): boolean {
  if (!host) return true;
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host);
}

function sanitizeFolderName(raw: string): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/\.+$/g, '')
    .trim();
  const safe = cleaned.slice(0, 60) || 'Customer';
  return /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(safe) ? `_${safe}` : safe;
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/\.+$/g, '').trim();
  return cleaned.slice(0, 120) || 'file';
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDir(path.dirname(filePath));
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function loadShopContext(): ShopContext {
  const fallback: ShopContext = {
    shopName: 'Tech With Ibrahim Studio',
    ownerName: 'Ibrahim',
    address: 'Dhaka, Bangladesh',
    phone: '01700000000',
    paymentNumbers: { bkash: '', nagad: '', rocket: '' },
    openingHours: '9:00 AM - 10:00 PM',
    weeklyOffDay: 'Friday',
    services: [
      { id: 'bw-print', name: 'B&W Print / Photocopy', price: 'BDT 3 per page', enabled: true, keywords: ['print', 'bw', 'photocopy', 'xerox', 'প্রিন্ট', 'ফটোকপি', 'সাদাকালো'] },
      { id: 'color-print', name: 'Color Print', price: 'BDT 10 per page', enabled: true, keywords: ['color', 'colour', 'রঙিন', 'কালার'] },
      { id: 'passport-photo', name: 'Passport Photo (4 pcs)', price: 'BDT 50', enabled: true, keywords: ['passport', 'photo', 'পাসপোর্ট', 'ছবি', 'stamp'] },
      { id: 'cv-compose', name: 'CV Compose & Print', price: 'BDT 80', enabled: true, keywords: ['cv', 'resume', 'সিভি', 'biodata'] },
      { id: 'govt-job-apply', name: 'Online Govt Job Apply', price: 'BDT 50 service charge', enabled: true, keywords: ['job', 'apply', 'teletalk', 'চাকরি', 'আবেদন'] },
      { id: 'passport-apply', name: 'Passport Online Application', price: 'Not available', enabled: false, keywords: ['e-passport', 'passport apply', 'পাসপোর্ট আবেদন'] },
    ],
    customRules: 'Passport photos are ready in 5 minutes. We do not offer home delivery.',
    replyMode: 'draft',
    aiProvider: 'local',
    autoReplyOnAccept: true,
    requireCustomerConfirm: true,
  };
  const loaded = readJson<ShopContext>(path.join(config.shopRoot, 'shop-context.json'), fallback);
  return {
    ...fallback,
    ...loaded,
    requireCustomerConfirm: loaded.requireCustomerConfirm ?? true,
  };
}

interface DiskCustomerIndexEntry {
  id: string;
  name: string;
  phone: string;
  folderName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  printCount: number;
  fileCount: number;
}

interface DiskCustomerRecord {
  id: string;
  category: 'prints' | 'whatsapp' | 'exports' | 'uploads';
  fileName: string;
  relativePath: string;
  fullPath: string;
  mimeType: string;
  sizeBytes: number;
  toolSlug?: string;
  paperSize?: string;
  summary?: string;
  createdAt: string;
}

interface DiskCustomerProfile {
  id: string;
  name: string;
  phone: string;
  folderName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  records: DiskCustomerRecord[];
}

function ensureCustomerForSender(phoneRaw: string, pushName?: string): {
  id: string;
  name: string;
  phone: string;
  folderPath: string;
  whatsappDir: string;
} {
  const phone = normalizeBdPhone(phoneRaw);
  const indexPath = path.join(config.shopRoot, 'customers-index.json');
  const customersDir = path.join(config.shopRoot, 'Customers');
  ensureDir(customersDir);

  const index = readJson<DiskCustomerIndexEntry[]>(indexPath, []);
  let existing = index.find((c) => normalizeBdPhone(c.phone) === phone);
  const now = new Date().toISOString();

  if (!existing) {
    const cleanName = (pushName || `WhatsApp ${phone}`).trim() || `WhatsApp ${phone}`;
    const folderName = `${sanitizeFolderName(cleanName)}_${sanitizeFolderName(phone)}`;
    const id = `wa_${phone}`;
    existing = {
      id,
      name: cleanName,
      phone,
      folderName,
      notes: 'Auto-created from WhatsApp',
      createdAt: now,
      updatedAt: now,
      printCount: 0,
      fileCount: 0,
    };
    index.unshift(existing);
    writeJsonAtomic(indexPath, index);
  }

  const folderPath = path.join(customersDir, existing.folderName);
  const whatsappDir = path.join(folderPath, 'WhatsApp');
  ensureDir(whatsappDir);
  ensureDir(path.join(folderPath, 'Prints'));
  ensureDir(path.join(folderPath, 'Exports'));
  ensureDir(path.join(folderPath, 'Uploads'));

  const profilePath = path.join(folderPath, 'profile.json');
  if (!fs.existsSync(profilePath)) {
    const profile: DiskCustomerProfile = {
      id: existing.id,
      name: existing.name,
      phone: existing.phone,
      folderName: existing.folderName,
      notes: existing.notes,
      createdAt: existing.createdAt,
      updatedAt: now,
      records: [],
    };
    writeJsonAtomic(profilePath, profile);
  }

  return {
    id: existing.id,
    name: existing.name,
    phone: existing.phone,
    folderPath,
    whatsappDir,
  };
}

function appendCustomerWhatsAppRecord(
  customer: { id: string; folderPath: string },
  record: DiskCustomerRecord,
): void {
  const profilePath = path.join(customer.folderPath, 'profile.json');
  const profile = readJson<DiskCustomerProfile>(profilePath, {
    id: customer.id,
    name: 'Customer',
    phone: '',
    folderName: path.basename(customer.folderPath),
    notes: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    records: [],
  });
  profile.records.unshift(record);
  profile.updatedAt = new Date().toISOString();
  writeJsonAtomic(profilePath, profile);

  const indexPath = path.join(config.shopRoot, 'customers-index.json');
  const index = readJson<DiskCustomerIndexEntry[]>(indexPath, []);
  const entry = index.find((c) => c.id === customer.id);
  if (entry) {
    entry.fileCount = profile.records.length;
    entry.updatedAt = profile.updatedAt;
    writeJsonAtomic(indexPath, index);
  }
}

// Runtime state
let sock: WASocket | null = null;
let connectionState: 'disconnected' | 'connecting' | 'qr' | 'connected' = 'disconnected';
let qrDataUrl: string | null = null;
let connectedPhone: string | null = null;
let connectedName: string | null = null;
let lastError: string | null = null;
let reconnectAttempts = 0;
let userDisconnected = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let eventSeq = 0;

const events: BridgeEvent[] = [];
const statePath = path.join(config.shopRoot, 'whatsapp-state.json');

interface PersistedBridgeState {
  messages: BridgeMessage[];
  files: BridgeFileRecord[];
  printJobs: BridgePrintJob[];
  pendingDownloads: PendingDownloadRecord[];
  tokenDate?: string;
  tokenSeq?: number;
}

const persisted = readJson<PersistedBridgeState>(statePath, {
  messages: [],
  files: [],
  printJobs: [],
  pendingDownloads: [],
  tokenDate: '',
  tokenSeq: 0,
});
if (!Array.isArray(persisted.pendingDownloads)) {
  persisted.pendingDownloads = [];
}

function todayLocalKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function allocateDailyToken(): string {
  const today = todayLocalKey();
  if (persisted.tokenDate !== today) {
    persisted.tokenDate = today;
    persisted.tokenSeq = 0;
  }
  persisted.tokenSeq = (persisted.tokenSeq || 0) + 1;
  return `T-${String(persisted.tokenSeq).padStart(3, '0')}`;
}

function isCustomerConfirmationText(raw: string): boolean {
  const t = raw.trim().toLowerCase();
  if (!t || t.length > 48) return false;
  if (/\b(no|cancel|wait|don't|dont|না|বাতিল)\b/i.test(t)) return false;
  if (
    /^(confirm|confirmed|yes|y|ok|okay|ji|ha|haa|done|print|start|ready|হ্যাঁ|জি|ওকে|ঠিক আছে|কনফার্ম|প্রিন্ট|দাও|দিন|করেন|করুন)(\s|!|\.|,)*$/i.test(
      t,
    )
  ) {
    return true;
  }
  return t.length <= 28 && /(confirm|কনফার্ম|ok print|print koren|প্রিন্ট করুন|প্রিন্ট দাও)/i.test(t);
}

async function sendWaNotificationToPhone(phoneRaw: string, text: string): Promise<boolean> {
  if (!sock || connectionState !== 'connected') return false;
  const digits = phoneRaw.replace(/\D/g, '');
  if (!digits) return false;
  const waJid = `${digits.startsWith('0') && digits.length === 11 ? '88' + digits : digits}@s.whatsapp.net`;
  try {
    await sock.sendMessage(waJid, { text });
    return true;
  } catch {
    return false;
  }
}

function saveBridgeState(): void {
  persisted.messages = persisted.messages.slice(0, 300);
  persisted.files = persisted.files.slice(0, 300);
  persisted.printJobs = persisted.printJobs.slice(0, 200);
  persisted.pendingDownloads = persisted.pendingDownloads.slice(0, 100);
  writeJsonAtomic(statePath, persisted);
}

function pushEvent(type: BridgeEvent['type'], payload: Record<string, unknown>): void {
  eventSeq += 1;
  events.push({
    seq: eventSeq,
    type,
    payload,
    timestamp: new Date().toISOString(),
  });
  if (events.length > 200) {
    events.splice(0, events.length - 200);
  }
}

async function dispatchOutboundWebhook(
  eventType: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const url = runtimeSecrets.webhookUrl?.trim();
  if (!url) return { ok: false, error: 'Webhook URL is not configured in Security Vault.' };
  const body = JSON.stringify({
    event: eventType,
    timestamp: new Date().toISOString(),
    data: payload,
  });
  const ts = String(Math.floor(Date.now() / 1000));
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-TWI-Event': eventType,
    'X-TWI-Timestamp': ts,
  };
  if (runtimeSecrets.webhookSecret?.trim()) {
    const sig = crypto
      .createHmac('sha256', runtimeSecrets.webhookSecret.trim())
      .update(`${ts}.${body}`)
      .digest('hex');
    headers['X-TWI-Signature'] = `sha256=${sig}`;
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(10_000),
    });
    pushEvent('webhook_sent', { eventType, status: res.status, ok: res.ok });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function extractMessageText(msg: WAMessage): string {
  const m = msg.message;
  if (!m) return '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.documentMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  ).trim();
}

function mimeToExt(mime: string): string {
  if (mime.includes('pdf')) return '.pdf';
  if (mime.includes('jpeg') || mime.includes('jpg')) return '.jpg';
  if (mime.includes('png')) return '.png';
  if (mime.includes('webp')) return '.webp';
  if (mime.includes('wordprocessingml')) return '.docx';
  if (mime.includes('msword')) return '.doc';
  if (mime.includes('spreadsheetml')) return '.xlsx';
  return '.bin';
}

function getDeclaredFileSize(msg: WAMessage): number {
  const rawLen = msg.message?.documentMessage?.fileLength ?? msg.message?.imageMessage?.fileLength ?? 0;
  if (typeof rawLen === 'number') return rawLen;
  if (typeof rawLen === 'bigint') return Number(rawLen);
  if (typeof rawLen === 'object' && rawLen !== null && 'toNumber' in rawLen) {
    try {
      return (rawLen as { toNumber: () => number }).toNumber();
    } catch {
      return 0;
    }
  }
  return Number(rawLen) || 0;
}

async function materializeMediaDownload(
  msg: WAMessage,
  customer: { id: string; name: string; phone: string; folderPath: string; whatsappDir: string },
  caption: string,
): Promise<{
  savedFilePath: string;
  savedFileName: string;
  mimeType: string;
  sizeBytes: number;
  pageCount?: number;
  printJobId?: string;
}> {
  const docMsg = msg.message?.documentMessage;
  const imgMsg = msg.message?.imageMessage;
  const buffer = (await downloadMediaMessage(
    msg,
    'buffer',
    {},
    { logger, reuploadRequest: sock!.updateMediaMessage },
  )) as Buffer;

  const mimeType = docMsg?.mimetype || imgMsg?.mimetype || 'application/octet-stream';
  const origName = docMsg?.fileName || `whatsapp_image_${Date.now()}${mimeToExt(mimeType)}`;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const savedFileName = sanitizeFileName(`${stamp}_${origName}`);
  const savedFilePath = path.join(customer.whatsappDir, savedFileName);
  fs.writeFileSync(savedFilePath, buffer);
  const sizeBytes = buffer.byteLength;
  const now = new Date().toISOString();

  let pageCount: number | undefined;
  if (mimeType.includes('pdf') || savedFileName.toLowerCase().endsWith('.pdf')) {
    try {
      const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      pageCount = pdfDoc.getPageCount();
    } catch {
      pageCount = undefined;
    }
  }

  const fileRecord: BridgeFileRecord = {
    id: crypto.randomUUID(),
    customerId: customer.id,
    customerPhone: customer.phone,
    customerName: customer.name,
    fileName: savedFileName,
    savedPath: savedFilePath,
    mimeType,
    sizeBytes,
    pageCount,
    caption: caption || undefined,
    receivedAt: now,
  };
  persisted.files.unshift(fileRecord);

  appendCustomerWhatsAppRecord(customer, {
    id: fileRecord.id,
    category: 'whatsapp',
    fileName: savedFileName,
    relativePath: path.join('WhatsApp', savedFileName),
    fullPath: savedFilePath,
    mimeType,
    sizeBytes,
    summary: pageCount ? `WhatsApp PDF (${pageCount} pages)` : 'WhatsApp file received',
    createdAt: now,
  });

  pushEvent('new_file', {
    customerName: customer.name,
    customerPhone: customer.phone,
    fileName: savedFileName,
    savedPath: savedFilePath,
    pageCount,
  });

  const shopContext = loadShopContext();
  let printJobId: string | undefined;
  const order = parsePrintOrder(caption, { fileName: savedFileName, mimeType, pageCount }, shopContext);
  if (order) {
    const needsConfirm = shopContext.requireCustomerConfirm !== false;
    const tokenNumber = needsConfirm ? undefined : allocateDailyToken();
    const job: BridgePrintJob = {
      id: crypto.randomUUID(),
      status: needsConfirm ? 'awaiting_customer' : 'pending',
      customerConfirmed: !needsConfirm,
      tokenNumber,
      customerId: customer.id,
      customerPhone: customer.phone,
      customerName: customer.name,
      filePath: savedFilePath,
      fileName: savedFileName,
      mimeType,
      pageCount,
      order,
      createdAt: now,
      updatedAt: now,
    };
    persisted.printJobs.unshift(job);
    printJobId = job.id;

    if (needsConfirm && sock && connectionState === 'connected') {
      const est = order.estimatedCostBdt ? ` Est. cost: BDT ${order.estimatedCostBdt}.` : '';
      const confirmPrompt =
        `File received at ${shopContext.shopName}: ${order.summary}.${est}\n` +
        `Please reply "CONFIRM" (or "হ্যাঁ") to confirm your print order. Once confirmed, the shopkeeper will approve and print it.`;
      void sendWaNotificationToPhone(customer.phone, confirmPrompt);
    }

    pushEvent('new_print_job', {
      id: job.id,
      title: needsConfirm
        ? `Awaiting Customer Confirm — ${customer.name} (${customer.phone})`
        : `Print Order Ready (${tokenNumber}) — ${customer.name}`,
      body: order.summary,
      customerName: customer.name,
      customerPhone: customer.phone,
      fileName: savedFileName,
      status: job.status,
      tokenNumber,
    });
    void dispatchOutboundWebhook('new_print_job', {
      jobId: job.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      summary: order.summary,
      fileName: savedFileName,
      status: job.status,
      tokenNumber,
    });
  }

  return { savedFilePath, savedFileName, mimeType, sizeBytes, pageCount, printJobId };
}

async function handleIncomingMessage(msg: WAMessage): Promise<void> {
  if (!msg.message || msg.key.fromMe) return;
  const remoteJid = msg.key.remoteJid || '';
  if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') return;

  const rawPhone = remoteJid.split('@')[0];
  const customer = ensureCustomerForSender(rawPhone, msg.pushName || undefined);
  const text = extractMessageText(msg);
  const now = new Date().toISOString();

  let savedFilePath: string | undefined;
  let savedFileName: string | undefined;
  let mimeType: string | undefined;
  let pageCount: number | undefined;
  let printJobId: string | undefined;
  let heldForPermission = false;

  const docMsg = msg.message.documentMessage;
  const imgMsg = msg.message.imageMessage;

  if (docMsg || imgMsg) {
    const declaredSize = getDeclaredFileSize(msg);
    const shouldAsk =
      downloadPolicy === 'ask_always' ||
      (downloadPolicy === 'ask_above_mb' && declaredSize > maxAutoDownloadMb * 1024 * 1024);

    if (shouldAsk) {
      heldForPermission = true;
      const mime = docMsg?.mimetype || imgMsg?.mimetype || 'application/octet-stream';
      const origName = docMsg?.fileName || `whatsapp_image_${Date.now()}${mimeToExt(mime)}`;
      const pendingRec: PendingDownloadRecord = {
        id: crypto.randomUUID(),
        customerId: customer.id,
        customerPhone: customer.phone,
        customerName: customer.name,
        fileName: sanitizeFileName(origName),
        mimeType: mime,
        sizeBytes: declaredSize,
        caption: text || undefined,
        receivedAt: now,
        status: 'pending',
      };
      persisted.pendingDownloads.unshift(pendingRec);
      pendingMediaMap.set(pendingRec.id, { msg, customer, record: pendingRec, caption: text, remoteJid });
      pushEvent('pending_download', {
        id: pendingRec.id,
        customerName: customer.name,
        fileName: pendingRec.fileName,
        sizeBytes: declaredSize,
      });
    } else {
      try {
        const res = await materializeMediaDownload(msg, customer, text);
        savedFilePath = res.savedFilePath;
        savedFileName = res.savedFileName;
        mimeType = res.mimeType;
        pageCount = res.pageCount;
        printJobId = res.printJobId;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }
  }

  const shopContext = loadShopContext();
  let aiDraftReply: string | undefined;
  let aiReplied = false;
  let smartSuggestions: string[] = [];

  // Step 1 of 2-step Print Confirmation: check if customer confirmed an awaiting print order
  let confirmedJob: BridgePrintJob | undefined;
  if (!docMsg && !imgMsg && text && isCustomerConfirmationText(text)) {
    const awaiting = persisted.printJobs.find(
      (j) =>
        j.status === 'awaiting_customer' &&
        normalizeBdPhone(j.customerPhone) === customer.phone,
    );
    if (awaiting) {
      awaiting.customerConfirmed = true;
      awaiting.status = 'pending';
      awaiting.tokenNumber = awaiting.tokenNumber || allocateDailyToken();
      awaiting.updatedAt = new Date().toISOString();
      confirmedJob = awaiting;
      printJobId = awaiting.id;

      const replyMsg =
        `Confirmed! Your order (${awaiting.order.summary}) has been sent to the shopkeeper for final approval.\n` +
        `Pickup Reference Token: ${awaiting.tokenNumber} (kept separate from your document).`;
      aiDraftReply = replyMsg;
      if (await sendWaNotificationToPhone(customer.phone, replyMsg)) {
        aiReplied = true;
        persisted.messages.unshift({
          id: crypto.randomUUID(),
          customerPhone: customer.phone,
          customerName: customer.name,
          direction: 'out',
          text: replyMsg,
          timestamp: new Date().toISOString(),
          channel: 'baileys',
          aiReplied: true,
          printJobId: awaiting.id,
        });
      }
      pushEvent('new_print_job', {
        id: awaiting.id,
        title: `Customer Confirmed — Token ${awaiting.tokenNumber} (${customer.name})`,
        body: `Ready for shopkeeper approval: ${awaiting.order.summary}`,
        customerName: customer.name,
        customerPhone: customer.phone,
        fileName: awaiting.fileName,
        status: awaiting.status,
        tokenNumber: awaiting.tokenNumber,
      });
    }
  }

  if (!confirmedJob && text && shopContext.replyMode !== 'off') {
    const aiResult = await generateShopAiReply(text, shopContext, runtimeSecrets);
    aiDraftReply = aiResult.replyText;
    smartSuggestions = aiResult.smartSuggestions;

    if (shopContext.replyMode === 'auto' && !aiResult.needsOwner && sock) {
      try {
        await sock.sendMessage(remoteJid, { text: aiResult.replyText });
        aiReplied = true;
        persisted.messages.unshift({
          id: crypto.randomUUID(),
          customerPhone: customer.phone,
          customerName: customer.name,
          direction: 'out',
          text: aiResult.replyText,
          timestamp: new Date().toISOString(),
          channel: 'baileys',
          aiReplied: true,
        });
      } catch {
        aiReplied = false;
      }
    } else if (aiResult.needsOwner) {
      pushEvent('needs_owner', {
        customerName: customer.name,
        customerPhone: customer.phone,
        text,
      });
    } else {
      pushEvent('ai_draft', {
        customerName: customer.name,
        customerPhone: customer.phone,
        draft: aiDraftReply,
      });
    }
  } else {
    // Always generate 3 smart suggestions for every incoming message (even when auto-reply is off or file-only)
    const job = printJobId ? persisted.printJobs.find((j) => j.id === printJobId) : undefined;
    smartSuggestions = generateSmartSuggestions(text, shopContext, {
      hasFile: Boolean(savedFileName || heldForPermission),
      orderSummary: job?.order.summary,
      estimatedCostBdt: job?.order.estimatedCostBdt,
    });
  }

  const msgRecord: BridgeMessage = {
    id: msg.key.id || crypto.randomUUID(),
    customerPhone: customer.phone,
    customerName: customer.name,
    direction: 'in',
    text:
      text ||
      (savedFileName
        ? `[Sent file: ${savedFileName}]`
        : heldForPermission
          ? '[Sent file — waiting for download permission]'
          : ''),
    timestamp: now,
    channel: 'baileys',
    filePath: savedFilePath,
    fileName: savedFileName,
    mimeType,
    pageCount,
    aiDraftReply,
    aiReplied,
    smartSuggestions,
    printJobId,
  };
  persisted.messages.unshift(msgRecord);
  saveBridgeState();
  pushEvent('new_message', {
    id: msgRecord.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    text: msgRecord.text,
  });
  void dispatchOutboundWebhook('new_message', {
    id: msgRecord.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    text: msgRecord.text,
    channel: 'baileys',
  });
}

async function connectWhatsApp(): Promise<void> {
  if (sock && (connectionState === 'connected' || connectionState === 'connecting' || connectionState === 'qr')) {
    return;
  }

  userDisconnected = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  connectionState = 'connecting';
  qrDataUrl = null;
  lastError = null;
  pushEvent('connection', { state: connectionState });

  const authDir = path.join(config.shopRoot, 'whatsapp-auth');
  ensureDir(authDir);
  const { state, saveCreds } = await useMultiFileAuthState(authDir);

  let waVersion: [number, number, number] = [2, 3000, 1025190524];
  try {
    const latest = await fetchLatestBaileysVersion();
    if (latest?.version) {
      waVersion = latest.version;
    }
  } catch {
    // Use fallback recent WA Web version
  }

  try {
    sock = makeWASocket({
      version: waVersion,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger),
      },
      logger,
      browser: Browsers.windows('Desktop'),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      connectTimeoutMs: 60_000,
      defaultQueryTimeoutMs: 60_000,
      generateHighQualityLinkPreview: false,
    });
  } catch (err) {
    connectionState = 'disconnected';
    lastError = err instanceof Error ? err.message : String(err);
    pushEvent('connection', { state: 'disconnected', error: lastError });
    return;
  }

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        qrDataUrl = await QRCode.toDataURL(qr, {
          width: 320,
          margin: 2,
          color: { dark: '#000000', light: '#ffffff' },
        });
        connectionState = 'qr';
        lastError = null;
        reconnectAttempts = 0;
        pushEvent('qr', { hasQr: true });
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    if (connection === 'open') {
      connectionState = 'connected';
      qrDataUrl = null;
      lastError = null;
      reconnectAttempts = 0;
      const jid = sock?.user?.id || '';
      connectedPhone = normalizeBdPhone(jid.split(':')[0].split('@')[0]);
      connectedName = sock?.user?.name || 'WhatsApp Connected';
      pushEvent('connection', { state: 'connected', phone: connectedPhone, name: connectedName });
    }

    if (connection === 'close') {
      const boomErr = lastDisconnect?.error as Boom | undefined;
      const statusCode = boomErr?.output?.statusCode;
      const errMsg =
        boomErr?.message ||
        (lastDisconnect?.error ? String(lastDisconnect.error) : 'Connection closed');
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      const restartRequired = statusCode === DisconnectReason.restartRequired;

      qrDataUrl = null;
      sock = null;
      connectionState = 'disconnected';

      if (loggedOut) {
        connectedPhone = null;
        connectedName = null;
        lastError = 'Logged out from WhatsApp. Please scan the QR code again.';
        try {
          fs.rmSync(authDir, { recursive: true, force: true });
        } catch {
          // ignore
        }
        pushEvent('connection', { state: 'disconnected', loggedOut: true });
        return;
      }

      if (userDisconnected) {
        lastError = null;
        pushEvent('connection', { state: 'disconnected' });
        return;
      }

      if (restartRequired) {
        lastError = null;
        reconnectAttempts = 0;
        reconnectTimer = setTimeout(() => void connectWhatsApp(), 800);
        return;
      }

      lastError = `WhatsApp connection interrupted (code ${statusCode ?? 'unknown'}). Reconnecting... (${errMsg})`;
      pushEvent('connection', { state: 'disconnected', error: lastError });

      if (reconnectAttempts < 5) {
        reconnectAttempts += 1;
        const delayMs = Math.min(15_000, 1500 * reconnectAttempts);
        reconnectTimer = setTimeout(() => void connectWhatsApp(), delayMs);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      await handleIncomingMessage(msg);
    }
  });
}

async function disconnectWhatsApp(logout: boolean): Promise<void> {
  userDisconnected = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (sock) {
    try {
      if (logout) {
        await sock.logout();
      } else {
        sock.end(undefined);
      }
    } catch {
      // ignore
    }
    sock = null;
  }
  connectionState = 'disconnected';
  qrDataUrl = null;
  lastError = null;
  reconnectAttempts = 0;
  if (logout) {
    connectedPhone = null;
    connectedName = null;
    const authDir = path.join(config.shopRoot, 'whatsapp-auth');
    try {
      fs.rmSync(authDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
  pushEvent('connection', { state: 'disconnected', logout });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
  });
  res.end(payload);
}

async function readRawBody(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Request payload exceeds 2 MB limit'), { statusCode: 413 });
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}

async function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const raw = await readRawBody(req);
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

const server = http.createServer(async (req, res) => {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const host = typeof req.headers.host === 'string' ? req.headers.host : undefined;

  if (!isAllowedHost(host) || !isAllowedOrigin(origin)) {
    sendJson(res, 403, { error: 'Forbidden origin or host header' });
    return;
  }

  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const remoteIp = req.socket.remoteAddress || 'local';
  const isSensitiveRoute = url.pathname === '/send' || url.pathname === '/pair-code';
  if (isRateLimited(`${remoteIp}:${isSensitiveRoute ? 'send' : 'gen'}`, isSensitiveRoute ? 25 : 240)) {
    sendJson(res, 429, { error: 'Rate limit exceeded. Please wait a moment.' });
    return;
  }

  // Meta Webhook verification/events bypass X-Bridge-Token (validated via verify_token / HMAC instead)
  if (url.pathname === '/webhooks/meta') {
    if (req.method === 'GET') {
      const mode = url.searchParams.get('hub.mode');
      const verifyToken = url.searchParams.get('hub.verify_token') || '';
      const challenge = url.searchParams.get('hub.challenge') || '';
      const expected = runtimeSecrets.metaWebhookVerifyToken || '';
      if (mode === 'subscribe' && expected && timingSafeEqualStr(verifyToken, expected)) {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(challenge);
        return;
      }
      sendJson(res, 403, { error: 'Webhook verification failed' });
      return;
    }
    if (req.method === 'POST') {
      try {
        const raw = await readRawBody(req);
        const secret = runtimeSecrets.webhookSecret?.trim() || '';
        if (secret) {
          const sigHeader = String(req.headers['x-hub-signature-256'] || '');
          const expectedSig = `sha256=${crypto.createHmac('sha256', secret).update(raw).digest('hex')}`;
          if (!sigHeader || !timingSafeEqualStr(sigHeader, expectedSig)) {
            sendJson(res, 403, { error: 'Invalid webhook HMAC signature' });
            return;
          }
        }
        const payload = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        const entries = Array.isArray(payload.entry) ? payload.entry : [];
        const ctx = loadShopContext();
        for (const entry of entries) {
          const changes = Array.isArray((entry as { changes?: unknown[] }).changes)
            ? (entry as { changes: Array<{ value?: { messages?: unknown[]; contacts?: Array<{ profile?: { name?: string }; wa_id?: string }> } }> }).changes
            : [];
          for (const ch of changes) {
            const messages = ch.value?.messages || [];
            const contacts = ch.value?.contacts || [];
            for (const m of messages as Array<{ id?: string; from?: string; text?: { body?: string } }>) {
              const from = m.from || '';
              const bodyText = m.text?.body || '';
              if (!from || !bodyText) continue;
              const contactName = contacts.find((c) => c.wa_id === from)?.profile?.name;
              const customer = ensureCustomerForSender(from, contactName);
              const aiResult = await generateShopAiReply(bodyText, ctx, runtimeSecrets);
              const rec: BridgeMessage = {
                id: m.id || crypto.randomUUID(),
                customerPhone: customer.phone,
                customerName: customer.name,
                direction: 'in',
                text: bodyText,
                timestamp: new Date().toISOString(),
                channel: 'meta_cloud',
                aiDraftReply: aiResult.replyText,
                smartSuggestions: aiResult.smartSuggestions,
              };
              persisted.messages.unshift(rec);
              pushEvent('cloud_api_message', { id: rec.id, customerPhone: customer.phone, text: bodyText });

              // Automatically send AI reply back through Meta Cloud API when Auto-Reply mode is enabled
              if (
                ctx.replyMode === 'auto' &&
                !aiResult.needsOwner &&
                runtimeSecrets.metaPhoneNumberId?.trim() &&
                runtimeSecrets.metaAccessToken?.trim()
              ) {
                const ver = runtimeSecrets.metaApiVersion?.trim() || 'v21.0';
                const digits = from.replace(/\D/g, '');
                try {
                  const metaRes = await fetch(
                    `https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(runtimeSecrets.metaPhoneNumberId.trim())}/messages`,
                    {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${runtimeSecrets.metaAccessToken.trim()}`,
                      },
                      body: JSON.stringify({
                        messaging_product: 'whatsapp',
                        to: digits,
                        type: 'text',
                        text: { body: aiResult.replyText },
                      }),
                      signal: AbortSignal.timeout(12_000),
                    },
                  );
                  if (metaRes.ok) {
                    rec.aiReplied = true;
                    persisted.messages.unshift({
                      id: crypto.randomUUID(),
                      customerPhone: customer.phone,
                      customerName: customer.name,
                      direction: 'out',
                      text: aiResult.replyText,
                      timestamp: new Date().toISOString(),
                      channel: 'meta_cloud',
                      aiReplied: true,
                    });
                  }
                } catch {
                  // Ignore auto-reply delivery errors; draft remains visible in inbox
                }
              }
            }
          }
        }
        saveBridgeState();
        sendJson(res, 200, { ok: true });
        return;
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
        return;
      }
    }
  }

  const reqToken = typeof req.headers['x-bridge-token'] === 'string' ? req.headers['x-bridge-token'] : '';
  if (url.pathname !== '/health' && (!reqToken || !timingSafeEqualStr(reqToken, config.token))) {
    sendJson(res, 401, { error: 'Unauthorized bridge request' });
    return;
  }

  try {
    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { ok: true, service: 'twi-whatsapp-bridge', connectionState });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/vault-config') {
      const body = await readBody(req);
      runtimeSecrets = { ...runtimeSecrets, ...(body as VaultBridgeConfig) };
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/status') {
      sendJson(res, 200, {
        connectionState,
        qrDataUrl,
        connectedPhone,
        connectedName,
        lastError,
        pendingPrintJobs: persisted.printJobs.filter(
          (j) => j.status === 'pending' || j.status === 'awaiting_customer',
        ).length,
        awaitingCustomerJobs: persisted.printJobs.filter((j) => j.status === 'awaiting_customer').length,
        pendingDownloadsCount: persisted.pendingDownloads.filter((d) => d.status === 'pending').length,
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/state') {
      sendJson(res, 200, {
        status: {
          connectionState,
          qrDataUrl,
          connectedPhone,
          connectedName,
          lastError,
        },
        messages: persisted.messages,
        files: persisted.files,
        printJobs: persisted.printJobs,
        pendingDownloads: persisted.pendingDownloads,
        downloadPolicy,
        maxAutoDownloadMb,
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/download-policy') {
      const body = await readBody(req);
      const pol = String(body.policy || '');
      if (pol === 'auto' || pol === 'ask_always' || pol === 'ask_above_mb') {
        downloadPolicy = pol;
      }
      if (body.maxAutoMb !== undefined) {
        maxAutoDownloadMb = Math.max(1, Math.min(200, Number(body.maxAutoMb) || 10));
      }
      sendJson(res, 200, { ok: true, downloadPolicy, maxAutoDownloadMb });
      return;
    }

    const acceptDlMatch = /^\/pending-downloads\/([^/]+)\/accept$/.exec(url.pathname);
    if (req.method === 'POST' && acceptDlMatch) {
      const id = acceptDlMatch[1];
      const pending = pendingMediaMap.get(id);
      const rec = persisted.pendingDownloads.find((d) => d.id === id);
      if (!pending || !rec) {
        sendJson(res, 404, { error: 'Pending download not found or expired' });
        return;
      }
      const downloaded = await materializeMediaDownload(pending.msg, pending.customer, pending.caption);
      rec.status = 'downloaded';
      pendingMediaMap.delete(id);
      saveBridgeState();
      sendJson(res, 200, { ok: true, file: downloaded });
      return;
    }

    const rejectDlMatch = /^\/pending-downloads\/([^/]+)\/reject$/.exec(url.pathname);
    if (req.method === 'POST' && rejectDlMatch) {
      const id = rejectDlMatch[1];
      const rec = persisted.pendingDownloads.find((d) => d.id === id);
      if (rec) {
        rec.status = 'rejected';
      }
      pendingMediaMap.delete(id);
      saveBridgeState();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/events') {
      const since = Number(url.searchParams.get('since') || '0');
      const filtered = events.filter((e) => e.seq > since);
      sendJson(res, 200, { latestSeq: eventSeq, events: filtered });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/connect') {
      void connectWhatsApp();
      sendJson(res, 200, { ok: true, connectionState });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/disconnect') {
      await disconnectWhatsApp(false);
      sendJson(res, 200, { ok: true, connectionState });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/logout') {
      await disconnectWhatsApp(true);
      sendJson(res, 200, { ok: true, connectionState });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/pair-code') {
      const body = await readBody(req);
      const rawPhone = String(body.phone || '');
      let digits = rawPhone.replace(/\D/g, '');
      if (digits.startsWith('0') && digits.length === 11) {
        digits = `88${digits}`;
      }
      if (digits.length < 10) {
        sendJson(res, 400, { error: 'Enter a valid WhatsApp phone number (e.g. 01712345678 or 8801712345678).' });
        return;
      }
      if (!sock) {
        await connectWhatsApp();
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      if (!sock) {
        sendJson(res, 503, { error: lastError || 'Could not initialize WhatsApp socket.' });
        return;
      }
      const code = await sock.requestPairingCode(digits);
      sendJson(res, 200, { ok: true, code });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/send') {
      const body = await readBody(req);
      const rawPhone = String(body.phone || '');
      const text = String(body.text || '').trim();
      if (!rawPhone || !text) {
        sendJson(res, 400, { error: 'Phone and text are required' });
        return;
      }
      if (!sock || connectionState !== 'connected') {
        sendJson(res, 503, { error: 'WhatsApp is not connected' });
        return;
      }
      const digits = rawPhone.replace(/\D/g, '');
      const waJid = `${digits.startsWith('0') && digits.length === 11 ? '88' + digits : digits}@s.whatsapp.net`;
      await sock.sendMessage(waJid, { text });

      const outMsg: BridgeMessage = {
        id: crypto.randomUUID(),
        customerPhone: normalizeBdPhone(rawPhone),
        customerName: String(body.customerName || normalizeBdPhone(rawPhone)),
        direction: 'out',
        text,
        timestamp: new Date().toISOString(),
        channel: 'baileys',
      };
      persisted.messages.unshift(outMsg);
      saveBridgeState();
      sendJson(res, 200, { ok: true, message: outMsg });
      return;
    }

    // Official Meta WhatsApp Business Cloud API v21.0
    if (req.method === 'POST' && url.pathname === '/cloud-api/test') {
      const phoneId = runtimeSecrets.metaPhoneNumberId?.trim() || '';
      const token = runtimeSecrets.metaAccessToken?.trim() || '';
      const ver = runtimeSecrets.metaApiVersion?.trim() || 'v21.0';
      if (!phoneId || !token) {
        sendJson(res, 400, { error: 'Configure Meta Phone Number ID & Access Token in Security Vault first.' });
        return;
      }
      const apiRes = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(phoneId)}?fields=display_phone_number,verified_name`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(12_000),
        },
      );
      const data = (await apiRes.json()) as Record<string, unknown>;
      if (!apiRes.ok) {
        sendJson(res, apiRes.status, { ok: false, error: JSON.stringify(data) });
        return;
      }
      sendJson(res, 200, { ok: true, data });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/cloud-api/send') {
      const body = await readBody(req);
      const rawPhone = String(body.phone || '');
      const text = String(body.text || '').trim();
      const templateName = body.templateName ? String(body.templateName).trim() : '';
      const phoneId = runtimeSecrets.metaPhoneNumberId?.trim() || '';
      const token = runtimeSecrets.metaAccessToken?.trim() || '';
      const ver = runtimeSecrets.metaApiVersion?.trim() || 'v21.0';
      if (!phoneId || !token) {
        sendJson(res, 400, { error: 'Configure Meta Cloud API credentials in Security Vault first.' });
        return;
      }
      let digits = rawPhone.replace(/\D/g, '');
      if (digits.startsWith('0') && digits.length === 11) {
        digits = `88${digits}`;
      }
      if (!digits || (!text && !templateName)) {
        sendJson(res, 400, { error: 'Recipient phone and message text (or template) required.' });
        return;
      }
      const graphBody = templateName
        ? {
            messaging_product: 'whatsapp',
            to: digits,
            type: 'template',
            template: { name: templateName, language: { code: 'en_US' } },
          }
        : {
            messaging_product: 'whatsapp',
            to: digits,
            type: 'text',
            text: { body: text },
          };
      const apiRes = await fetch(
        `https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(phoneId)}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(graphBody),
          signal: AbortSignal.timeout(15_000),
        },
      );
      const data = (await apiRes.json()) as Record<string, unknown>;
      if (!apiRes.ok) {
        sendJson(res, apiRes.status, { ok: false, error: JSON.stringify(data) });
        return;
      }
      const outMsg: BridgeMessage = {
        id: crypto.randomUUID(),
        customerPhone: normalizeBdPhone(rawPhone),
        customerName: normalizeBdPhone(rawPhone),
        direction: 'out',
        text: templateName ? `[Template: ${templateName}]` : text,
        timestamp: new Date().toISOString(),
        channel: 'meta_cloud',
      };
      persisted.messages.unshift(outMsg);
      saveBridgeState();
      sendJson(res, 200, { ok: true, message: outMsg, metaResponse: data });
      return;
    }

    // Custom REST Gateway send
    if (req.method === 'POST' && url.pathname === '/gateway-api/send') {
      const body = await readBody(req);
      const phone = String(body.phone || '').trim();
      const text = String(body.text || '').trim();
      const gwUrl = runtimeSecrets.customGatewayUrl?.trim() || '';
      if (!gwUrl) {
        sendJson(res, 400, { error: 'Configure Custom Gateway URL in Security Vault first.' });
        return;
      }
      if (!phone || !text) {
        sendJson(res, 400, { error: 'Phone and message text are required.' });
        return;
      }
      const ctx = loadShopContext();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const authHeader = runtimeSecrets.customGatewayAuthHeader?.trim() || 'Authorization';
      const authToken = runtimeSecrets.customGatewayToken?.trim() || '';
      if (authToken) {
        headers[authHeader] = authHeader.toLowerCase() === 'authorization' && !authToken.startsWith('Bearer ')
          ? `Bearer ${authToken}`
          : authToken;
      }
      const gwRes = await fetch(gwUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone, text, shopName: ctx.shopName }),
        signal: AbortSignal.timeout(15_000),
      });
      const outMsg: BridgeMessage = {
        id: crypto.randomUUID(),
        customerPhone: normalizeBdPhone(phone),
        customerName: normalizeBdPhone(phone),
        direction: 'out',
        text,
        timestamp: new Date().toISOString(),
        channel: 'custom_gateway',
      };
      persisted.messages.unshift(outMsg);
      saveBridgeState();
      sendJson(res, gwRes.ok ? 200 : gwRes.status, {
        ok: gwRes.ok,
        status: gwRes.status,
        message: outMsg,
      });
      return;
    }

    // Signed Webhook Test
    if (req.method === 'POST' && url.pathname === '/webhooks/test') {
      const ctx = loadShopContext();
      const result = await dispatchOutboundWebhook('ping', {
        shopName: ctx.shopName,
        connectionState,
        note: 'Signed HMAC-SHA256 webhook verification test',
      });
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }

    // Always-on smart suggestions endpoint
    if (req.method === 'POST' && url.pathname === '/ai/suggestions') {
      const body = await readBody(req);
      const message = String(body.message || '');
      const hasFile = Boolean(body.hasFile);
      const ctx = loadShopContext();
      const aiReply = await generateShopAiReply(message, ctx, runtimeSecrets);
      const suggestions = generateSmartSuggestions(message, ctx, {
        matchedIntent: aiReply.matchedIntent,
        hasFile,
      });
      sendJson(res, 200, { ok: true, suggestions });
      return;
    }

    const customerConfirmMatch = /^\/print-jobs\/([^/]+)\/customer-confirm$/.exec(url.pathname);
    if (req.method === 'POST' && customerConfirmMatch) {
      const job = persisted.printJobs.find((j) => j.id === customerConfirmMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Print job not found' });
        return;
      }
      job.customerConfirmed = true;
      if (job.status === 'awaiting_customer') {
        job.status = 'pending';
      }
      job.tokenNumber = job.tokenNumber || allocateDailyToken();
      job.updatedAt = new Date().toISOString();
      saveBridgeState();
      pushEvent('new_print_job', {
        id: job.id,
        title: `Ready for Shopkeeper — Token ${job.tokenNumber} (${job.customerName})`,
        body: job.order.summary,
        tokenNumber: job.tokenNumber,
        status: job.status,
      });
      sendJson(res, 200, { ok: true, job });
      return;
    }

    const approveMatch = /^\/print-jobs\/([^/]+)\/approve$/.exec(url.pathname);
    if (req.method === 'POST' && approveMatch) {
      const job = persisted.printJobs.find((j) => j.id === approveMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Print job not found' });
        return;
      }
      job.customerConfirmed = true;
      job.status = 'approved';
      job.tokenNumber = job.tokenNumber || allocateDailyToken();
      job.updatedAt = new Date().toISOString();
      saveBridgeState();

      const ctx = loadShopContext();
      if (ctx.autoReplyOnAccept && sock && connectionState === 'connected') {
        const confirmText = `Your print order at ${ctx.shopName} has been approved and sent to print: ${job.order.summary}. Reference Token: ${job.tokenNumber} (not printed on document).`;
        void sendWaNotificationToPhone(job.customerPhone, confirmText);
      }

      sendJson(res, 200, { ok: true, job });
      return;
    }

    const printedMatch = /^\/print-jobs\/([^/]+)\/mark-printed$/.exec(url.pathname);
    if (req.method === 'POST' && printedMatch) {
      const body = await readBody(req);
      const job = persisted.printJobs.find((j) => j.id === printedMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Print job not found' });
        return;
      }
      job.customerConfirmed = true;
      job.status = 'printed';
      job.tokenNumber = job.tokenNumber || allocateDailyToken();
      if (body.printerName) {
        job.printerName = String(body.printerName);
      }
      const nowIso = new Date().toISOString();
      job.printedAt = nowIso;
      job.updatedAt = nowIso;
      saveBridgeState();

      const ctx = loadShopContext();
      if (ctx.autoReplyOnAccept && sock && connectionState === 'connected') {
        const readyText =
          `Your print is READY for pickup at ${ctx.shopName}!\n` +
          `Token Number: ${job.tokenNumber} (please tell this token number at the counter).\n` +
          `File: ${job.fileName}`;
        void sendWaNotificationToPhone(job.customerPhone, readyText);
      }

      sendJson(res, 200, { ok: true, job });
      return;
    }

    const handoverMatch = /^\/print-jobs\/([^/]+)\/handover$/.exec(url.pathname);
    if (req.method === 'POST' && handoverMatch) {
      const job = persisted.printJobs.find((j) => j.id === handoverMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Print job not found' });
        return;
      }
      const nowIso = new Date().toISOString();
      job.status = 'handed_over';
      job.handedOverAt = nowIso;
      job.updatedAt = nowIso;
      saveBridgeState();
      sendJson(res, 200, { ok: true, job });
      return;
    }

    const dismissMatch = /^\/print-jobs\/([^/]+)\/dismiss$/.exec(url.pathname);
    if (req.method === 'POST' && dismissMatch) {
      const job = persisted.printJobs.find((j) => j.id === dismissMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Print job not found' });
        return;
      }
      job.status = 'dismissed';
      job.updatedAt = new Date().toISOString();
      saveBridgeState();
      sendJson(res, 200, { ok: true, job });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/ai/test') {
      const body = await readBody(req);
      const message = String(body.message || '');
      const fileName = body.fileName ? String(body.fileName) : undefined;
      const mimeType = body.mimeType
        ? String(body.mimeType)
        : fileName?.endsWith('.pdf')
          ? 'application/pdf'
          : 'image/jpeg';
      const pageCount = body.pageCount ? Number(body.pageCount) : undefined;
      const ctx = (body.shopContext as ShopContext | undefined) || loadShopContext();

      const parsedOrder = parsePrintOrder(
        message,
        fileName ? { fileName, mimeType, pageCount } : undefined,
        ctx,
      );
      const aiReply = await generateShopAiReply(message, ctx, runtimeSecrets);
      sendJson(res, 200, { parsedOrder, aiReply });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode || 500;
    sendJson(res, status, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(config.port, '127.0.0.1', () => {
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : config.port;
  process.stdout.write(JSON.stringify({ ready: true, port: actualPort, shopRoot: config.shopRoot }) + '\n');
});

const shutdown = async () => {
  await disconnectWhatsApp(false);
  server.close(() => process.exit(0));
};
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
