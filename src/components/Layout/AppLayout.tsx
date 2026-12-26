import { useEffect, useState, type ReactNode } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';
import { useShop } from '../../context/ShopContext';
import { TOOL_BY_ID } from '../../data/tools';
import { isDesktopApp } from '../../lib/desktop';
import { AssistantDrawer } from '../AssistantDrawer';
import { CustomerBar } from '../Desktop/CustomerBar';
import { ShopOnboardingModal } from '../Desktop/ShopOnboardingModal';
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
  const [setupPromptedOnce, setSetupPromptedOnce] = useState(false);

  const { wipeToast, dismissWipeToast } = useShop();
  const { workspace, archiveToast, dismissArchiveToast } = useCustomer();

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

  const toolMatch = useMatch('/tools/:slug');
  const routeToolId =
    toolMatch?.params.slug && TOOL_BY_ID[toolMatch.params.slug]
      ? toolMatch.params.slug
      : undefined;
  const activeToolId = currentToolId ?? routeToolId;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-100 text-neutral-950 dark:bg-black dark:text-neutral-100">
      <Header
        onOpenSearch={() => setSearchOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
        onToggleSidebar={() => setMobileSidebarOpen((v) => !v)}
        onOpenShopSetup={() => setSetupModalOpen(true)}
      />

      <CustomerBar />
      <QuickDock />

      {archiveToast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-16 z-50 flex max-w-md items-center gap-2.5 rounded-2xl border border-neutral-900 bg-white px-4 py-2.5 text-xs font-medium text-neutral-950 shadow-xl dark:border-neutral-200 dark:bg-neutral-950 dark:text-white"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{archiveToast}</span>
          <button
            type="button"
            onClick={dismissArchiveToast}
            className="ml-1 rounded p-0.5 hover:bg-neutral-200 dark:hover:bg-neutral-800"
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
          className="fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-2.5 rounded-2xl border border-neutral-900 bg-neutral-950 px-4 py-3 text-xs font-medium text-white shadow-xl dark:border-white dark:bg-white dark:text-black"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{wipeToast}</span>
          <button
            type="button"
            onClick={dismissWipeToast}
            className="ml-1 rounded p-0.5 hover:bg-white/20 dark:hover:bg-black/15"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <div className="flex flex-1">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onOpenShopSetup={() => setSetupModalOpen(true)}
        />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">{children ?? <Outlet />}</div>
        </main>
      </div>

      <Footer />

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
      />
    </div>
  );
}
