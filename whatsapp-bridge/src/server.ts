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
import { generateShopAiReply } from './shopAiEngine';
import type {
  BridgeEvent,
  BridgeFileRecord,
  BridgeMessage,
  BridgePrintJob,
  ShopContext,
} from './types';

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

  if (!shopRoot) {
    shopRoot = path.join(process.cwd(), 'twi-shop-data');
  }
  if (!token) {
    token = crypto.randomBytes(24).toString('hex');
  }
  return { port, token, shopRoot };
}

const config = parseArgs();
const logger = pino({ level: 'silent' });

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
      { id: 'bw-print', name: 'B&W Print / Photocopy', price: '৳3 per page', enabled: true, keywords: ['print', 'bw', 'photocopy', 'xerox', 'প্রিন্ট', 'ফটোকপি', 'সাদাকালো'] },
      { id: 'color-print', name: 'Color Print', price: '৳10 per page', enabled: true, keywords: ['color', 'colour', 'রঙিন', 'কালার'] },
      { id: 'passport-photo', name: 'Passport Photo (4 pcs)', price: '৳50', enabled: true, keywords: ['passport', 'photo', 'পাসপোর্ট', 'ছবি', 'stamp'] },
      { id: 'cv-compose', name: 'CV Compose & Print', price: '৳80', enabled: true, keywords: ['cv', 'resume', 'সিভি', 'biodata'] },
      { id: 'govt-job-apply', name: 'Online Govt Job Apply', price: '৳50 service charge', enabled: true, keywords: ['job', 'apply', 'teletalk', 'চাকরি', 'আবেদন'] },
      { id: 'passport-apply', name: 'Passport Online Application', price: 'Not available', enabled: false, keywords: ['e-passport', 'passport apply', 'পাসপোর্ট আবেদন'] },
    ],
    customRules: 'Passport photos are ready in 5 minutes. We do not offer home delivery.',
    replyMode: 'draft',
    aiProvider: 'local',
    autoReplyOnAccept: true,
  };
  return readJson<ShopContext>(path.join(config.shopRoot, 'shop-context.json'), fallback);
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
}

const persisted = readJson<PersistedBridgeState>(statePath, {
  messages: [],
  files: [],
  printJobs: [],
});

function saveBridgeState(): void {
  persisted.messages = persisted.messages.slice(0, 300);
  persisted.files = persisted.files.slice(0, 300);
  persisted.printJobs = persisted.printJobs.slice(0, 200);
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
  let sizeBytes = 0;
  let pageCount: number | undefined;

  const docMsg = msg.message.documentMessage;
  const imgMsg = msg.message.imageMessage;

  if (docMsg || imgMsg) {
    try {
      const buffer = (await downloadMediaMessage(
        msg,
        'buffer',
        {},
        { logger, reuploadRequest: sock!.updateMediaMessage },
      )) as Buffer;

      mimeType = docMsg?.mimetype || imgMsg?.mimetype || 'application/octet-stream';
      const origName = docMsg?.fileName || `whatsapp_image_${Date.now()}${mimeToExt(mimeType)}`;
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      savedFileName = sanitizeFileName(`${stamp}_${origName}`);
      savedFilePath = path.join(customer.whatsappDir, savedFileName);
      fs.writeFileSync(savedFilePath, buffer);
      sizeBytes = buffer.byteLength;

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
        caption: text || undefined,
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
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  const shopContext = loadShopContext();
  let printJobId: string | undefined;

  // Check if message or file represents a print job
  const order = parsePrintOrder(
    text,
    savedFileName && mimeType
      ? { fileName: savedFileName, mimeType, pageCount }
      : undefined,
    shopContext,
  );

  if (order && savedFilePath && savedFileName && mimeType) {
    const job: BridgePrintJob = {
      id: crypto.randomUUID(),
      status: 'pending',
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
    pushEvent('new_print_job', {
      id: job.id,
      title: `New Print Order — ${customer.name} (${customer.phone})`,
      body: order.summary,
      customerName: customer.name,
      customerPhone: customer.phone,
      fileName: savedFileName,
    });
  }

  let aiDraftReply: string | undefined;
  let aiReplied = false;

  if (text && shopContext.replyMode !== 'off') {
    const aiResult = await generateShopAiReply(text, shopContext);
    aiDraftReply = aiResult.replyText;

    if (shopContext.replyMode === 'auto' && !aiResult.needsOwner && sock) {
      try {
        await sock.sendMessage(remoteJid, { text: aiResult.replyText });
        aiReplied = true;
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
  }

  const msgRecord: BridgeMessage = {
    id: msg.key.id || crypto.randomUUID(),
    customerPhone: customer.phone,
    customerName: customer.name,
    direction: 'in',
    text: text || (savedFileName ? `[Sent file: ${savedFileName}]` : ''),
    timestamp: now,
    filePath: savedFilePath,
    fileName: savedFileName,
    mimeType,
    pageCount,
    aiDraftReply,
    aiReplied,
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
        qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2, color: { dark: '#000000', light: '#ffffff' } });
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
      const errMsg = boomErr?.message || (lastDisconnect?.error ? String(lastDisconnect.error) : 'Connection closed');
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

      lastError = `WhatsApp closed (code ${statusCode ?? 'unknown'}): ${errMsg}`;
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
  });
  res.end(payload);
}

async function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const reqToken = req.headers['x-bridge-token'];
  if (url.pathname !== '/health' && reqToken !== config.token) {
    sendJson(res, 401, { error: 'Unauthorized bridge request' });
    return;
  }

  try {
    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { ok: true, service: 'twi-whatsapp-bridge', connectionState });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/status') {
      sendJson(res, 200, {
        connectionState,
        qrDataUrl,
        connectedPhone,
        connectedName,
        lastError,
        pendingPrintJobs: persisted.printJobs.filter((j) => j.status === 'pending').length,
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
      });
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
      };
      persisted.messages.unshift(outMsg);
      saveBridgeState();
      sendJson(res, 200, { ok: true, message: outMsg });
      return;
    }

    const approveMatch = /^\/print-jobs\/([^/]+)\/approve$/.exec(url.pathname);
    if (req.method === 'POST' && approveMatch) {
      const job = persisted.printJobs.find((j) => j.id === approveMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Print job not found' });
        return;
      }
      job.status = 'approved';
      job.updatedAt = new Date().toISOString();
      saveBridgeState();

      const ctx = loadShopContext();
      if (ctx.autoReplyOnAccept && sock && connectionState === 'connected') {
        const digits = job.customerPhone.replace(/\D/g, '');
        const waJid = `${digits.startsWith('0') && digits.length === 11 ? '88' + digits : digits}@s.whatsapp.net`;
        const confirmText = `Your print order at ${ctx.shopName} has been accepted: ${job.order.summary}.`;
        try {
          await sock.sendMessage(waJid, { text: confirmText });
        } catch {
          // ignore send error on confirmation
        }
      }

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
      const mimeType = body.mimeType ? String(body.mimeType) : fileName?.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg';
      const pageCount = body.pageCount ? Number(body.pageCount) : undefined;
      const ctx = (body.shopContext as ShopContext | undefined) || loadShopContext();

      const parsedOrder = parsePrintOrder(
        message,
        fileName ? { fileName, mimeType, pageCount } : undefined,
        ctx,
      );
      const aiReply = await generateShopAiReply(message, ctx);
      sendJson(res, 200, { parsedOrder, aiReply });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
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
