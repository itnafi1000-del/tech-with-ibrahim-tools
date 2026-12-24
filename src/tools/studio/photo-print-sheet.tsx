import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Move, RefreshCw, Scissors, Sliders, Sparkles, Trash2 } from 'lucide-react';
import { PrintPortal, type PaperSize } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import { applyPhotoAdjustments } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
} from '../image/image-utils';
import {
  buildOutfitSvgMarkup,
  drawFormalOutfitOnCanvas,
  FORMAL_OUTFITS,
  type FormalOutfitId,
} from './formal-overlays';

type SheetFormat = '4R' | '5R' | 'A4';
type PassportPreset = '45x55' | '35x45';

interface SheetSpec {
  id: SheetFormat;
  label: string;
  widthMm: number;
  heightMm: number;
  defaultPassportCount: number;
  defaultStampCount: number;
}

const SHEET_SPECS: Record<SheetFormat, SheetSpec> = {
  '4R': {
    id: '4R',
    label: '4R Photo Paper (4" × 6" / 101.6 × 152.4 mm)',
    widthMm: 101.6,
    heightMm: 152.4,
    defaultPassportCount: 4,
    defaultStampCount: 6,
  },
  '5R': {
    id: '5R',
    label: '5R Photo Paper (5" × 7" / 127 × 177.8 mm)',
    widthMm: 127,
    heightMm: 177.8,
    defaultPassportCount: 6,
    defaultStampCount: 8,
  },
  A4: {
    id: 'A4',
    label: 'A4 Photo Sheet (210 × 297 mm)',
    widthMm: 210,
    heightMm: 297,
    defaultPassportCount: 16,
    defaultStampCount: 20,
  },
};

const PASSPORT_SIZES: Record<PassportPreset, { label: string; wMm: number; hMm: number }> = {
  '45x55': { label: 'BD Passport (45 × 55 mm)', wMm: 45, hMm: 55 },
  '35x45': { label: 'Standard / EU (35 × 45 mm)', wMm: 35, hMm: 45 },
};

const STAMP_SIZE = { wMm: 20, hMm: 25 };
const DPI_300_PX_PER_MM = 300 / 25.4;

interface PlacedTile {
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  kind: 'passport' | 'stamp';
}

function packMixedGrid(
  sheetW: number,
  sheetH: number,
  marginMm: number,
  gapMm: number,
  passportW: number,
  passportH: number,
  passportCount: number,
  stampCount: number,
): PlacedTile[] {
  const tiles: PlacedTile[] = [];
  let cursorX = marginMm;
  let cursorY = marginMm;
  let rowMaxH = 0;

  const placeItem = (wMm: number, hMm: number, kind: 'passport' | 'stamp'): boolean => {
    if (cursorX + wMm > sheetW - marginMm + 0.01) {
      cursorX = marginMm;
      cursorY += rowMaxH + gapMm;
      rowMaxH = 0;
    }
    if (cursorY + hMm > sheetH - marginMm + 0.01) {
      return false;
    }
    tiles.push({ xMm: cursorX, yMm: cursorY, wMm, hMm, kind });
    cursorX += wMm + gapMm;
    rowMaxH = Math.max(rowMaxH, hMm);
    return true;
  };

  for (let i = 0; i < passportCount; i++) {
    if (!placeItem(passportW, passportH, 'passport')) break;
  }
  if (passportCount > 0 && stampCount > 0 && cursorX > marginMm) {
    // Move stamps cleanly to next row if remaining width is awkward, or continue inline if fits
    if (cursorX + STAMP_SIZE.wMm > sheetW - marginMm) {
      cursorX = marginMm;
      cursorY += rowMaxH + gapMm;
      rowMaxH = 0;
    }
  }
  for (let i = 0; i < stampCount; i++) {
    if (!placeItem(STAMP_SIZE.wMm, STAMP_SIZE.hMm, 'stamp')) break;
  }

  return tiles;
}

export default function PhotoPrintSheet() {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [sheetFormat, setSheetFormat] = useState<SheetFormat>('4R');
  const [landscape, setLandscape] = useState<boolean>(false);
  const [passportPreset, setPassportPreset] = useState<PassportPreset>('45x55');
  const [passportCount, setPassportCount] = useState<number>(4);
  const [stampCount, setStampCount] = useState<number>(6);
  const [gapMm, setGapMm] = useState<number>(2.5);
  const [marginMm, setMarginMm] = useState<number>(4);
  const [cutGuides, setCutGuides] = useState<boolean>(true);
  const [bgColor, setBgColor] = useState<string>('#ffffff');

  // Portrait framing & tone
  const [photoZoom, setPhotoZoom] = useState<number>(1.05);
  const [photoOffsetX, setPhotoOffsetX] = useState<number>(0);
  const [photoOffsetY, setPhotoOffsetY] = useState<number>(0);
  const [brightness, setBrightness] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(0);

  // Formal outfit overlay (draggable & scalable on portrait preview)
  const [outfitId, setOutfitId] = useState<FormalOutfitId>('none');
  const [outfitXRatio, setOutfitXRatio] = useState<number>(0.5);
  const [outfitYRatio, setOutfitYRatio] = useState<number>(0.62);
  const [outfitScale, setOutfitScale] = useState<number>(0.96);

  const [sheetPreviewUrl, setSheetPreviewUrl] = useState<string>('');
  const [printSheetUrl, setPrintSheetUrl] = useState<string>('');
  const [portraitPreviewUrl, setPortraitPreviewUrl] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const printImgRef = useRef<HTMLImageElement | null>(null);
  const dragModeRef = useRef<'outfit' | 'photo' | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number }>({
    x: 0,
    y: 0,
    ox: 0,
    oy: 0,
  });

  const handleReset = useCallback(() => {
    setSourceImg(null);
    setFileName('');
    setSheetPreviewUrl('');
    setPrintSheetUrl('');
    setPortraitPreviewUrl('');
    setPhotoZoom(1.05);
    setPhotoOffsetX(0);
    setPhotoOffsetY(0);
    setBrightness(0);
    setContrast(0);
    setOutfitId('none');
    setStatusMsg(null);
  }, []);

  usePrivacyWipe(handleReset);

  const sheetDims = useMemo(() => {
    const spec = SHEET_SPECS[sheetFormat];
    return landscape
      ? { w: spec.heightMm, h: spec.widthMm }
      : { w: spec.widthMm, h: spec.heightMm };
  }, [sheetFormat, landscape]);

  const passportDims = PASSPORT_SIZES[passportPreset];

  const tiles = useMemo(
    () =>
      packMixedGrid(
        sheetDims.w,
        sheetDims.h,
        marginMm,
        gapMm,
        passportDims.wMm,
        passportDims.hMm,
        passportCount,
        stampCount,
      ),
    [sheetDims, marginMm, gapMm, passportDims, passportCount, stampCount],
  );

  // Render single master portrait canvas (high-res 540x660 or proportional)
  const renderMasterPortraitCanvas = useCallback(
    (wPx: number, hPx: number): HTMLCanvasElement | null => {
      if (!sourceImg) return null;
      const canvas = document.createElement('canvas');
      canvas.width = wPx;
      canvas.height = hPx;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, wPx, hPx);

      const srcW = sourceImg.naturalWidth || sourceImg.width;
      const srcH = sourceImg.naturalHeight || sourceImg.height;
      const baseScale = Math.max(wPx / srcW, hPx / srcH);
      const drawW = srcW * baseScale * photoZoom;
      const drawH = srcH * baseScale * photoZoom;
      const drawX = (wPx - drawW) / 2 + (photoOffsetX / 100) * wPx;
      const drawY = (hPx - drawH) / 2 + (photoOffsetY / 100) * hPx;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sourceImg, drawX, drawY, drawW, drawH);

      if (brightness !== 0 || contrast !== 0) {
        const imgData = ctx.getImageData(0, 0, wPx, hPx);
        const adjusted = applyPhotoAdjustments(imgData, { brightness, contrast });
        ctx.putImageData(adjusted, 0, 0);
      }

      if (outfitId !== 'none') {
        const outfitW = wPx * outfitScale;
        const outfitH = outfitW * 0.6;
        drawFormalOutfitOnCanvas(
          ctx,
          outfitId,
          wPx * outfitXRatio,
          hPx * outfitYRatio,
          outfitW,
          outfitH,
        );
      }

      return canvas;
    },
    [
      sourceImg,
      bgColor,
      photoZoom,
      photoOffsetX,
      photoOffsetY,
      brightness,
      contrast,
      outfitId,
      outfitXRatio,
      outfitYRatio,
      outfitScale,
    ],
  );

  // Render full 300-DPI sheet canvas (or scaled preview)
  const renderSheetCanvas = useCallback(
    (pxPerMm: number): HTMLCanvasElement | null => {
      const wPx = Math.round(sheetDims.w * pxPerMm);
      const hPx = Math.round(sheetDims.h * pxPerMm);
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = wPx;
      sheetCanvas.height = hPx;
      const ctx = sheetCanvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, wPx, hPx);

      const masterW = Math.max(120, Math.round(passportDims.wMm * pxPerMm));
      const masterH = Math.max(140, Math.round(passportDims.hMm * pxPerMm));
      const masterPortrait = renderMasterPortraitCanvas(masterW, masterH);

      for (const tile of tiles) {
        const tx = Math.round(tile.xMm * pxPerMm);
        const ty = Math.round(tile.yMm * pxPerMm);
        const tw = Math.round(tile.wMm * pxPerMm);
        const th = Math.round(tile.hMm * pxPerMm);

        if (masterPortrait) {
          ctx.drawImage(masterPortrait, tx, ty, tw, th);
        } else {
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(tx, ty, tw, th);
        }

        // Clean border & cut guides
        ctx.save();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = Math.max(1, pxPerMm * 0.12);
        ctx.strokeRect(tx, ty, tw, th);

        if (cutGuides) {
          const tick = Math.max(4, pxPerMm * 1.4);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = Math.max(1, pxPerMm * 0.15);
          ctx.beginPath();
          // Top-left crop tick
          ctx.moveTo(tx - tick, ty);
          ctx.lineTo(tx, ty);
          ctx.lineTo(tx, ty - tick);
          // Top-right crop tick
          ctx.moveTo(tx + tw + tick, ty);
          ctx.lineTo(tx + tw, ty);
          ctx.lineTo(tx + tw, ty - tick);
          // Bottom-left crop tick
          ctx.moveTo(tx - tick, ty + th);
          ctx.lineTo(tx, ty + th);
          ctx.lineTo(tx, ty + th + tick);
          // Bottom-right crop tick
          ctx.moveTo(tx + tw + tick, ty + th);
          ctx.lineTo(tx + tw, ty + th);
          ctx.lineTo(tx + tw, ty + th + tick);
          ctx.stroke();
        }
        ctx.restore();
      }

      return sheetCanvas;
    },
    [sheetDims, passportDims, renderMasterPortraitCanvas, tiles, cutGuides],
  );

  useEffect(() => {
    const portraitCanvas = renderMasterPortraitCanvas(360, Math.round(360 * (passportDims.hMm / passportDims.wMm)));
    if (portraitCanvas) {
      setPortraitPreviewUrl(portraitCanvas.toDataURL('image/png'));
    } else {
      setPortraitPreviewUrl('');
    }
    const previewSheet = renderSheetCanvas(4.5);
    if (previewSheet) {
      setSheetPreviewUrl(previewSheet.toDataURL('image/png'));
    }
    const timer = window.setTimeout(() => {
      const hiRes = renderSheetCanvas(DPI_300_PX_PER_MM);
      if (hiRes) {
        setPrintSheetUrl(hiRes.toDataURL('image/png'));
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [renderMasterPortraitCanvas, renderSheetCanvas, passportDims]);

  const handleBeforePrint = useCallback(() => {
    const hiRes = renderSheetCanvas(DPI_300_PX_PER_MM);
    if (hiRes) {
      const url = hiRes.toDataURL('image/png');
      if (printImgRef.current) {
        printImgRef.current.src = url;
      }
      setPrintSheetUrl(url);
    }
  }, [renderSheetCanvas]);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    try {
      const img = await loadImageFromFile(files[0]);
      setSourceImg(img);
      setFileName(files[0].name);
      setStatusMsg(`Loaded "${files[0].name}" (${img.naturalWidth}×${img.naturalHeight}px).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to load photo.');
    }
  };

  const handleDownload300Dpi = async () => {
    const canvas = renderSheetCanvas(DPI_300_PX_PER_MM);
    if (!canvas) return;
    const blob = await canvasToBlob(canvas, 'image/png');
    downloadBlob(blob, `photo-sheet-${sheetFormat.toLowerCase()}-300dpi.png`);
    setStatusMsg(
      `Exported 300-DPI PNG (${canvas.width}×${canvas.height}px) for ${sheetFormat} printing.`,
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, mode: 'outfit' | 'photo') => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragModeRef.current = mode;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: mode === 'outfit' ? outfitXRatio : photoOffsetX,
      oy: mode === 'outfit' ? outfitYRatio : photoOffsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragModeRef.current || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    if (dragModeRef.current === 'outfit') {
      setOutfitXRatio(Math.min(0.95, Math.max(0.05, dragStartRef.current.ox + dx / rect.width)));
      setOutfitYRatio(Math.min(0.95, Math.max(0.15, dragStartRef.current.oy + dy / rect.height)));
    } else {
      setPhotoOffsetX(Math.min(60, Math.max(-60, dragStartRef.current.ox + (dx / rect.width) * 100)));
      setPhotoOffsetY(Math.min(60, Math.max(-60, dragStartRef.current.oy + (dy / rect.height) * 100)));
    }
  };

  const handlePointerUp = () => {
    dragModeRef.current = null;
  };

  const activeOutfitSpec = FORMAL_OUTFITS.find((o) => o.id === outfitId);
  const outfitSvgDataUrl = useMemo(() => {
    if (!activeOutfitSpec || activeOutfitSpec.id === 'none') return '';
    return `data:image/svg+xml;utf8,${encodeURIComponent(buildOutfitSvgMarkup(activeOutfitSpec))}`;
  }, [activeOutfitSpec]);

  const portalPaperSize: PaperSize = sheetFormat;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Customer Portrait Upload
            </h2>
            <UniversalUploader
              accept="image/*"
              multiple={false}
              enableCamera
              label="Drop portrait photo, paste (Ctrl+V), or capture via webcam"
              hint="Processed 100% locally in memory — Alt+W wipes immediately"
              onFiles={handleFiles}
              className="mt-3"
            />
            {fileName ? (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                <span className="truncate font-medium">{fileName}</span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Scissors className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>2. Sheet & Mixed Grid Layout</span>
            </h2>

            <div className="grid grid-cols-3 gap-2">
              {(['4R', '5R', 'A4'] as SheetFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setSheetFormat(fmt);
                    setPassportCount(SHEET_SPECS[fmt].defaultPassportCount);
                    setStampCount(SHEET_SPECS[fmt].defaultStampCount);
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    sheetFormat === fmt
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {fmt} Sheet
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Passport Size Preset
                <select
                  value={passportPreset}
                  onChange={(e) => setPassportPreset(e.target.value as PassportPreset)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="45x55">{PASSPORT_SIZES['45x55'].label}</option>
                  <option value="35x45">{PASSPORT_SIZES['35x45'].label}</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Orientation
                <select
                  value={landscape ? 'landscape' : 'portrait'}
                  onChange={(e) => setLandscape(e.target.value === 'landscape')}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="portrait">Portrait ({SHEET_SPECS[sheetFormat].widthMm}×{SHEET_SPECS[sheetFormat].heightMm} mm)</option>
                  <option value="landscape">Landscape ({SHEET_SPECS[sheetFormat].heightMm}×{SHEET_SPECS[sheetFormat].widthMm} mm)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Passport Photos ({passportDims.wMm}×{passportDims.hMm}mm)
                <input
                  type="number"
                  min={0}
                  max={48}
                  value={passportCount}
                  onChange={(e) => setPassportCount(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Stamp Photos (20×25mm)
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={stampCount}
                  onChange={(e) => setStampCount(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Spacing Gap: {gapMm} mm
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={gapMm}
                  onChange={(e) => setGapMm(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Sheet Margin: {marginMm} mm
                <input
                  type="range"
                  min={2}
                  max={15}
                  step={1}
                  value={marginMm}
                  onChange={(e) => setMarginMm(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={cutGuides}
                  onChange={(e) => setCutGuides(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Print scissor cut marks</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>Fill BG:</span>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-6 w-8 cursor-pointer rounded border border-slate-300"
                />
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Sliders className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>3. Photo Tone & Formal Suit Overlay</span>
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Zoom: {Math.round(photoZoom * 100)}%
                <input
                  type="range"
                  min={0.6}
                  max={2.4}
                  step={0.02}
                  value={photoZoom}
                  onChange={(e) => setPhotoZoom(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Brightness: {brightness > 0 ? `+${brightness}` : brightness}
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Contrast: {contrast > 0 ? `+${contrast}` : contrast}
                <input
                  type="range"
                  min={-50}
                  max={60}
                  step={1}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Formal Outfit Vector
                <select
                  value={outfitId}
                  onChange={(e) => setOutfitId(e.target.value as FormalOutfitId)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {FORMAL_OUTFITS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {outfitId !== 'none' ? (
              <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/30">
                <div className="flex items-center justify-between text-xs font-medium text-indigo-900 dark:text-indigo-200">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    Outfit Scale: {Math.round(outfitScale * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOutfitXRatio(0.5);
                      setOutfitYRatio(0.62);
                      setOutfitScale(0.96);
                    }}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reset Outfit
                  </button>
                </div>
                <input
                  type="range"
                  min={0.55}
                  max={1.45}
                  step={0.02}
                  value={outfitScale}
                  onChange={(e) => setOutfitScale(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                  Drag the suit directly on the portrait preview below to align with the neck and shoulders.
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Live Studio Preview */}
        <div className="space-y-5 lg:col-span-7">
          {/* Interactive Portrait Alignment Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Portrait & Outfit Alignment Editor
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Drag photo to pan; drag suit vector overlay to align collar.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload300Dpi}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Download className="h-4 w-4" />
                  <span>Download 300-DPI PNG</span>
                </button>

                <PrintPortal
                  paperSize={portalPaperSize}
                  triggerLabel={`Print ${sheetFormat} Sheet`}
                  onBeforePrint={handleBeforePrint}
                >
                  <div
                    style={{
                      width: `${sheetDims.w}mm`,
                      height: `${sheetDims.h}mm`,
                      background: '#ffffff',
                      overflow: 'hidden',
                    }}
                  >
                    {printSheetUrl || sheetPreviewUrl ? (
                      <img
                        ref={printImgRef}
                        src={printSheetUrl || sheetPreviewUrl}
                        alt="Photo Print Sheet"
                        style={{
                          width: `${sheetDims.w}mm`,
                          height: `${sheetDims.h}mm`,
                          display: 'block',
                        }}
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

            <div className="mt-4 grid gap-5 md:grid-cols-12">
              {/* Interactive Master Frame */}
              <div className="md:col-span-4 flex flex-col items-center">
                <span className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Interactive Portrait ({passportDims.wMm}×{passportDims.hMm}mm)
                </span>
                <div
                  ref={previewRef}
                  onPointerDown={(e) => handlePointerDown(e, 'photo')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="relative w-44 cursor-move select-none overflow-hidden rounded-xl border-2 border-indigo-300 bg-slate-100 shadow-inner dark:border-indigo-700 dark:bg-slate-800"
                  style={{ aspectRatio: `${passportDims.wMm} / ${passportDims.hMm}` }}
                >
                  {portraitPreviewUrl ? (
                    <img
                      src={portraitPreviewUrl}
                      alt="Master portrait"
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-xs text-slate-400">
                      Upload a photo to preview
                    </div>
                  )}

                  {outfitSvgDataUrl ? (
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'outfit')}
                      title="Drag to position formal outfit"
                      className="absolute cursor-grab active:cursor-grabbing ring-1 ring-indigo-400/70"
                      style={{
                        left: `${outfitXRatio * 100}%`,
                        top: `${outfitYRatio * 100}%`,
                        width: `${outfitScale * 100}%`,
                        transform: 'translate(-50%, 0)',
                      }}
                    >
                      <img
                        src={outfitSvgDataUrl}
                        alt="Suit guide"
                        draggable={false}
                        className="w-full opacity-25 hover:opacity-50"
                      />
                    </div>
                  ) : null}
                </div>
                <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <Move className="h-3 w-3" /> Drag image or outfit
                </span>
              </div>

              {/* Sheet Live Preview */}
              <div className="md:col-span-8 flex flex-col items-center">
                <div className="mb-1.5 flex w-full items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Sheet Preview ({sheetDims.w}×{sheetDims.h} mm)
                  </span>
                  <span>
                    Placed: {tiles.filter((t) => t.kind === 'passport').length} Passport +{' '}
                    {tiles.filter((t) => t.kind === 'stamp').length} Stamp
                  </span>
                </div>
                <div className="flex w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
                  {sheetPreviewUrl ? (
                    <img
                      src={sheetPreviewUrl}
                      alt="Sheet layout preview"
                      className="max-h-[430px] w-auto rounded border border-slate-300 bg-white shadow-md dark:border-slate-700"
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
