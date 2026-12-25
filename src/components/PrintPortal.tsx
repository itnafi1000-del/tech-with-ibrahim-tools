import { useEffect, useState, type ReactNode } from 'react';
import ReactDOM from 'react-dom';
import { Printer } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';

export type PaperSize =
  | 'A4'
  | 'A4-landscape'
  | '4R'
  | '5R'
  | '80mm'
  | '58mm';

const PAGE_SIZE_MAP: Record<PaperSize, string> = {
  A4: '210mm 297mm',
  'A4-landscape': '297mm 210mm',
  '4R': '101.6mm 152.4mm',
  '5R': '127mm 177.8mm',
  '80mm': '80mm auto',
  '58mm': '58mm auto',
};

export interface PrintPortalProps {
  paperSize: PaperSize;
  children: ReactNode;
  className?: string;
  triggerLabel?: string;
  onBeforePrint?: () => void;
  toolSlug?: string;
  archiveSummary?: string;
}

export function PrintPortal({
  paperSize,
  children,
  className = '',
  triggerLabel,
  onBeforePrint,
  toolSlug,
  archiveSummary,
}: PrintPortalProps) {
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);
  const { savePrintSnapshot } = useCustomer();

  useEffect(() => {
    let el = document.getElementById('print-root');
    if (!el) {
      el = document.createElement('div');
      el.id = 'print-root';
      document.body.appendChild(el);
    }
    setPrintRoot(el);
  }, []);

  useEffect(() => {
    const styleId = 'twi-dynamic-page-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const pageSpec = PAGE_SIZE_MAP[paperSize] || '210mm 297mm';
    styleEl.textContent = `@page { size: ${pageSpec}; margin: 0; }`;
  }, [paperSize]);

  const handlePrint = () => {
    onBeforePrint?.();
    void savePrintSnapshot(paperSize, toolSlug, archiveSummary);
    window.print();
  };

  return (
    <>
      {triggerLabel ? (
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{triggerLabel}</span>
        </button>
      ) : null}
      {printRoot
        ? ReactDOM.createPortal(
            <div
              data-paper-size={paperSize}
              className={`print-portal-sheet ${className}`.trim()}
            >
              {children}
            </div>,
            printRoot,
          )
        : null}
    </>
  );
}
