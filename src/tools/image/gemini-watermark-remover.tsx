import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Wand2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { removeGeminiWatermark, type WatermarkRegion } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  imageDataToCanvas,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

function computeAutoRegion(w: number, h: number): WatermarkRegion {
  const minDim = Math.min(w, h);
  const size = Math.min(136, Math.max(28, Math.round(minDim * 0.095)));
  const pad = Math.min(24, Math.max(4, Math.round(minDim * 0.015)));
  const rw = Math.min(w, size + pad);
  const rh = Math.min(h, size + pad);
  return {
    x: Math.max(0, w - rw),
    y: Math.max(0, h - rh),
    width: rw,
    height: rh,
  };
}

export default function GeminiWatermarkRemover() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');

  const [region, setRegion] = useState<WatermarkRegion>({ x: 0, y: 0, width: 80, height: 80 });
  const [outCanvas, setOutCanvas] = useState<HTMLCanvasElement | null>(null);
  const [outUrl, setOutUrl] = useState<string>('');
  const [showOriginal, setShowOriginal] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setSourceUrl('');
    setOutCanvas(null);
    setOutUrl('');
    setFileName('');
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    const canvas = imageToCanvas(img, 2400);
    setSourceCanvas(canvas);
    setSourceUrl(canvas.toDataURL('image/png'));
    setFileName(files[0].name);
    setRegion(computeAutoRegion(canvas.width, canvas.height));
  };

  useEffect(() => {
    if (!sourceCanvas) return;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const cleaned = removeGeminiWatermark(imgData, region);
    const c = imageDataToCanvas(cleaned);
    setOutCanvas(c);
    setOutUrl(c.toDataURL('image/png'));
  }, [sourceCanvas, region]);

  const handleBoxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: region.x,
      origY: region.y,
    };
  };

  const handleBoxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !stageRef.current || !sourceCanvas) return;
    const rect = stageRef.current.getBoundingClientRect();
    const scaleX = sourceCanvas.width / rect.width;
    const scaleY = sourceCanvas.height / rect.height;
    const dx = (e.clientX - dragRef.current.startX) * scaleX;
    const dy = (e.clientY - dragRef.current.startY) * scaleY;

    setRegion((prev) => ({
      ...prev,
      x: Math.round(Math.max(0, Math.min(sourceCanvas.width - prev.width, dragRef.current.origX + dx))),
      y: Math.round(Math.max(0, Math.min(sourceCanvas.height - prev.height, dragRef.current.origY + dy))),
    }));
  };

  const handleBoxPointerUp = () => {
    dragRef.current.active = false;
  };

  const handleDownload = async () => {
    if (!outCanvas) return;
    const blob = await canvasToBlob(outCanvas, 'image/png');
    const base = fileName.replace(/\.[^.]+$/, '') || 'cleaned';
    downloadBlob(blob, `${base}-cleaned.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Image Input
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
            label="Upload Image with Corner Mark"
            hint="Auto-targets bottom-right mark or drag box manually"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Wand2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>2. Target Region Box</span>
            </h2>
            {sourceCanvas ? (
              <button
                type="button"
                onClick={() => setRegion(computeAutoRegion(sourceCanvas.width, sourceCanvas.height))}
                className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <RotateCcw className="h-3 w-3" /> Auto Corner
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Box Width: {region.width}px
              <input
                type="range"
                min={24}
                max={sourceCanvas ? Math.min(400, sourceCanvas.width) : 300}
                value={region.width}
                onChange={(e) => setRegion((r) => ({ ...r, width: Number(e.target.value) }))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Box Height: {region.height}px
              <input
                type="range"
                min={24}
                max={sourceCanvas ? Math.min(400, sourceCanvas.height) : 300}
                value={region.height}
                onChange={(e) => setRegion((r) => ({ ...r, height: Number(e.target.value) }))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200">
            <span>Compare Original Image</span>
            <input
              type="checkbox"
              checked={showOriginal}
              onChange={(e) => setShowOriginal(e.target.checked)}
              className="rounded text-indigo-600"
            />
          </label>
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Cleaned Preview (Drag Box to Reposition)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reverse alpha blending + Telea radial inpainting runs 100% locally.
              </p>
            </div>

            <button
              type="button"
              disabled={!outCanvas}
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>Download PNG</span>
            </button>
          </div>

          <div className="flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
            {sourceCanvas && outUrl ? (
              <div ref={stageRef} className="relative inline-block select-none">
                <img
                  src={showOriginal ? sourceUrl : outUrl}
                  alt="Watermark cleaned preview"
                  draggable={false}
                  className="block max-h-[520px] w-auto rounded border border-slate-300 shadow-md dark:border-slate-700"
                />
                <div
                  onPointerDown={handleBoxPointerDown}
                  onPointerMove={handleBoxPointerMove}
                  onPointerUp={handleBoxPointerUp}
                  title="Drag to move watermark cleaning region"
                  className="absolute cursor-move border-2 border-dashed border-amber-400 bg-amber-400/15"
                  style={{
                    left: `${(region.x / sourceCanvas.width) * 100}%`,
                    top: `${(region.y / sourceCanvas.height) * 100}%`,
                    width: `${(region.width / sourceCanvas.width) * 100}%`,
                    height: `${(region.height / sourceCanvas.height) * 100}%`,
                  }}
                />
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Upload an image to remove corner watermarks offline.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
