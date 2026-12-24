import { useCallback, useState } from 'react';
import { FileMinus, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  parsePageRanges,
  removePdfPages,
  renderAllPdfThumbnails,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

export default function PdfPageRemoverTool() {
  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [pagesToRemove, setPagesToRemove] = useState<number[]>([]);
  const [rangeInput, setRangeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setPdfBytes(null);
    setThumbnails([]);
    setPagesToRemove([]);
    setRangeInput('');
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const thumbs = await renderAllPdfThumbnails(bytes, { maxWidth: 200 });
      setFileName(file.name.replace(/\.pdf$/i, ''));
      setPdfBytes(bytes);
      setThumbnails(thumbs);
      setPagesToRemove([]);
      setRangeInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PDF.');
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleRemove = (pageNum: number) => {
    setPagesToRemove((prev) => {
      const next = prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b);
      setRangeInput(next.join(', '));
      return next;
    });
  };

  const handleRangeChange = (value: string) => {
    setRangeInput(value);
    setPagesToRemove(parsePageRanges(value, thumbnails.length));
  };

  const remainingCount = thumbnails.length - pagesToRemove.length;

  const handleExport = async () => {
    if (!pdfBytes || remainingCount <= 0) return;
    setError(null);
    setExporting(true);
    try {
      const out = await removePdfPages(pdfBytes, pagesToRemove);
      triggerDownload(out, `${fileName || 'document'}-cleaned.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove pages.');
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
        label="Drop a PDF file to mark unwanted pages for removal"
        hint="Click pages to delete them and export the remaining clean PDF"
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
          Rendering PDF pages...
        </div>
      ) : null}

      {thumbnails.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="w-full max-w-sm">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pages to Delete (1–{thumbnails.length})
              </label>
              <input
                type="text"
                value={rangeInput}
                onChange={(e) => handleRangeChange(e.target.value)}
                placeholder="e.g. 2, 4-5"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Keeping {remainingCount} of {thumbnails.length} pages
              </span>
              <button
                type="button"
                disabled={exporting || remainingCount <= 0 || pagesToRemove.length === 0}
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
              >
                <FileMinus className="h-4 w-4" />
                <span>
                  {exporting
                    ? 'Removing...'
                    : `Remove ${pagesToRemove.length} & Save PDF`}
                </span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {thumbnails.map((thumb, idx) => {
              const pageNum = idx + 1;
              const marked = pagesToRemove.includes(pageNum);
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => toggleRemove(pageNum)}
                  className={`relative rounded-xl border p-2 text-left transition ${
                    marked
                      ? 'border-rose-500 bg-rose-50/70 opacity-70 dark:border-rose-500 dark:bg-rose-950/30'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="aspect-[3/4] overflow-hidden rounded-lg bg-white dark:bg-slate-950">
                    <img
                      src={thumb}
                      alt={`Page ${pageNum}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs font-semibold">
                    <span
                      className={
                        marked
                          ? 'text-rose-600 line-through dark:text-rose-400'
                          : 'text-slate-700 dark:text-slate-200'
                      }
                    >
                      Page {pageNum}
                    </span>
                    {marked ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white">
                        <Trash2 className="h-3 w-3" />
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
