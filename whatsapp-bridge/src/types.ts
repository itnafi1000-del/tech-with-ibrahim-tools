export type ReplyMode = 'off' | 'draft' | 'auto';
export type AiProvider = 'local' | 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama';
export type DownloadPolicy = 'auto' | 'ask_always' | 'ask_above_mb';
export type MessageChannel = 'baileys' | 'meta_cloud' | 'custom_gateway';

export interface ShopServiceItem {
  id: string;
  name: string;
  price: string;
  enabled: boolean;
  keywords: string[];
  notes?: string;
}

export interface ShopContext {
  shopName: string;
  ownerName: string;
  address: string;
  phone: string;
  paymentNumbers: {
    bkash?: string;
    nagad?: string;
    rocket?: string;
  };
  openingHours: string;
  weeklyOffDay: string;
  services: ShopServiceItem[];
  customRules: string;
  replyMode: ReplyMode;
  aiProvider: AiProvider;
  apiKey?: string;
  model?: string;
  ollamaUrl?: string;
  autoReplyOnAccept?: boolean;
  requireCustomerConfirm?: boolean;
}

export interface VaultBridgeConfig {
  geminiApiKey?: string;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  openrouterApiKey?: string;
  ollamaUrl?: string;
  metaPhoneNumberId?: string;
  metaWabaId?: string;
  metaAccessToken?: string;
  metaWebhookVerifyToken?: string;
  metaApiVersion?: string;
  webhookUrl?: string;
  webhookSecret?: string;
  customGatewayUrl?: string;
  customGatewayAuthHeader?: string;
  customGatewayToken?: string;
}

export type PrintJobKind =
  | 'document_print'
  | 'passport_photo'
  | 'nid_photocopy'
  | 'cv_compose'
  | 'photo_print';

export interface ParsedPrintOrder {
  jobKind: PrintJobKind;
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

export interface BridgeMessage {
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

export interface BridgeFileRecord {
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

export type PrintJobStatus =
  | 'awaiting_customer'
  | 'pending'
  | 'approved'
  | 'printed'
  | 'handed_over'
  | 'dismissed';

export interface BridgePrintJob {
  id: string;
  status: PrintJobStatus;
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

export interface BridgeEvent {
  seq: number;
  type:
    | 'qr'
    | 'connection'
    | 'new_message'
    | 'new_file'
    | 'new_print_job'
    | 'ai_draft'
    | 'needs_owner'
    | 'pending_download'
    | 'webhook_sent'
    | 'cloud_api_message';
  payload: Record<string, unknown>;
  timestamp: string;
}
