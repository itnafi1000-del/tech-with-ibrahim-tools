import { useCallback, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  Layers,
  Trash2,
} from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  formatBytes,
  getPdfPageCount,
  mergePdfs,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface QueuedPdf {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
  sizeBytes: number;
}

export default function PdfMergerTool() {
  const [items, setItems] = useState<QueuedPdf[]>([]);
  const [loading, setLoading] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outputName, setOutputName] = useState('merged-document');

  usePrivacyWipe(() => {
    setItems([]);
    setError(null);
    setOutputName('merged-document');
  });

  const handleFiles = useCallback(async (files: File[]) => {
    setError(null);
    setLoading(true);
    try {
      const added: QueuedPdf[] = [];
      for (const file of files) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pageCount = await getPdfPageCount(bytes);
        added.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          bytes,
          pageCount,
          sizeBytes: bytes.byteLength,
        });
      }
      setItems((prev) => [...prev, ...added]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to read one or more PDF files.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const moveItem = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMerge = async () => {
    if (items.length < 1) return;
    setError(null);
    setMerging(true);
    try {
      const merged = await mergePdfs(items.map((i) => i.bytes));
      const cleanName = (outputName.trim() || 'merged-document').replace(
        /\.pdf$/i,
        '',
      );
      triggerDownload(merged, `${cleanName}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to merge PDFs.');
    } finally {
      setMerging(false);
    }
  };

  const totalPages = items.reduce((sum, i) => sum + i.pageCount, 0);
  const totalBytes = items.reduce((sum, i) => sum + i.sizeBytes, 0);

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".pdf,application/pdf"
        multiple
        enableCamera={false}
        label="Drop multiple PDF files here, browse, or paste"
        hint="All PDF merging runs 100% offline in your browser"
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
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Reading PDF files...
        </p>
      ) : null}

      {items.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                {items.length} PDF{items.length > 1 ? 's' : ''} • {totalPages}{' '}
                Total Pages • {formatBytes(totalBytes)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setItems([])}
              className="text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              Clear All
            </button>
          </div>

          <ul className="mt-4 space-y-2">
            {items.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {idx + 1}
                  </span>
                  <FileText className="h-4 w-4 shrink-0 text-rose-500" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.pageCount} page{item.pageCount === 1 ? '' : 's'} •{' '}
                      {formatBytes(item.sizeBytes)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`Move ${item.name} up`}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`Move ${item.name} down`}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 transition hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="w-full max-w-xs">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Output Filename
              </label>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="merged-document"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <button
              type="button"
              disabled={merging || items.length === 0}
              onClick={handleMerge}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>
                {merging ? 'Merging PDFs...' : `Merge ${items.length} PDFs & Download`}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
