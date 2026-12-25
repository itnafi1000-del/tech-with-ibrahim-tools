import { useState, type ReactNode } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';
import { useShop } from '../../context/ShopContext';
import { TOOL_BY_ID } from '../../data/tools';
import { AssistantDrawer } from '../AssistantDrawer';
import { CustomerBar } from '../Desktop/CustomerBar';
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
  const { wipeToast, dismissWipeToast } = useShop();
  const { archiveToast, dismissArchiveToast } = useCustomer();

  const toolMatch = useMatch('/tools/:slug');
  const routeToolId =
    toolMatch?.params.slug && TOOL_BY_ID[toolMatch.params.slug]
      ? toolMatch.params.slug
      : undefined;
  const activeToolId = currentToolId ?? routeToolId;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        onOpenSearch={() => setSearchOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
        onToggleSidebar={() => setMobileSidebarOpen((v) => !v)}
      />

      <CustomerBar />
      <QuickDock />

      {archiveToast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-16 z-50 flex max-w-md items-center gap-2.5 rounded-2xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900 shadow-lg dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
        >
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
            aria-hidden="true"
          />
          <span>{archiveToast}</span>
          <button
            type="button"
            onClick={dismissArchiveToast}
            className="ml-1 rounded p-0.5 hover:bg-indigo-200/60 dark:hover:bg-indigo-900"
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
          className="fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 shadow-lg dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>{wipeToast}</span>
          <button
            type="button"
            onClick={dismissWipeToast}
            className="ml-1 rounded p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-900"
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
    </div>
  );
}
