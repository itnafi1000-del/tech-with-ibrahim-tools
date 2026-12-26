import { useEffect, useState, type ReactNode } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';
import { useShop } from '../../context/ShopContext';
import { TOOL_BY_ID } from '../../data/tools';
import {
  desktopCheckAppUpdate,
  isDesktopApp,
  type AppUpdateInfo,
} from '../../lib/desktop';
import { AssistantDrawer } from '../AssistantDrawer';
import { AutoDownloadModal, type AutoDownloadRequest } from '../Desktop/AutoDownloadModal';
import { CustomerBar } from '../Desktop/CustomerBar';
import { ShopOnboardingModal, type SettingsTab } from '../Desktop/ShopOnboardingModal';
import { GlobalSearch } from '../GlobalSearch';
import { QuickDock } from '../ShopMode/QuickDock';
import { Footer } from './Footer';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppLayout({
  children,
  currentToolId,
}: {
  children?: ReactNode;
  currentToolId?: string;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [setupInitialTab, setSetupInitialTab] = useState<SettingsTab>('profile');
  const [setupPromptedOnce, setSetupPromptedOnce] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [downloadRequest, setDownloadRequest] = useState<AutoDownloadRequest | null>(null);

  const { wipeToast, dismissWipeToast } = useShop();
  const { workspace, archiveToast, dismissArchiveToast } = useCustomer();

  // Listen for deep-links requesting Settings directly on API Keys or AI Auto-Reply tab
  useEffect(() => {
    const onOpenSettings = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: SettingsTab }>).detail;
      setSetupInitialTab(detail?.tab ?? 'profile');
      setSetupModalOpen(true);
    };
    window.addEventListener('twi:open-settings', onOpenSettings);
    return () => window.removeEventListener('twi:open-settings', onOpenSettings);
  }, []);

  // Auto-open Shop Onboarding wizard on first launch of the Desktop App
  useEffect(() => {
    if (
      isDesktopApp() &&
      workspace &&
      workspace.setupCompleted === false &&
      !setupPromptedOnce
    ) {
      setSetupPromptedOnce(true);
      setSetupModalOpen(true);
    }
  }, [workspace, setupPromptedOnce]);

  // Quietly check GitHub Releases for newer Windows installer on startup
  useEffect(() => {
    if (!isDesktopApp()) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      desktopCheckAppUpdate()
        .then((info) => {
          if (alive && info.updateAvailable) {
            setUpdateInfo(info);
          }
        })
        .catch(() => {
          // Offline or rate-limited — remain silent so shopkeepers are not disturbed
        });
    }, 3000);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  const toolMatch = useMatch('/tools/:slug');
  const routeToolId =
    toolMatch?.params.slug && TOOL_BY_ID[toolMatch.params.slug]
      ? toolMatch.params.slug
      : undefined;
  const activeToolId = currentToolId ?? routeToolId;

  const openUpdateModal = () => {
    if (updateInfo?.updateAvailable) {
      setDownloadRequest({ kind: 'app-update', info: updateInfo });
    }
  };

  return (
    <div className="cloud-canvas-glow flex h-screen w-full overflow-hidden text-slate-900 dark:text-slate-100">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onOpenShopSetup={() => setSetupModalOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
        updateAvailableVersion={updateInfo?.updateAvailable ? updateInfo.latestVersion : null}
        onOpenUpdate={openUpdateModal}
      />

      {/* Section 3: Independent Scrollable Main Workspace Pane */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          onOpenSearch={() => setSearchOpen(true)}
          onOpenAssistant={() => setAssistantOpen(true)}
          onToggleSidebar={() => setMobileSidebarOpen((v) => !v)}
          onOpenShopSetup={() => setSetupModalOpen(true)}
          updateAvailableVersion={updateInfo?.updateAvailable ? updateInfo.latestVersion : null}
          onOpenUpdate={openUpdateModal}
        />

        <CustomerBar />
        <QuickDock />

        <div className="pane-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
          <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-6xl">{children ?? <Outlet />}</div>
          </main>

          <Footer />
        </div>
      </div>

      {archiveToast ? (
        <div
          role="status"
          aria-live="polite"
          className="cloud-glass-card fixed right-4 bottom-16 z-50 flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-medium text-slate-900 shadow-xl dark:text-white"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
          <span>{archiveToast}</span>
          <button
            type="button"
            onClick={dismissArchiveToast}
            className="ml-1 rounded p-0.5 hover:bg-slate-200 dark:hover:bg-white/10"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {wipeToast ? (
        <div
          role="status"
          aria-live="polite"
          className="cloud-pill-active fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{wipeToast}</span>
          <button
            type="button"
            onClick={dismissWipeToast}
            className="ml-1 rounded p-0.5 hover:bg-white/20"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
      <AssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        currentToolId={activeToolId}
      />
      <ShopOnboardingModal
        open={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        forceShow={Boolean(workspace?.setupCompleted)}
        initialTab={setupInitialTab}
      />
      <AutoDownloadModal
        request={downloadRequest}
        onClose={() => setDownloadRequest(null)}
      />
    </div>
  );
}
