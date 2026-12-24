import { useCallback, useState } from 'react';
import { Archive, Download, FileText, Scissors } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  createZipBlob,
  formatBytes,
  getPdfPageCount,
  parseSplitGroups,
  splitPdf,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface SplitPart {
  label: string;
  bytes: Uint8Array;
}

export default function PdfSplitterTool() {
  const [fileName, setFileName] = useState<string>('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [splitMode, setSplitMode] = useState<'every-page' | 'ranges'>('every-page');
  const [rangeInput, setRangeInput] = useState('1-2, 3-4');
  const [parts, setParts] = useState<SplitPart[]>([]);
  const [splitting, setSplitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setPdfBytes(null);
    setPageCount(0);
    setParts([]);
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setParts([]);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const count = await getPdfPageCount(bytes);
      setFileName(file.name.replace(/\.pdf$/i, ''));
      setPdfBytes(bytes);
      setPageCount(count);
      if (count >= 2) {
        const mid = Math.ceil(count / 2);
        setRangeInput(`1-${mid}, ${mid + 1}-${count}`);
      } else {
        setRangeInput('1');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read PDF file.');
    }
  }, []);

  const handleSplit = async () => {
    if (!pdfBytes || pageCount < 1) return;
    setError(null);
    setSplitting(true);
    try {
      const groups =
        splitMode === 'every-page'
          ? Array.from({ length: pageCount }, (_, i) => [i + 1])
          : parseSplitGroups(rangeInput, pageCount);

      if (groups.length === 0) {
        throw new Error('Enter valid page ranges (e.g., 1-3, 4-6).');
      }

      const result = await splitPdf(pdfBytes, groups);
      setParts(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to split PDF.');
    } finally {
      setSplitting(false);
    }
  };

  const handleDownloadAllZip = () => {
    if (parts.length === 0) return;
    const base = fileName || 'split';
    const zipBlob = createZipBlob(
      parts.map((part, idx) => ({
        name: `${base}_${idx + 1}_${part.label}.pdf`,
        data: part.bytes,
      })),
    );
    triggerDownload(zipBlob, `${base}-split-pdfs.zip`, 'application/zip');
  };

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".pdf,application/pdf"
        multiple={false}
        enableCamera={false}
        label="Drop a PDF file here to split"
        hint="Split by individual pages or custom ranges — 100% offline"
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

      {pdfBytes ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-rose-500" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {fileName}.pdf
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pageCount} page{pageCount === 1 ? '' : 's'} •{' '}
                  {formatBytes(pdfBytes.byteLength)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSplitMode('every-page')}
              className={`rounded-xl border p-4 text-left transition ${
                splitMode === 'every-page'
                  ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Split Every Page
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create {pageCount} separate single-page PDF files.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSplitMode('ranges')}
              className={`rounded-xl border p-4 text-left transition ${
                splitMode === 'ranges'
                  ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Split by Custom Ranges
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Comma-separated groups (e.g., 1-3, 4-6, 7).
              </p>
            </button>
          </div>

          {splitMode === 'ranges' ? (
            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Page Range Groups (1 to {pageCount})
              </label>
              <input
                type="text"
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                placeholder="1-3, 4-6, 7"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          ) : null}

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled={splitting}
              onClick={handleSplit}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              <Scissors className="h-4 w-4" />
              <span>{splitting ? 'Splitting PDF...' : 'Split PDF'}</span>
            </button>
          </div>
        </div>
      ) : null}

      {parts.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Generated {parts.length} PDF File{parts.length > 1 ? 's' : ''}
            </h2>
            <button
              type="button"
              onClick={handleDownloadAllZip}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Download All as ZIP</span>
            </button>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {parts.map((part, idx) => (
              <div
                key={`${part.label}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {fileName}_{part.label}.pdf
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatBytes(part.bytes.byteLength)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(part.bytes, `${fileName}_${part.label}.pdf`)
                  }
                  className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
