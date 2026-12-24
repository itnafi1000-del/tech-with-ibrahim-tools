import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, CreditCard, Download, RotateCw, Sparkles, Trash2 } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { PrintPortal } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import { applySauvolaThreshold } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  imageDataToCanvas,
  loadImageFromFile,
} from '../image/image-utils';

const CR80_W_MM = 85.6;
const CR80_H_MM = 54.0;
const PX_PER_MM = 300 / 25.4;

export default function IdPrintStudio() {
  const [frontImg, setFrontImg] = useState<HTMLImageElement | null>(null);
  const [backImg, setBackImg] = useState<HTMLImageElement | null>(null);
  const [frontName, setFrontName] = useState<string>('');
  const [backName, setBackName] = useState<string>('');

  const [zoomMode, setZoomMode] = useState<'100' | '115'>('100');
  const [batchCount, setBatchCount] = useState<number>(1);
  const [tonerSaver, setTonerSaver] = useState<boolean>(false);
  const [tonerSensitivity, setTonerSensitivity] = useState<number>(0.18);
  const [cutMarks, setCutMarks] = useState<boolean>(true);
  const [rotateBack180, setRotateBack180] = useState<boolean>(false);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [printUrl, setPrintUrl] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const printImgRef = useRef<HTMLImageElement | null>(null);

  const handleReset = useCallback(() => {
    setFrontImg(null);
    setBackImg(null);
    setFrontName('');
    setBackName('');
    setPreviewUrl('');
    setPrintUrl('');
    setStatusMsg(null);
  }, []);

  usePrivacyWipe(handleReset);

  const cardScale = zoomMode === '115' ? 1.15 : 1.0;
  const cardWmm = Number((CR80_W_MM * cardScale).toFixed(2));
  const cardHmm = Number((CR80_H_MM * cardScale).toFixed(2));

  const renderCardCanvas = useCallback(
    (img: HTMLImageElement, targetW: number, targetH: number, rotate180: boolean): HTMLCanvasElement => {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return canvas;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);

      ctx.save();
      if (rotate180) {
        ctx.translate(targetW / 2, targetH / 2);
        ctx.rotate(Math.PI);
        ctx.translate(-targetW / 2, -targetH / 2);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);
      ctx.restore();

      if (tonerSaver) {
        const imgData = ctx.getImageData(0, 0, targetW, targetH);
        const filtered = applySauvolaThreshold(imgData, 17, tonerSensitivity);
        return imageDataToCanvas(filtered);
      }
      return canvas;
    },
    [tonerSaver, tonerSensitivity],
  );

  const renderA4Sheet = useCallback(
    (pxPerMm: number): HTMLCanvasElement => {
      const a4W = Math.round(210 * pxPerMm);
      const a4H = Math.round(297 * pxPerMm);
      const canvas = document.createElement('canvas');
      canvas.width = a4W;
      canvas.height = a4H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return canvas;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, a4W, a4H);

      const cw = Math.round(cardWmm * pxPerMm);
      const ch = Math.round(cardHmm * pxPerMm);
      const gapX = Math.round(10 * pxPerMm);
      const gapY = Math.round(10 * pxPerMm);
      const totalPairW = cw * 2 + gapX;
      const startX = Math.round((a4W - totalPairW) / 2);
      const startY = Math.round(14 * pxPerMm);

      const frontCanvas = frontImg ? renderCardCanvas(frontImg, cw, ch, false) : null;
      const backCanvas = backImg ? renderCardCanvas(backImg, cw, ch, rotateBack180) : null;

      const count = Math.min(4, Math.max(1, batchCount));

      for (let row = 0; row < count; row++) {
        const y = startY + row * (ch + gapY);
        if (y + ch > a4H - Math.round(6 * pxPerMm)) break;

        const positions = [
          { x: startX, imgCanvas: frontCanvas, label: `Card #${row + 1} Front` },
          { x: startX + cw + gapX, imgCanvas: backCanvas, label: `Card #${row + 1} Back` },
        ];

        for (const pos of positions) {
          if (pos.imgCanvas) {
            ctx.drawImage(pos.imgCanvas, pos.x, y, cw, ch);
          } else {
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(pos.x, y, cw, ch);
            ctx.fillStyle = '#94a3b8';
            ctx.font = `${Math.max(11, Math.round(3.5 * pxPerMm))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(pos.label, pos.x + cw / 2, y + ch / 2);
          }

          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = Math.max(1, pxPerMm * 0.14);
          ctx.strokeRect(pos.x, y, cw, ch);

          if (cutMarks) {
            const tick = Math.max(5, Math.round(2.5 * pxPerMm));
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = Math.max(1, pxPerMm * 0.18);
            ctx.beginPath();
            ctx.moveTo(pos.x - tick, y);
            ctx.lineTo(pos.x, y);
            ctx.lineTo(pos.x, y - tick);
            ctx.moveTo(pos.x + cw + tick, y);
            ctx.lineTo(pos.x + cw, y);
            ctx.lineTo(pos.x + cw, y - tick);
            ctx.moveTo(pos.x - tick, y + ch);
            ctx.lineTo(pos.x, y + ch);
            ctx.lineTo(pos.x, y + ch + tick);
            ctx.moveTo(pos.x + cw + tick, y + ch);
            ctx.lineTo(pos.x + cw, y + ch);
            ctx.lineTo(pos.x + cw, y + ch + tick);
            ctx.stroke();
          }
        }
      }

      return canvas;
    },
    [batchCount, cardWmm, cardHmm, frontImg, backImg, rotateBack180, cutMarks, renderCardCanvas],
  );

  useEffect(() => {
    const preview = renderA4Sheet(3.2);
    setPreviewUrl(preview.toDataURL('image/png'));
    const timer = window.setTimeout(() => {
      setPrintUrl(renderA4Sheet(PX_PER_MM).toDataURL('image/png'));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [renderA4Sheet]);

  const handleBeforePrint = useCallback(() => {
    const url = renderA4Sheet(PX_PER_MM).toDataURL('image/png');
    if (printImgRef.current) {
      printImgRef.current.src = url;
    }
    setPrintUrl(url);
  }, [renderA4Sheet]);

  const handleFrontFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    setFrontImg(img);
    setFrontName(files[0].name);
  };

  const handleBackFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    setBackImg(img);
    setBackName(files[0].name);
  };

  const handleSwapSides = () => {
    setFrontImg(backImg);
    setBackImg(frontImg);
    setFrontName(backName);
    setBackName(frontName);
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const sheetCanvas = renderA4Sheet(PX_PER_MM);
      const pngBlob = await canvasToBlob(sheetCanvas, 'image/png');
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

      const pdfDoc = await PDFDocument.create();
      // A4 in PDF points (1 mm = 72 / 25.4 pt)
      const ptW = (210 * 72) / 25.4;
      const ptH = (297 * 72) / 25.4;
      const page = pdfDoc.addPage([ptW, ptH]);
      const embedded = await pdfDoc.embedPng(pngBytes);
      page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });

      const pdfBytes = await pdfDoc.save();
      downloadBlob(
        new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
        `id-print-studio-a4-${zoomMode}pct.pdf`,
      );
      setStatusMsg('Exported print-ready A4 PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Upload Front & Back ID Sides
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwapSides}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Swap
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              Front Side {frontName ? `(${frontName})` : ''}
            </p>
            <UniversalUploader
              accept="image/*"
              multiple={false}
              enableCamera
              label="Upload ID Front"
              hint="NID / Smart Card / License front image"
              onFiles={handleFrontFiles}
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              Back Side {backName ? `(${backName})` : ''}
            </p>
            <UniversalUploader
              accept="image/*"
              multiple={false}
              enableCamera
              label="Upload ID Back"
              hint="NID / Smart Card / License back image"
              onFiles={handleBackFiles}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <CreditCard className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Alignment, Batching & Toner-Saver</span>
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setZoomMode('100')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                zoomMode === '100'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Exact CR80 (85.6×54mm)
            </button>
            <button
              type="button"
              onClick={() => setZoomMode('115')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                zoomMode === '115'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              115% Zoom (98.4×62.1mm)
            </button>
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Batch Cards Per A4 Sheet: {batchCount} {batchCount === 1 ? 'card' : 'cards'} ({batchCount * 2} faces)
            <input
              type="range"
              min={1}
              max={4}
              step={1}
              value={batchCount}
              onChange={(e) => setBatchCount(Number(e.target.value))}
              className="mt-1.5 w-full accent-indigo-600"
            />
          </label>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <label className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Toner-Saver High-Contrast B&W Filter
              </span>
              <input
                type="checkbox"
                checked={tonerSaver}
                onChange={(e) => setTonerSaver(e.target.checked)}
                className="h-4 w-4 rounded text-indigo-600"
              />
            </label>

            {tonerSaver ? (
              <label className="block text-xs text-slate-600 dark:text-slate-400">
                Threshold Sensitivity (k={tonerSensitivity.toFixed(2)})
                <input
                  type="range"
                  min={0.05}
                  max={0.45}
                  step={0.01}
                  value={tonerSensitivity}
                  onChange={(e) => setTonerSensitivity(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={cutMarks}
                onChange={(e) => setCutMarks(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <span>Show corner cut marks</span>
            </label>

            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={rotateBack180}
                onChange={(e) => setRotateBack180(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <span className="inline-flex items-center gap-1">
                <RotateCw className="h-3.5 w-3.5" /> Rotate Back 180°
              </span>
            </label>
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                A4 Print Sheet Preview ({cardWmm} × {cardHmm} mm per face)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Front and back aligned horizontally for single-pass A4 printing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Download className="h-4 w-4" />
                <span>{exporting ? 'Generating PDF...' : 'Download A4 PDF'}</span>
              </button>

              <PrintPortal
                paperSize="A4"
                triggerLabel="Print A4 Sheet"
                onBeforePrint={handleBeforePrint}
              >
                <div style={{ width: '210mm', height: '297mm', background: '#fff' }}>
                  {printUrl || previewUrl ? (
                    <img
                      ref={printImgRef}
                      src={printUrl || previewUrl}
                      alt="ID Card A4 Sheet"
                      style={{ width: '210mm', height: '297mm', display: 'block' }}
                    />
                  ) : null}
                </div>
              </PrintPortal>
            </div>
          </div>

          {statusMsg ? (
            <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              {statusMsg}
            </p>
          ) : null}

          <div className="mt-4 flex items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="A4 ID Print Preview"
                className="max-h-[540px] w-auto rounded border border-slate-300 bg-white shadow-md dark:border-slate-700"
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
