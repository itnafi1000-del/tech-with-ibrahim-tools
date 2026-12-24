import { useCallback, useState } from 'react';
import { Archive, Download, ImageDown, Layers } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  canvasToBlob,
  createZipBlob,
  extractEmbeddedImagesFromPdf,
  formatBytes,
  loadPdfJsDocument,
  renderPdfPageToCanvas,
  triggerDownload,
  type ExtractedPdfImage,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface PageSummary {
  pageNumber: number;
  xObjectNames: string[];
  inlineCount: number;
}

export default function PdfImageExtractorTool() {
  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [images, setImages] = useState<ExtractedPdfImage[]>([]);
  const [summaries, setSummaries] = useState<PageSummary[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setPdfBytes(null);
    setImages([]);
    setSummaries([]);
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setScanning(true);
    setImages([]);
    setSummaries([]);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setFileName(file.name.replace(/\.pdf$/i, ''));
      setPdfBytes(bytes);

      const res = await extractEmbeddedImagesFromPdf(bytes);
      setImages(res.images);
      setSummaries(res.pageSummaries);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to inspect PDF images.',
      );
    } finally {
      setScanning(false);
    }
  }, []);

  const handleExtractHighResSnapshots = async () => {
    if (!pdfBytes) return;
    setError(null);
    setScanning(true);
    try {
      const doc = await loadPdfJsDocument(pdfBytes);
      const snapshots: ExtractedPdfImage[] = [];
      try {
        for (let p = 1; p <= doc.numPages; p++) {
          const canvas = await renderPdfPageToCanvas(doc, p, { dpi: 200 });
          const blob = await canvasToBlob(canvas, 'image/png');
          snapshots.push({
            id: `snapshot-p${p}`,
            pageNumber: p,
            resourceName: `Page-${p}-Snapshot`,
            width: canvas.width,
            height: canvas.height,
            kind: 'page-render',
            dataUrl: canvas.toDataURL('image/png'),
            blob,
          });
        }
      } finally {
        await doc.destroy();
      }
      setImages((prev) => [...prev, ...snapshots]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to render page snapshots.',
      );
    } finally {
      setScanning(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (images.length === 0) return;
    const entries = await Promise.all(
      images.map(async (img, idx) => ({
        name: `${fileName || 'pdf'}_img-${idx + 1}_p${img.pageNumber}_${img.resourceName}.png`,
        data: new Uint8Array(await img.blob.arrayBuffer()),
      })),
    );
    const zip = createZipBlob(entries);
    triggerDownload(
      zip,
      `${fileName || 'pdf'}-extracted-images.zip`,
      'application/zip',
    );
  };

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".pdf,application/pdf"
        multiple={false}
        enableCamera={false}
        label="Drop a PDF file to inspect and extract embedded images"
        hint="Inspects PDF XObject & inline image resources locally"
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

      {scanning ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Inspecting PDF resources and extracting images...
        </div>
      ) : null}

      {summaries.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                PDF Resource Inspector ({summaries.length} Pages, {images.length}{' '}
                Images Found)
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExtractHighResSnapshots}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ImageDown className="h-3.5 w-3.5" />
                <span>Add 200-DPI Page Snapshots</span>
              </button>
              {images.length > 0 ? (
                <button
                  type="button"
                  onClick={handleDownloadAllZip}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>Download All ({images.length}) ZIP</span>
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {summaries.map((s) => (
              <span
                key={s.pageNumber}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300"
              >
                Page {s.pageNumber}: {s.xObjectNames.length} XObject
                {s.xObjectNames.length === 1 ? '' : 's'}
                {s.inlineCount > 0 ? `, ${s.inlineCount} inline` : ''}
              </span>
            ))}
          </div>

          {images.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No embedded raster XObjects were found in this PDF (it may contain pure vector graphics or text). You can click{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                Add 200-DPI Page Snapshots
              </strong>{' '}
              above to export rendered pages as PNG images.
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((img, idx) => (
                <div
                  key={`${img.id}-${idx}`}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="flex aspect-video items-center justify-center bg-white p-2 dark:bg-slate-950">
                    <img
                      src={img.dataUrl}
                      alt={img.resourceName}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        Page {img.pageNumber} • {img.resourceName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {img.width}×{img.height}px • {formatBytes(img.blob.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          img.blob,
                          `${fileName || 'pdf'}_p${img.pageNumber}_${img.resourceName}.png`,
                        )
                      }
                      className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PNG</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
