import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FilePlus2,
  RotateCcw,
  ScanLine,
  Trash2,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { PrintPortal } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  applyPhotoAdjustments,
  applySauvolaThreshold,
  compressToTargetKb,
  warpPerspectiveHomography,
  type Point,
} from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  downloadBlob,
  imageDataToCanvas,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

type ScanFilter = 'magic' | 'bw' | 'grayscale' | 'original';

interface ScannedPage {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
}

function defaultCorners(w: number, h: number): [Point, Point, Point, Point] {
  const mx = Math.round(w * 0.08);
  const my = Math.round(h * 0.08);
  return [
    { x: mx, y: my },
    { x: w - mx, y: my },
    { x: w - mx, y: h - my },
    { x: mx, y: h - my },
  ];
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export default function DocumentScanner() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [corners, setCorners] = useState<[Point, Point, Point, Point]>([
    { x: 20, y: 20 },
    { x: 180, y: 20 },
    { x: 180, y: 260 },
    { x: 20, y: 260 },
  ]);

  const [filter, setFilter] = useState<ScanFilter>('magic');
  const [scannedCanvas, setScannedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [scannedUrl, setScannedUrl] = useState<string>('');
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [targetKb, setTargetKb] = useState<number>(300);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const stageImgRef = useRef<HTMLImageElement | null>(null);
  const activeCornerRef = useRef<number | null>(null);

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setSourceUrl('');
    setScannedCanvas(null);
    setScannedUrl('');
    setPages([]);
    setStatusMsg(null);
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    const canvas = imageToCanvas(img, 1800);
    setSourceCanvas(canvas);
    setSourceUrl(canvas.toDataURL('image/jpeg', 0.92));
    setCorners(defaultCorners(canvas.width, canvas.height));
    setStatusMsg(null);
  };

  // Recompute warped + filtered preview whenever corners or filter change
  useEffect(() => {
    if (!sourceCanvas) return;
    const topW = dist(corners[0], corners[1]);
    const botW = dist(corners[3], corners[2]);
    const leftH = dist(corners[0], corners[3]);
    const rightH = dist(corners[1], corners[2]);

    const outW = Math.max(80, Math.min(2000, Math.round(Math.max(topW, botW))));
    const outH = Math.max(80, Math.min(2600, Math.round(Math.max(leftH, rightH))));

    try {
      let warped = warpPerspectiveHomography(sourceCanvas, corners, outW, outH);

      if (filter === 'magic') {
        warped = applyPhotoAdjustments(warped, {
          brightness: 16,
          contrast: 36,
          saturation: 12,
        });
      } else if (filter === 'grayscale') {
        warped = applyPhotoAdjustments(warped, {
          saturation: -100,
          contrast: 22,
          brightness: 8,
        });
      } else if (filter === 'bw') {
        warped = applySauvolaThreshold(warped, 19, 0.22);
      }

      const outC = imageDataToCanvas(warped);
      setScannedCanvas(outC);
      setScannedUrl(outC.toDataURL('image/jpeg', 0.92));
    } catch {
      // Degenerate polygon while dragging
    }
  }, [sourceCanvas, corners, filter]);

  const handleCornerDown = (idx: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    activeCornerRef.current = idx;
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeCornerRef.current === null || !stageImgRef.current || !sourceCanvas) return;
    const rect = stageImgRef.current.getBoundingClientRect();
    const x = Math.round(
      Math.max(0, Math.min(sourceCanvas.width, ((e.clientX - rect.left) / rect.width) * sourceCanvas.width)),
    );
    const y = Math.round(
      Math.max(0, Math.min(sourceCanvas.height, ((e.clientY - rect.top) / rect.height) * sourceCanvas.height)),
    );
    const idx = activeCornerRef.current;
    setCorners((prev) => {
      const next = [...prev] as [Point, Point, Point, Point];
      next[idx] = { x, y };
      return next;
    });
  };

  const handleStagePointerUp = () => {
    activeCornerRef.current = null;
  };

  const handleAddToQueue = () => {
    if (!scannedCanvas || !scannedUrl) return;
    setPages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dataUrl: scannedUrl,
        width: scannedCanvas.width,
        height: scannedCanvas.height,
      },
    ]);
    setStatusMsg(`Added scanned page to PDF queue (${pages.length + 1} page(s) total).`);
  };

  const handleExportJpg = async () => {
    if (!scannedCanvas) return;
    const res = await compressToTargetKb(scannedCanvas, targetKb, 'image/jpeg');
    downloadBlob(res.blob, `scanned-document-${res.sizeKb}kb.jpg`);
    setStatusMsg(`Exported JPG (${res.sizeKb} KB).`);
  };

  const handleExportPdf = async () => {
    const queue =
      pages.length > 0
        ? pages
        : scannedCanvas && scannedUrl
          ? [{ id: 'single', dataUrl: scannedUrl, width: scannedCanvas.width, height: scannedCanvas.height }]
          : [];
    if (queue.length === 0) return;

    const pdfDoc = await PDFDocument.create();
    const perPageKb = Math.max(40, Math.floor(targetKb / queue.length));

    for (const p of queue) {
      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.src = p.dataUrl;
      });
      const tempCanvas = imageToCanvas(img, 1800);
      const jpg = await compressToTargetKb(tempCanvas, perPageKb, 'image/jpeg');
      const jpgBytes = new Uint8Array(await jpg.blob.arrayBuffer());
      const embedded = await pdfDoc.embedJpg(jpgBytes);

      // A4 page fit
      const a4W = 595.28;
      const a4H = 841.89;
      const page = pdfDoc.addPage([a4W, a4H]);
      const scale = Math.min((a4W - 32) / embedded.width, (a4H - 32) / embedded.height);
      const dw = embedded.width * scale;
      const dh = embedded.height * scale;
      page.drawImage(embedded, {
        x: (a4W - dw) / 2,
        y: (a4H - dh) / 2,
        width: dw,
        height: dh,
      });
    }

    const bytes = await pdfDoc.save({ useObjectStreams: true });
    downloadBlob(
      new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
      `scanned-document-${queue.length}p.pdf`,
    );
    setStatusMsg(
      `Exported ${queue.length}-page A4 PDF (${(bytes.byteLength / 1024).toFixed(1)} KB).`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                1. Capture / Upload Document
              </h2>
              {sourceCanvas ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              ) : null}
            </div>

            <UniversalUploader
              accept="image/*"
              multiple={false}
              enableCamera
              label="Capture or Drop Document"
              hint="Drag the 4 corners to straighten skewed paper"
              onFiles={handleFiles}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <ScanLine className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>2. Scan Filter & Export Size</span>
              </h2>
              {sourceCanvas ? (
                <button
                  type="button"
                  onClick={() =>
                    setCorners(defaultCorners(sourceCanvas.width, sourceCanvas.height))
                  }
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <RotateCcw className="h-3 w-3" /> Reset Corners
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'magic', label: 'Magic Color' },
                  { id: 'bw', label: 'Sharp B&W (Sauvola)' },
                  { id: 'grayscale', label: 'Grayscale' },
                  { id: 'original', label: 'Original Warp' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                    filter === f.id
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Export Size: {targetKb >= 1024 ? `${(targetKb / 1024).toFixed(1)} MB` : `${targetKb} KB`}
              <input
                type="range"
                min={50}
                max={3000}
                step={50}
                value={targetKb}
                onChange={(e) => setTargetKb(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>

            <button
              type="button"
              disabled={!scannedCanvas}
              onClick={handleAddToQueue}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>Add Page to Multi-Page PDF Queue ({pages.length})</span>
            </button>
          </div>
        </div>

        {/* Right Interactive 4-Corner Warp + Output */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Perspective Cropper & Result
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!scannedCanvas}
                  onClick={handleExportJpg}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Download className="h-4 w-4" /> Export JPG
                </button>

                <button
                  type="button"
                  disabled={!scannedCanvas && pages.length === 0}
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" /> Export PDF ({Math.max(1, pages.length)}p)
                </button>

                {scannedUrl ? (
                  <PrintPortal paperSize="A4" triggerLabel="Print A4">
                    <div>
                      {(pages.length > 0 ? pages : [{ id: 'cur', dataUrl: scannedUrl }]).map((p, idx, arr) => (
                        <div
                          key={p.id}
                          className={idx < arr.length - 1 ? 'print-page-break' : ''}
                          style={{
                            width: '210mm',
                            height: '297mm',
                            padding: '10mm',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#fff',
                          }}
                        >
                          <img
                            src={p.dataUrl}
                            alt={`Scanned page ${idx + 1}`}
                            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                          />
                        </div>
                      ))}
                    </div>
                  </PrintPortal>
                ) : null}
              </div>
            </div>

            {statusMsg ? (
              <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <Check className="h-4 w-4" /> {statusMsg}
              </p>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              {/* Interactive 4-corner selector */}
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
                <span className="mb-2 text-xs font-medium text-slate-500">
                  Drag 4 Corner Handles
                </span>
                {sourceCanvas && sourceUrl ? (
                  <div
                    onPointerMove={handleStagePointerMove}
                    onPointerUp={handleStagePointerUp}
                    className="relative inline-block select-none touch-none"
                  >
                    <img
                      ref={stageImgRef}
                      src={sourceUrl}
                      alt="Source document"
                      draggable={false}
                      className="block max-h-[380px] w-auto rounded"
                    />
                    <svg
                      viewBox={`0 0 ${sourceCanvas.width} ${sourceCanvas.height}`}
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <polygon
                        points={corners.map((c) => `${c.x},${c.y}`).join(' ')}
                        fill="rgba(79,70,229,0.16)"
                        stroke="#4f46e5"
                        strokeWidth={Math.max(3, sourceCanvas.width * 0.004)}
                      />
                    </svg>
                    {corners.map((pt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Corner handle ${idx + 1}`}
                        onPointerDown={handleCornerDown(idx)}
                        className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-indigo-600 shadow-md active:cursor-grabbing"
                        style={{
                          left: `${(pt.x / sourceCanvas.width) * 100}%`,
                          top: `${(pt.y / sourceCanvas.height) * 100}%`,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="py-24 text-xs text-slate-400">Upload a document photo</p>
                )}
              </div>

              {/* Warped & Filtered Preview */}
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
                <span className="mb-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Straightened & Enhanced Scan
                </span>
                {scannedUrl ? (
                  <img
                    src={scannedUrl}
                    alt="Scanned output"
                    className="max-h-[380px] w-auto rounded border border-slate-300 bg-white shadow-sm"
                  />
                ) : (
                  <p className="py-24 text-xs text-slate-400">Output renders live here</p>
                )}
              </div>
            </div>

            {pages.length > 0 ? (
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Multi-Page PDF Queue ({pages.length} page{pages.length > 1 ? 's' : ''})
                </p>
                <div className="flex flex-wrap gap-3">
                  {pages.map((p, idx) => (
                    <div
                      key={p.id}
                      className="relative rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <img src={p.dataUrl} alt={`Page ${idx + 1}`} className="h-20 w-16 rounded object-cover" />
                      <span className="mt-1 block text-center text-[10px] font-semibold text-slate-500">
                        Page {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPages((prev) => prev.filter((x) => x.id !== p.id))}
                        className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                        aria-label={`Remove page ${idx + 1}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
