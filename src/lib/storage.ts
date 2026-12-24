import { useEffect, useRef } from 'react';
import { del, get, keys, set } from 'idb-keyval';
import type { CashMemoEntry, CourierMerchantTokens, OfflinePackStatus, ShopBrandingProfile } from '../types/shop';

export const SHOP_STORAGE_KEYS = {
  profile: 'twi:shop:profile',
  pins: 'twi:shop:pins',
  mode: 'twi:shop:mode',
  courierTokens: 'twi:shop:courier-tokens',
  cashLedger: 'twi:shop:cash-ledger',
  customTemplates: 'twi:shop:custom-templates',
  offlinePackMeta: 'twi:offline-pack:meta',
} as const;

export const THEME_LOCAL_STORAGE_KEY = 'twi:theme';
export const CUSTOMER_IDB_PREFIX = 'twi:customer:';
export const CUSTOMER_LOCAL_PREFIX = 'twi:customer:';
export const SESSION_LOCAL_PREFIX = 'twi:session:';
export const PRIVACY_WIPE_EVENT = 'twi:privacy-wipe';

export const DEFAULT_SHOP_BRANDING: ShopBrandingProfile = {
  shopName: 'Tech With Ibrahim Studio',
  ownerName: 'Ibrahim',
  address: 'Dhaka, Bangladesh',
  phone: '01700000000',
  bkashNumber: '',
  nagadNumber: '',
  rocketNumber: '',
  email: '',
  logoDataUrl: '',
  footerNote: 'Thank you for visiting. Powered by Tech With Ibrahim Tools.',
};

export async function getShopValue<T>(key: string, fallback: T): Promise<T> {
  try {
    const val = await get<T>(key);
    return val === undefined ? fallback : val;
  } catch {
    return fallback;
  }
}

export async function setShopValue<T>(key: string, value: T): Promise<void> {
  await set(key, value);
}

export async function deleteShopValue(key: string): Promise<void> {
  await del(key);
}

export async function getCustomerValue<T>(subKey: string, fallback: T): Promise<T> {
  const fullKey = subKey.startsWith(CUSTOMER_IDB_PREFIX)
    ? subKey
    : `${CUSTOMER_IDB_PREFIX}${subKey}`;
  try {
    const val = await get<T>(fullKey);
    return val === undefined ? fallback : val;
  } catch {
    return fallback;
  }
}

export async function setCustomerValue<T>(subKey: string, value: T): Promise<void> {
  const fullKey = subKey.startsWith(CUSTOMER_IDB_PREFIX)
    ? subKey
    : `${CUSTOMER_IDB_PREFIX}${subKey}`;
  await set(fullKey, value);
}

export async function deleteCustomerValue(subKey: string): Promise<void> {
  const fullKey = subKey.startsWith(CUSTOMER_IDB_PREFIX)
    ? subKey
    : `${CUSTOMER_IDB_PREFIX}${subKey}`;
  await del(fullKey);
}

export async function loadCashLedger(): Promise<CashMemoEntry[]> {
  return getShopValue<CashMemoEntry[]>(SHOP_STORAGE_KEYS.cashLedger, []);
}

export async function saveCashLedger(entries: CashMemoEntry[]): Promise<void> {
  await setShopValue(SHOP_STORAGE_KEYS.cashLedger, entries);
}

export async function loadCourierTokens(): Promise<CourierMerchantTokens> {
  return getShopValue<CourierMerchantTokens>(SHOP_STORAGE_KEYS.courierTokens, {});
}

export async function saveCourierTokens(tokens: CourierMerchantTokens): Promise<void> {
  await setShopValue(SHOP_STORAGE_KEYS.courierTokens, tokens);
}

export async function loadOfflinePackMeta(): Promise<OfflinePackStatus | null> {
  return getShopValue<OfflinePackStatus | null>(SHOP_STORAGE_KEYS.offlinePackMeta, null);
}

export async function saveOfflinePackMeta(meta: OfflinePackStatus): Promise<void> {
  await setShopValue(SHOP_STORAGE_KEYS.offlinePackMeta, meta);
}

export interface PrivacyWipeResult {
  wipedIdbKeys: number;
  wipedLocalKeys: number;
  wipedAt: string;
}

/**
 * 1-Click Customer Privacy Wipe (Alt+W):
 * Clears all `twi:customer:*` IndexedDB entries, `twi:customer:*` & `twi:session:*`
 * localStorage keys, all sessionStorage, and emits `twi:privacy-wipe`.
 * Preserves all `twi:shop:*`, `twi:offline-pack:meta`, and `twi:theme` settings.
 */
export async function triggerCustomerPrivacyWipe(): Promise<PrivacyWipeResult> {
  let wipedIdbKeys = 0;
  let wipedLocalKeys = 0;

  try {
    const allKeys = await keys();
    for (const k of allKeys) {
      if (typeof k === 'string' && k.startsWith(CUSTOMER_IDB_PREFIX)) {
        await del(k);
        wipedIdbKeys++;
      }
    }
  } catch {
    // IndexedDB may be unavailable in restricted contexts
  }

  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k.startsWith(CUSTOMER_LOCAL_PREFIX) || k.startsWith(SESSION_LOCAL_PREFIX))
      ) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      window.localStorage.removeItem(k);
      wipedLocalKeys++;
    }
  } catch {
    // Ignore storage access errors
  }

  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore sessionStorage errors
  }

  const wipedAt = new Date().toISOString();
  window.dispatchEvent(
    new CustomEvent(PRIVACY_WIPE_EVENT, {
      detail: { wipedIdbKeys, wipedLocalKeys, wipedAt },
    }),
  );

  return { wipedIdbKeys, wipedLocalKeys, wipedAt };
}

/**
 * Hook for tools to reset customer state and revoke temporary ObjectURLs
 * whenever the user triggers Alt+W / 1-Click Customer Privacy Wipe.
 */
export function usePrivacyWipe(onWipe: () => void): void {
  const callbackRef = useRef(onWipe);
  callbackRef.current = onWipe;

  useEffect(() => {
    const handler = () => {
      callbackRef.current();
    };
    window.addEventListener(PRIVACY_WIPE_EVENT, handler);
    return () => {
      window.removeEventListener(PRIVACY_WIPE_EVENT, handler);
    };
  }, []);
}
