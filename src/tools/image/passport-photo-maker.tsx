import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Globe2, Sparkles, Trash2 } from 'lucide-react';
import { PrintPortal, type PaperSize } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import { chromaEdgeRemoveBg } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  drawFormalOutfitOnCanvas,
  FORMAL_OUTFITS,
  type FormalOutfitId,
} from '../studio/formal-overlays';
import {
  canvasToBlob,
  downloadBlob,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

interface CountryPreset {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
  defaultBg: string;
}

const COUNTRY_PRESETS: CountryPreset[] = [
  { id: 'bd', label: 'Bangladesh (45 × 55 mm)', widthMm: 45, heightMm: 55, defaultBg: '#ffffff' },
  { id: 'eu', label: 'European Union / Schengen (35 × 45 mm)', widthMm: 35, heightMm: 45, defaultBg: '#f1f5f9' },
  { id: 'us', label: 'United States Visa / Passport (2×2" / 50.8 × 50.8 mm)', widthMm: 50.8, heightMm: 50.8, defaultBg: '#ffffff' },
  { id: 'in', label: 'India Visa / Passport (35 × 45 mm)', widthMm: 35, heightMm: 45, defaultBg: '#ffffff' },
  { id: 'pk', label: 'Pakistan (35 × 45 mm)', widthMm: 35, heightMm: 45, defaultBg: '#dbeafe' },
  { id: 'jp', label: 'Japan (35 × 45 mm)', widthMm: 35, heightMm: 45, defaultBg: '#ffffff' },
  { id: 'cn', label: 'China (33 × 48 mm)', widthMm: 33, heightMm: 48, defaultBg: '#ffffff' },
  { id: 'gen', label: 'General Square (50 × 50 mm)', widthMm: 50, heightMm: 50, defaultBg: '#ffffff' },
];

const BG_SWATCHES = [
  { label: 'Pure White', color: '#ffffff' },
  { label: 'Studio Sky Blue', color: '#bae6fd' },
  { label: 'Passport Soft Blue', color: '#dbeafe' },
  { label: 'Light Neutral Gray', color: '#f1f5f9' },
  { label: 'Royal Blue', color: '#2563eb' },
];

const PX_PER_MM_300DPI = 300 / 25.4;

export default function PassportPhotoMaker() {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [presetId, setPresetId] = useState<string>('bd');
  const [replaceBg, setReplaceBg] = useState<boolean>(false);
  const [bgTolerance, setBgTolerance] = useState<number>(38);
  const [bgFeather, setBgFeather] = useState<number>(16);
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [outfitId, setOutfitId] = useState<FormalOutfitId>('none');
  const [outfitY, setOutfitY] = useState<number>(0.64);
  const [outfitScale, setOutfitScale] = useState<number>(0.96);

  const [zoom, setZoom] = useState<number>(1.05);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [sheetSize, setSheetSize] = useState<'4R' | 'A4'>('4R');

  const [singlePreviewUrl, setSinglePreviewUrl] = useState<string>('');
  const [sheetPreviewUrl, setSheetPreviewUrl] = useState<string>('');
  const [printSheetUrl, setPrintSheetUrl] = useState<string>('');
  const printImgRef = useRef<HTMLImageElement | null>(null);

  const preset = useMemo(
    () => COUNTRY_PRESETS.find((p) => p.id === presetId) ?? COUNTRY_PRESETS[0],
    [presetId],
  );

  const handleReset = useCallback(() => {
    setSourceImg(null);
    setSinglePreviewUrl('');
    setSheetPreviewUrl('');
    setPrintSheetUrl('');
    setOutfitId('none');
    setReplaceBg(false);
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    setSourceImg(img);
  };

  const renderSingleCanvas = useCallback(
    (pxPerMm: number): HTMLCanvasElement | null => {
      if (!sourceImg) return null;
      const w = Math.max(80, Math.round(preset.widthMm * pxPerMm));
      const h = Math.max(80, Math.round(preset.heightMm * pxPerMm));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);

      // Prepare foreground canvas (either raw or background-removed)
      let fgSource: HTMLImageElement | HTMLCanvasElement = sourceImg;
      if (replaceBg) {
        const rawCanvas = imageToCanvas(sourceImg, 900);
        const rawCtx = rawCanvas.getContext('2d');
        if (rawCtx) {
          const data = rawCtx.getImageData(0, 0, rawCanvas.width, rawCanvas.height);
          const matte = chromaEdgeRemoveBg(data, {
            tolerance: bgTolerance,
            feather: bgFeather,
          });
          rawCtx.putImageData(matte, 0, 0);
          fgSource = rawCanvas;
        }
      }

      const srcW = fgSource instanceof HTMLImageElement ? fgSource.naturalWidth : fgSource.width;
      const srcH = fgSource instanceof HTMLImageElement ? fgSource.naturalHeight : fgSource.height;
      const baseScale = Math.max(w / srcW, h / srcH) * zoom;
      const dw = srcW * baseScale;
      const dh = srcH * baseScale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2 + (offsetY / 100) * h;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(fgSource, dx, dy, dw, dh);

      if (outfitId !== 'none') {
        const ow = w * outfitScale;
        drawFormalOutfitOnCanvas(ctx, outfitId, w / 2, h * outfitY, ow, ow * 0.6);
      }

      return canvas;
    },
    [sourceImg, preset, bgColor, replaceBg, bgTolerance, bgFeather, zoom, offsetY, outfitId, outfitY, outfitScale],
  );

  const renderSheetCanvas = useCallback(
    (singleCanvas: HTMLCanvasElement | null, pxPerMm: number): HTMLCanvasElement | null => {
      if (!singleCanvas) return null;
      const sheetWmm = sheetSize === '4R' ? 101.6 : 210;
      const sheetHmm = sheetSize === '4R' ? 152.4 : 297;
      const sw = Math.round(sheetWmm * pxPerMm);
      const sh = Math.round(sheetHmm * pxPerMm);

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sw, sh);

      const tileW = Math.round(preset.widthMm * pxPerMm);
      const tileH = Math.round(preset.heightMm * pxPerMm);
      const gap = Math.round(3 * pxPerMm);
      const margin = Math.round(4 * pxPerMm);

      const cols = Math.max(1, Math.floor((sw - margin * 2 + gap) / (tileW + gap)));
      const rows = Math.max(1, Math.floor((sh - margin * 2 + gap) / (tileH + gap)));
      const gridW = cols * tileW + (cols - 1) * gap;
      const startX = Math.round((sw - gridW) / 2);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = startX + c * (tileW + gap);
          const y = margin + r * (tileH + gap);
          ctx.drawImage(singleCanvas, x, y, tileW, tileH);
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = Math.max(1, pxPerMm * 0.12);
          ctx.strokeRect(x, y, tileW, tileH);
        }
      }

      return canvas;
    },
    [sheetSize, preset],
  );

  useEffect(() => {
    const single = renderSingleCanvas(5.5);
    if (!single) {
      setSinglePreviewUrl('');
      setSheetPreviewUrl('');
      setPrintSheetUrl('');
      return;
    }
    setSinglePreviewUrl(single.toDataURL('image/png'));
    const sheet = renderSheetCanvas(single, 4.0);
    if (sheet) {
      setSheetPreviewUrl(sheet.toDataURL('image/png'));
    }
    const timer = window.setTimeout(() => {
      const hiSingle = renderSingleCanvas(PX_PER_MM_300DPI);
      const hiSheet = renderSheetCanvas(hiSingle, PX_PER_MM_300DPI);
      if (hiSheet) {
        setPrintSheetUrl(hiSheet.toDataURL('image/png'));
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [renderSingleCanvas, renderSheetCanvas]);

  const handleBeforePrint = useCallback(() => {
    const hiSingle = renderSingleCanvas(PX_PER_MM_300DPI);
    const hiSheet = renderSheetCanvas(hiSingle, PX_PER_MM_300DPI);
    if (hiSheet) {
      const url = hiSheet.toDataURL('image/png');
      if (printImgRef.current) {
        printImgRef.current.src = url;
      }
      setPrintSheetUrl(url);
    }
  }, [renderSingleCanvas, renderSheetCanvas]);

  const handleDownloadSingle = async () => {
    const c = renderSingleCanvas(PX_PER_MM_300DPI);
    if (!c) return;
    const blob = await canvasToBlob(c, 'image/jpeg', 0.95);
    downloadBlob(blob, `passport-${preset.id}-${preset.widthMm}x${preset.heightMm}mm.jpg`);
  };

  const handleDownloadSheet = async () => {
    const single = renderSingleCanvas(PX_PER_MM_300DPI);
    const sheet = renderSheetCanvas(single, PX_PER_MM_300DPI);
    if (!sheet) return;
    const blob = await canvasToBlob(sheet, 'image/png');
    downloadBlob(blob, `passport-sheet-${preset.id}-${sheetSize.toLowerCase()}.png`);
  };

  const portalPaper: PaperSize = sheetSize;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Portrait Photo & Country Size
            </h2>
            {sourceImg ? (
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
            label="Upload Portrait Photo"
            hint="Supports drag & drop, Ctrl+V, or webcam"
            onFiles={handleFiles}
          />

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-indigo-500" /> Country Standard (8 Presets)
            </span>
            <select
              value={presetId}
              onChange={(e) => {
                const next = COUNTRY_PRESETS.find((p) => p.id === e.target.value);
                setPresetId(e.target.value);
                if (next) setBgColor(next.defaultBg);
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {COUNTRY_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Background Replacement & Formal Attire</span>
          </h2>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200">
            <span>Auto-Remove & Replace Backdrop</span>
            <input
              type="checkbox"
              checked={replaceBg}
              onChange={(e) => setReplaceBg(e.target.checked)}
              className="h-4 w-4 rounded text-indigo-600"
            />
          </label>

          {replaceBg ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-slate-600 dark:text-slate-400">
                Color Tolerance: {bgTolerance}
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={bgTolerance}
                  onChange={(e) => setBgTolerance(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600 dark:text-slate-400">
                Edge Feather: {bgFeather}
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={bgFeather}
                  onChange={(e) => setBgFeather(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Background Color
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {BG_SWATCHES.map((s) => (
                <button
                  key={s.color}
                  type="button"
                  title={s.label}
                  onClick={() => setBgColor(s.color)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    bgColor.toLowerCase() === s.color.toLowerCase()
                      ? 'border-indigo-600 scale-110'
                      : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: s.color }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom background color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="h-7 w-9 cursor-pointer rounded border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Zoom: {Math.round(zoom * 100)}%
              <input
                type="range"
                min={0.6}
                max={2.4}
                step={0.02}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Vertical Align: {offsetY}%
              <input
                type="range"
                min={-35}
                max={35}
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Formal Suit / Tie Overlay
            <select
              value={outfitId}
              onChange={(e) => setOutfitId(e.target.value as FormalOutfitId)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {FORMAL_OUTFITS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          {outfitId !== 'none' ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-slate-600 dark:text-slate-400">
                Collar Height: {Math.round(outfitY * 100)}%
                <input
                  type="range"
                  min={0.42}
                  max={0.85}
                  step={0.01}
                  value={outfitY}
                  onChange={(e) => setOutfitY(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600 dark:text-slate-400">
                Shoulder Width: {Math.round(outfitScale * 100)}%
                <input
                  type="range"
                  min={0.65}
                  max={1.35}
                  step={0.02}
                  value={outfitScale}
                  onChange={(e) => setOutfitScale(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
            </div>
          ) : null}
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select
                aria-label="Printable sheet size"
                value={sheetSize}
                onChange={(e) => setSheetSize(e.target.value as '4R' | 'A4')}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="4R">4R Print Sheet</option>
                <option value="A4">A4 Print Sheet</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!sourceImg}
                onClick={handleDownloadSingle}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Single Photo</span>
              </button>

              <button
                type="button"
                disabled={!sourceImg}
                onClick={handleDownloadSheet}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Sheet PNG</span>
              </button>

              {sourceImg ? (
                <PrintPortal
                  paperSize={portalPaper}
                  triggerLabel={`Print ${sheetSize}`}
                  onBeforePrint={handleBeforePrint}
                >
                  <div
                    style={{
                      width: sheetSize === '4R' ? '101.6mm' : '210mm',
                      height: sheetSize === '4R' ? '152.4mm' : '297mm',
                      background: '#fff',
                    }}
                  >
                    <img
                      ref={printImgRef}
                      src={printSheetUrl || sheetPreviewUrl}
                      alt="Passport photo print sheet"
                      style={{ width: '100%', height: '100%', display: 'block' }}
                    />
                  </div>
                </PrintPortal>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-12">
            <div className="md:col-span-4 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <span className="mb-2 text-xs font-medium text-slate-500">
                Single ({preset.widthMm}×{preset.heightMm}mm)
              </span>
              {singlePreviewUrl ? (
                <img
                  src={singlePreviewUrl}
                  alt="Single passport preview"
                  className="max-h-60 w-auto rounded border border-slate-300 shadow-sm"
                />
              ) : (
                <p className="text-center text-xs text-slate-400">Upload portrait photo</p>
              )}
            </div>

            <div className="md:col-span-8 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
              <span className="mb-2 text-xs font-medium text-slate-500">
                {sheetSize} Printable Sheet Preview
              </span>
              {sheetPreviewUrl ? (
                <img
                  src={sheetPreviewUrl}
                  alt="Passport sheet preview"
                  className="max-h-[420px] w-auto rounded border border-slate-300 bg-white shadow-md"
                />
              ) : (
                <p className="text-center text-xs text-slate-400">Sheet layout renders here</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
