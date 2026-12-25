import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  capturePrintRootSnapshot,
  desktopGetWorkspace,
  desktopListCustomers,
  desktopOpenPath,
  desktopPickAndSetWorkspace,
  desktopSaveCustomerPrint,
  desktopUpsertCustomer,
  type CustomerIndexEntry,
  type CustomerRecord,
  type WorkspaceInfo,
} from '../lib/desktop';
import { PRIVACY_WIPE_EVENT } from '../lib/storage';

interface CustomerContextValue {
  workspace: WorkspaceInfo | null;
  customers: CustomerIndexEntry[];
  activeCustomer: CustomerIndexEntry | null;
  selectCustomer: (customer: CustomerIndexEntry | null) => void;
  refreshCustomers: (query?: string) => Promise<CustomerIndexEntry[]>;
  createOrUpdateCustomer: (input: {
    id?: string;
    name: string;
    phone: string;
    notes?: string;
  }) => Promise<CustomerIndexEntry>;
  changeWorkspaceFolder: () => Promise<WorkspaceInfo | null>;
  savePrintSnapshot: (paperSize: string, toolSlug?: string, summary?: string) => Promise<CustomerRecord | null>;
  openPath: (path: string) => Promise<void>;
  archiveToast: string | null;
  dismissArchiveToast: () => void;
}

const CustomerContext = createContext<CustomerContextValue | null>(null);

export function CustomerProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null);
  const [customers, setCustomers] = useState<CustomerIndexEntry[]>([]);
  const [activeCustomer, setActiveCustomer] = useState<CustomerIndexEntry | null>(null);
  const [archiveToast, setArchiveToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setArchiveToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setArchiveToast(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  const refreshCustomers = useCallback(async (query = '') => {
    try {
      const [ws, list] = await Promise.all([
        desktopGetWorkspace(),
        desktopListCustomers(query),
      ]);
      setWorkspace(ws);
      setCustomers(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    void refreshCustomers();
  }, [refreshCustomers]);

  useEffect(() => {
    const onWipe = () => {
      setActiveCustomer(null);
    };
    window.addEventListener(PRIVACY_WIPE_EVENT, onWipe);
    return () => window.removeEventListener(PRIVACY_WIPE_EVENT, onWipe);
  }, []);

  const selectCustomer = useCallback((customer: CustomerIndexEntry | null) => {
    setActiveCustomer(customer);
  }, []);

  const createOrUpdateCustomer = useCallback(
    async (input: { id?: string; name: string; phone: string; notes?: string }) => {
      const entry = await desktopUpsertCustomer(input);
      await refreshCustomers();
      setActiveCustomer(entry);
      showToast(`Customer profile ready: ${entry.name}${entry.phone ? ` (${entry.phone})` : ''}`);
      return entry;
    },
    [refreshCustomers, showToast],
  );

  const changeWorkspaceFolder = useCallback(async () => {
    const next = await desktopPickAndSetWorkspace();
    if (next) {
      setWorkspace(next);
      await refreshCustomers();
      showToast(`Shop folder updated: ${next.workspacePath}`);
    }
    return next;
  }, [refreshCustomers, showToast]);

  const savePrintSnapshot = useCallback(
    async (paperSize: string, toolSlug?: string, summary?: string) => {
      try {
        const htmlSnapshot = capturePrintRootSnapshot(paperSize);
        if (!htmlSnapshot) return null;
        const slug =
          toolSlug ||
          window.location.pathname.split('/tools/')[1]?.split('/')[0] ||
          'document';
        const rec = await desktopSaveCustomerPrint({
          customerId: activeCustomer?.id ?? null,
          toolSlug: slug,
          paperSize,
          htmlSnapshot,
          summary,
        });
        await refreshCustomers();
        const owner = activeCustomer?.name || 'Walk-In General';
        showToast(`Saved print to ${owner} → ${rec.relativePath}`);
        return rec;
      } catch {
        return null;
      }
    },
    [activeCustomer, refreshCustomers, showToast],
  );

  const openPath = useCallback(async (path: string) => {
    await desktopOpenPath(path);
  }, []);

  const dismissArchiveToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setArchiveToast(null);
  }, []);

  return (
    <CustomerContext.Provider
      value={{
        workspace,
        customers,
        activeCustomer,
        selectCustomer,
        refreshCustomers,
        createOrUpdateCustomer,
        changeWorkspaceFolder,
        savePrintSnapshot,
        openPath,
        archiveToast,
        dismissArchiveToast,
      }}
    >
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer(): CustomerContextValue {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    throw new Error('useCustomer must be used within CustomerProvider');
  }
  return ctx;
}
