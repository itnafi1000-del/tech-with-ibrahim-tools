import { useCallback, useEffect, useRef, useState } from 'react';
import { Archive, Download, Images } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  canvasToBlob,
  createZipBlob,
  formatBytes,
  loadPdfJsDocument,
  renderPdfPageToCanvas,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface RenderedPageImage {
  pageNumber: number;
  width: number;
  height: number;
  url: string;
  blob: Blob;
  bytes: Uint8Array;
}

export default function PdfToImageTool() {
  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [dpi, setDpi] = useState<72 | 150 | 300>(150);
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [quality, setQuality] = useState(90);
  const [pages, setPages] = useState<RenderedPageImage[]>([]);
  const [rendering, setRendering] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const urlsRef = useRef<string[]>([]);

  const revokeUrls = useCallback(() => {
    for (const u of urlsRef.current) {
      URL.revokeObjectURL(u);
    }
    urlsRef.current = [];
  }, []);

  usePrivacyWipe(() => {
    revokeUrls();
    setFileName('');
    setPdfBytes(null);
    setPages([]);
    setError(null);
  });

  useEffect(() => revokeUrls, [revokeUrls]);

  const handleFiles = useCallback((files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    revokeUrls();
    setPages([]);
    void file.arrayBuffer().then((buf) => {
      setFileName(file.name.replace(/\.pdf$/i, ''));
      setPdfBytes(new Uint8Array(buf));
    });
  }, [revokeUrls]);

  const handleRender = async () => {
    if (!pdfBytes) return;
    setError(null);
    setRendering(true);
    revokeUrls();
    setPages([]);

    try {
      const doc = await loadPdfJsDocument(pdfBytes);
      const mime =
        format === 'png'
          ? 'image/png'
          : format === 'webp'
            ? 'image/webp'
            : 'image/jpeg';
      const out: RenderedPageImage[] = [];

      try {
        for (let p = 1; p <= doc.numPages; p++) {
          setProgressText(`Rendering page ${p} of ${doc.numPages} at ${dpi} DPI...`);
          const canvas = await renderPdfPageToCanvas(doc, p, { dpi });
          const blob = await canvasToBlob(canvas, mime, quality / 100);
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const url = URL.createObjectURL(blob);
          urlsRef.current.push(url);
          out.push({
            pageNumber: p,
            width: canvas.width,
            height: canvas.height,
            url,
            blob,
            bytes,
          });
        }
      } finally {
        await doc.destroy();
      }

      setPages(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to render PDF pages.');
    } finally {
      setRendering(false);
      setProgressText('');
    }
  };

  const ext = format === 'jpeg' ? 'jpg' : format;

  const handleDownloadAllZip = () => {
    if (pages.length === 0) return;
    const base = fileName || 'pdf-pages';
    const zip = createZipBlob(
      pages.map((p) => ({
        name: `${base}_page-${p.pageNumber}.${ext}`,
        data: p.bytes,
      })),
    );
    triggerDownload(zip, `${base}-${dpi}dpi-images.zip`, 'application/zip');
  };

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".pdf,application/pdf"
        multiple={false}
        enableCamera={false}
        label="Drop a PDF file to convert pages into crisp images"
        hint="Supports 72 / 150 / 300 DPI in PNG, JPG, or WebP format"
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
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Output Resolution (DPI)
              </label>
              <select
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value) as 72 | 150 | 300)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value={72}>72 DPI (Web / Fast)</option>
                <option value={150}>150 DPI (Standard)</option>
                <option value={300}>300 DPI (Print Quality)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Image Format
              </label>
              <select
                value={format}
                onChange={(e) =>
                  setFormat(e.target.value as 'png' | 'jpeg' | 'webp')
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="png">PNG (Lossless)</option>
                <option value="jpeg">JPG (Compact)</option>
                <option value="webp">WebP (Modern)</option>
              </select>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Quality {format === 'png' ? '(N/A)' : ''}</span>
                <span>{quality}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={100}
                step={5}
                disabled={format === 'png'}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2 w-full accent-indigo-600 disabled:opacity-40"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {progressText || `Loaded ${fileName}.pdf (${formatBytes(pdfBytes.byteLength)})`}
            </span>
            <button
              type="button"
              disabled={rendering}
              onClick={handleRender}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <Images className="h-4 w-4" />
              <span>{rendering ? 'Converting...' : 'Convert Pages to Images'}</span>
            </button>
          </div>
        </div>
      ) : null}

      {pages.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Rendered {pages.length} Image{pages.length > 1 ? 's' : ''}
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

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((p) => (
              <div
                key={p.pageNumber}
                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <div className="aspect-[3/4] bg-white p-2 dark:bg-slate-950">
                  <img
                    src={p.url}
                    alt={`Page ${p.pageNumber}`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex items-center justify-between px-3 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Page {p.pageNumber}.{ext}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {p.width}×{p.height}px • {formatBytes(p.bytes.byteLength)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        p.blob,
                        `${fileName || 'page'}_page-${p.pageNumber}.${ext}`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save</span>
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
