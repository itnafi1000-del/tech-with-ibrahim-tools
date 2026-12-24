import { useCallback, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  organizePdfPages,
  renderAllPdfThumbnails,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface PageCard {
  uid: string;
  pageIndex0: number;
  originalNumber: number;
  thumbnail: string;
  rotationDelta: 0 | 90 | 180 | 270;
}

export default function PdfPageOrganizerTool() {
  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [cards, setCards] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setPdfBytes(null);
    setCards([]);
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const thumbs = await renderAllPdfThumbnails(bytes, { maxWidth: 240 });
      setFileName(file.name.replace(/\.pdf$/i, ''));
      setPdfBytes(bytes);
      setCards(
        thumbs.map((thumb, idx) => ({
          uid: `page-${idx}-${Date.now()}`,
          pageIndex0: idx,
          originalNumber: idx + 1,
          thumbnail: thumb,
          rotationDelta: 0,
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to render PDF pages.');
    } finally {
      setLoading(false);
    }
  }, []);

  const moveCard = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= cards.length) return;
    setCards((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const rotateCard = (uid: string) => {
    setCards((prev) =>
      prev.map((c) =>
        c.uid === uid
          ? {
              ...c,
              rotationDelta: ((c.rotationDelta + 90) % 360) as 0 | 90 | 180 | 270,
            }
          : c,
      ),
    );
  };

  const duplicateCard = (index: number) => {
    setCards((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const copy: PageCard = {
        ...target,
        uid: `dup-${target.pageIndex0}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const deleteCard = (uid: string) => {
    setCards((prev) => prev.filter((c) => c.uid !== uid));
  };

  const handleExport = async () => {
    if (!pdfBytes || cards.length === 0) return;
    setError(null);
    setExporting(true);
    try {
      const result = await organizePdfPages(
        pdfBytes,
        cards.map((c) => ({
          pageIndex0: c.pageIndex0,
          rotationDelta: c.rotationDelta,
        })),
      );
      triggerDownload(result, `${fileName || 'document'}-organized.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".pdf,application/pdf"
        multiple={false}
        enableCamera={false}
        label="Drop a PDF file to reorder, rotate, duplicate, or delete pages"
        hint="Visual page thumbnails rendered 100% locally"
        onFiles={handleFiles}
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Rendering PDF page thumbnails...
        </div>
      ) : null}

      {cards.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {fileName}.pdf — {cards.length} Page{cards.length > 1 ? 's' : ''} Ready
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use page controls to reorder, rotate 90°, duplicate, or delete.
              </p>
            </div>
            <button
              type="button"
              disabled={exporting || cards.length === 0}
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>{exporting ? 'Building PDF...' : 'Export Organized PDF'}</span>
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {cards.map((card, idx) => (
              <div
                key={card.uid}
                className="flex flex-col rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <span>Pos #{idx + 1}</span>
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] dark:bg-slate-700">
                    Orig p.{card.originalNumber}
                  </span>
                </div>

                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950">
                  <img
                    src={card.thumbnail}
                    alt={`Page ${card.originalNumber}`}
                    style={{ transform: `rotate(${card.rotationDelta}deg)` }}
                    className="max-h-full max-w-full object-contain transition-transform"
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-5 gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveCard(idx, -1)}
                    title="Move Left"
                    aria-label="Move Left"
                    className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === cards.length - 1}
                    onClick={() => moveCard(idx, 1)}
                    title="Move Right"
                    aria-label="Move Right"
                    className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotateCard(card.uid)}
                    title="Rotate 90°"
                    aria-label="Rotate 90 degrees"
                    className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-1.5 text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateCard(idx)}
                    title="Duplicate Page"
                    aria-label="Duplicate Page"
                    className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-1.5 text-emerald-600 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={cards.length <= 1}
                    onClick={() => deleteCard(card.uid)}
                    title="Delete Page"
                    aria-label="Delete Page"
                    className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
