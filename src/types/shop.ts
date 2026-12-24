export interface ShopBrandingProfile {
  shopName: string;
  ownerName: string;
  address: string;
  phone: string;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber?: string;
  email?: string;
  logoDataUrl?: string;
  footerNote?: string;
}

export interface CourierMerchantTokens {
  pathaoToken?: string;
  steadfastApiKey?: string;
  steadfastSecretKey?: string;
  redxToken?: string;
}

export interface CashMemoEntry {
  id: string;
  memoNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone?: string;
  items: Array<{ label: string; qty: number; unitPrice: number }>;
  discount: number;
  paidAmount: number;
  totalAmount: number;
  dueAmount: number;
  paymentMethod: 'cash' | 'bkash' | 'nagad' | 'card' | 'due';
  notes?: string;
}

export interface OfflinePackStatus {
  tesseractCoreReady: boolean;
  tesseractEngReady: boolean;
  tesseractBenReady: boolean;
  bgRemovalReady: boolean;
  lastUpdatedAt?: string;
  totalBytesCached: number;
}

export interface ShopState {
  shopModeEnabled: boolean;
  pinnedToolIds: string[]; // ordered up to 8 (F1..F8)
  branding: ShopBrandingProfile;
  courierTokens: CourierMerchantTokens;
}
