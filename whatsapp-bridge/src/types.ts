export type ReplyMode = 'off' | 'draft' | 'auto';
export type AiProvider = 'local' | 'gemini' | 'openai' | 'ollama';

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
}

export type PrintJobKind =
  | 'document_print'
  | 'passport_photo'
  | 'nid_photocopy'
  | 'cv_compose'
  | 'photo_print';

export interface ParsedPrintOrder {
  jobKind: PrintJobKind;
  pageRange: string; // e.g. "2-5", "1,3,5", "all"
  pages: number[]; // resolved 1-based page list when pageCount is known
  copies: number;
  colorMode: 'bw' | 'color';
  paperSize: 'A4' | '4R' | '5R';
  confidence: number; // 0..1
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
  filePath?: string;
  fileName?: string;
  mimeType?: string;
  pageCount?: number;
  aiDraftReply?: string;
  aiReplied?: boolean;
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

export interface BridgePrintJob {
  id: string;
  status: 'pending' | 'approved' | 'dismissed';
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
    | 'needs_owner';
  payload: Record<string, unknown>;
  timestamp: string;
}
