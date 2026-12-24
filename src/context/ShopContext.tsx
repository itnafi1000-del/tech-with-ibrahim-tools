import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DEFAULT_PINNED_TOOL_IDS, TOOL_BY_ID } from '../data/tools';
import {
  DEFAULT_SHOP_BRANDING,
  getShopValue,
  type PrivacyWipeResult,
  setShopValue,
  SHOP_STORAGE_KEYS,
  triggerCustomerPrivacyWipe,
} from '../lib/storage';
import type { CourierMerchantTokens, ShopBrandingProfile } from '../types/shop';

interface ShopContextValue {
  shopModeEnabled: boolean;
  setShopModeEnabled: (enabled: boolean) => void;
  toggleShopMode: () => void;
  pinnedToolIds: string[];
  setPinnedToolIds: (ids: string[]) => void;
  pinToolToSlot: (toolId: string, slotIndex?: number) => void;
  unpinTool: (toolId: string) => void;
  branding: ShopBrandingProfile;
  updateBranding: (next: ShopBrandingProfile) => Promise<void>;
  courierTokens: CourierMerchantTokens;
  updateCourierTokens: (next: CourierMerchantTokens) => Promise<void>;
  runPrivacyWipe: () => Promise<PrivacyWipeResult>;
  wipeToast: string | null;
  dismissWipeToast: () => void;
  hydrated: boolean;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [shopModeEnabled, setShopModeState] = useState(false);
  const [pinnedToolIds, setPinnedState] = useState<string[]>(
    DEFAULT_PINNED_TOOL_IDS.slice(0, 8),
  );
  const [branding, setBrandingState] = useState<ShopBrandingProfile>(
    DEFAULT_SHOP_BRANDING,
  );
  const [courierTokens, setCourierTokensState] =
    useState<CourierMerchantTokens>({});
  const [wipeToast, setWipeToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;
    (async () => {
      const [mode, pins, profile, tokens] = await Promise.all([
        getShopValue<boolean>(SHOP_STORAGE_KEYS.mode, false),
        getShopValue<string[]>(
          SHOP_STORAGE_KEYS.pins,
          DEFAULT_PINNED_TOOL_IDS.slice(0, 8),
        ),
        getShopValue<ShopBrandingProfile>(
          SHOP_STORAGE_KEYS.profile,
          DEFAULT_SHOP_BRANDING,
        ),
        getShopValue<CourierMerchantTokens>(
          SHOP_STORAGE_KEYS.courierTokens,
          {},
        ),
      ]);
      if (!active) return;
      setShopModeState(Boolean(mode));
      const validPins = (Array.isArray(pins) ? pins : DEFAULT_PINNED_TOOL_IDS)
        .filter((id) => Boolean(TOOL_BY_ID[id]))
        .slice(0, 8);
      setPinnedState(
        validPins.length > 0 ? validPins : DEFAULT_PINNED_TOOL_IDS.slice(0, 8),
      );
      setBrandingState({ ...DEFAULT_SHOP_BRANDING, ...profile });
      setCourierTokensState(tokens || {});
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const setShopModeEnabled = useCallback((enabled: boolean) => {
    setShopModeState(enabled);
    void setShopValue(SHOP_STORAGE_KEYS.mode, enabled);
  }, []);

  const toggleShopMode = useCallback(() => {
    setShopModeState((prev) => {
      const next = !prev;
      void setShopValue(SHOP_STORAGE_KEYS.mode, next);
      return next;
    });
  }, []);

  const setPinnedToolIds = useCallback((ids: string[]) => {
    const clean = ids.filter((id) => Boolean(TOOL_BY_ID[id])).slice(0, 8);
    setPinnedState(clean);
    void setShopValue(SHOP_STORAGE_KEYS.pins, clean);
  }, []);

  const pinToolToSlot = useCallback(
    (toolId: string, slotIndex?: number) => {
      if (!TOOL_BY_ID[toolId]) return;
      setPinnedState((prev) => {
        const next = [...prev.filter((id) => id !== toolId)];
        if (
          typeof slotIndex === 'number' &&
          slotIndex >= 0 &&
          slotIndex < 8
        ) {
          next.splice(Math.min(slotIndex, next.length), 0, toolId);
        } else {
          next.push(toolId);
        }
        const trimmed = next.slice(0, 8);
        void setShopValue(SHOP_STORAGE_KEYS.pins, trimmed);
        return trimmed;
      });
    },
    [],
  );

  const unpinTool = useCallback((toolId: string) => {
    setPinnedState((prev) => {
      const next = prev.filter((id) => id !== toolId);
      void setShopValue(SHOP_STORAGE_KEYS.pins, next);
      return next;
    });
  }, []);

  const updateBranding = useCallback(async (next: ShopBrandingProfile) => {
    setBrandingState(next);
    await setShopValue(SHOP_STORAGE_KEYS.profile, next);
  }, []);

  const updateCourierTokens = useCallback(async (next: CourierMerchantTokens) => {
    setCourierTokensState(next);
    await setShopValue(SHOP_STORAGE_KEYS.courierTokens, next);
  }, []);

  const dismissWipeToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setWipeToast(null);
  }, []);

  const runPrivacyWipe = useCallback(async (): Promise<PrivacyWipeResult> => {
    const result = await triggerCustomerPrivacyWipe();
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setWipeToast(
      `Customer session wiped (${result.wipedIdbKeys + result.wipedLocalKeys} stored entries cleared). Shop profile, templates & ledger preserved.`,
    );
    toastTimerRef.current = window.setTimeout(() => {
      setWipeToast(null);
      toastTimerRef.current = null;
    }, 4500);
    return result;
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt+W: 1-Click Customer Privacy Wipe
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        void runPrivacyWipe();
        return;
      }

      // F1..F8: Shop Mode Quick Counter Dock shortcuts
      const shopActive = shopModeEnabled || location.pathname.startsWith('/shop');
      if (shopActive && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const match = /^F([1-8])$/.exec(e.key);
        if (match) {
          e.preventDefault();
          const idx = Number(match[1]) - 1;
          const toolId = pinnedToolIds[idx];
          if (toolId && TOOL_BY_ID[toolId]) {
            navigate(`/tools/${TOOL_BY_ID[toolId].slug}`);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shopModeEnabled, location.pathname, pinnedToolIds, navigate, runPrivacyWipe]);

  return (
    <ShopContext.Provider
      value={{
        shopModeEnabled,
        setShopModeEnabled,
        toggleShopMode,
        pinnedToolIds,
        setPinnedToolIds,
        pinToolToSlot,
        unpinTool,
        branding,
        updateBranding,
        courierTokens,
        updateCourierTokens,
        runPrivacyWipe,
        wipeToast,
        dismissWipeToast,
        hydrated,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error('useShop must be used within ShopProvider');
  }
  return ctx;
}
