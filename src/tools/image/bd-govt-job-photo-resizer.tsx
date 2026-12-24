import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Move, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { compressToTargetKb } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import { downloadBlob, formatBytes, loadImageFromFile } from './image-utils';

type ResizeMode = 'photo' | 'signature';

const SPECS: Record<ResizeMode, { label: string; width: number; height: number; maxKb: number; filename: string }> = {
  photo: {
    label: 'BD Govt Job Photo (300 × 300 px, ≤ 100 KB)',
    width: 300,
    height: 300,
    maxKb: 98,
    filename: 'bd-govt-photo-300x300.jpg',
  },
  signature: {
    label: 'BD Govt Job Signature (300 × 80 px, ≤ 60 KB)',
    width: 300,
    height: 80,
    maxKb: 58,
    filename: 'bd-govt-signature-300x80.jpg',
  },
};

export default function BdGovtJobPhotoResizer() {
  const [mode, setMode] = useState<ResizeMode>('photo');
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceInfo, setSourceInfo] = useState<{ name: string; bytes: number; w: number; h: number } | null>(null);

  const [zoom, setZoom] = useState<number>(1.0);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [targetKbLimit, setTargetKbLimit] = useState<number>(98);
  const [cleanWhiteBg, setCleanWhiteBg] = useState<boolean>(true);
  const [whiteCutoff, setWhiteCutoff] = useState<number>(175);

  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState<string>('');
  const [outputMeta, setOutputMeta] = useState<{ sizeKb: number; quality: number; hitTarget: boolean } | null>(null);

  const outputUrlRef = useRef<string>('');
  const dragRef = useRef<{ active: boolean; x: number; y: number; ox: number; oy: number }>({
    active: false,
    x: 0,
    y: 0,
    ox: 0,
    oy: 0,
  });

  const activeSpec = SPECS[mode];

  const handleReset = useCallback(() => {
    if (outputUrlRef.current) {
      URL.revokeObjectURL(outputUrlRef.current);
      outputUrlRef.current = '';
    }
    setOutputUrl('');
    setSourceImg(null);
    setSourceInfo(null);
    setOutputBlob(null);
    setOutputMeta(null);
    setZoom(1.0);
    setOffsetX(0);
    setOffsetY(0);
  }, []);

  useEffect(() => {
    return () => {
      if (outputUrlRef.current) {
        URL.revokeObjectURL(outputUrlRef.current);
        outputUrlRef.current = '';
      }
    };
  }, []);

  usePrivacyWipe(handleReset);

  const handleModeSwitch = (next: ResizeMode) => {
    setMode(next);
    setTargetKbLimit(SPECS[next].maxKb);
    setZoom(1.0);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const img = await loadImageFromFile(file);
    setSourceImg(img);
    setSourceInfo({
      name: file.name,
      bytes: file.size,
      w: img.naturalWidth || img.width,
      h: img.naturalHeight || img.height,
    });
    setZoom(1.0);
    setOffsetX(0);
    setOffsetY(0);
  };

  useEffect(() => {
    if (!sourceImg) return;
    let cancelled = false;

    (async () => {
      const { width, height } = activeSpec;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      const srcW = sourceImg.naturalWidth || sourceImg.width;
      const srcH = sourceImg.naturalHeight || sourceImg.height;
      const baseScale =
        mode === 'photo'
          ? Math.max(width / srcW, height / srcH)
          : Math.min((width - 8) / srcW, (height - 8) / srcH);
      const dw = srcW * baseScale * zoom;
      const dh = srcH * baseScale * zoom;
      const dx = (width - dw) / 2 + (offsetX / 100) * width;
      const dy = (height - dh) / 2 + (offsetY / 100) * height;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sourceImg, dx, dy, dw, dh);

      if (mode === 'signature' && cleanWhiteBg) {
        const imgData = ctx.getImageData(0, 0, width, height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (lum >= whiteCutoff) {
            d[i] = 255;
            d[i + 1] = 255;
            d[i + 2] = 255;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const res = await compressToTargetKb(canvas, targetKbLimit, 'image/jpeg');
      if (cancelled) return;
      const url = URL.createObjectURL(res.blob);
      if (outputUrlRef.current) {
        URL.revokeObjectURL(outputUrlRef.current);
      }
      outputUrlRef.current = url;
      setOutputBlob(res.blob);
      setOutputMeta({
        sizeKb: res.sizeKb,
        quality: res.quality,
        hitTarget: res.hitTarget,
      });
      setOutputUrl(url);
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceImg, activeSpec, mode, zoom, offsetX, offsetY, targetKbLimit, cleanWhiteBg, whiteCutoff]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.x) / rect.width) * 100;
    const dy = ((e.clientY - dragRef.current.y) / rect.height) * 100;
    setOffsetX(Math.max(-60, Math.min(60, dragRef.current.ox + dx)));
    setOffsetY(Math.max(-60, Math.min(60, dragRef.current.oy + dy)));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Preset & Image Input
            </h2>
            {sourceImg ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleModeSwitch('photo')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                mode === 'photo'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Photo (300×300 ≤100KB)
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('signature')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                mode === 'signature'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Signature (300×80 ≤60KB)
            </button>
          </div>

          <UniversalUploader
            accept="image/*"
            multiple={false}
            enableCamera
            label={`Upload ${mode === 'photo' ? 'Applicant Photo' : 'Signature Scan'}`}
            hint={activeSpec.label}
            onFiles={handleFiles}
          />

          {sourceInfo ? (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              Source: <strong>{sourceInfo.name}</strong> ({sourceInfo.w}×{sourceInfo.h}px,{' '}
              {formatBytes(sourceInfo.bytes)})
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              2. Crop, Zoom & Target KB
            </h2>
            <button
              type="button"
              onClick={() => {
                setZoom(1.0);
                setOffsetX(0);
                setOffsetY(0);
              }}
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <RotateCcw className="h-3 w-3" /> Reset Crop
            </button>
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Crop Zoom: {Math.round(zoom * 100)}%
            <input
              type="range"
              min={0.5}
              max={2.6}
              step={0.02}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="mt-1 w-full accent-indigo-600"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Max File Size Target: {targetKbLimit} KB
            <input
              type="range"
              min={15}
              max={mode === 'photo' ? 100 : 60}
              step={1}
              value={targetKbLimit}
              onChange={(e) => setTargetKbLimit(Number(e.target.value))}
              className="mt-1 w-full accent-indigo-600"
            />
          </label>

          {mode === 'signature' ? (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <label className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                  Pure White Background Cleaner
                </span>
                <input
                  type="checkbox"
                  checked={cleanWhiteBg}
                  onChange={(e) => setCleanWhiteBg(e.target.checked)}
                  className="rounded text-indigo-600"
                />
              </label>
              {cleanWhiteBg ? (
                <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                  Cutoff: {whiteCutoff}
                  <input
                    type="range"
                    min={100}
                    max={235}
                    value={whiteCutoff}
                    onChange={(e) => setWhiteCutoff(Number(e.target.value))}
                    className="mt-1 w-full accent-indigo-600"
                  />
                </label>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Exact Output Preview ({activeSpec.width} × {activeSpec.height} px)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Drag inside the frame to adjust crop position.
              </p>
            </div>

            <button
              type="button"
              disabled={!outputBlob}
              onClick={() => outputBlob && downloadBlob(outputBlob, activeSpec.filename)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>Download {activeSpec.filename}</span>
            </button>
          </div>

          <div className="flex min-h-[340px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 dark:border-slate-800 dark:bg-slate-950">
            {outputUrl ? (
              <>
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="cursor-move select-none overflow-hidden rounded-lg border-2 border-indigo-400 bg-white shadow-md"
                  style={{
                    width: mode === 'photo' ? '300px' : '300px',
                    height: mode === 'photo' ? '300px' : '80px',
                  }}
                >
                  <img
                    src={outputUrl}
                    alt="Resized Teletalk output"
                    draggable={false}
                    className="h-full w-full"
                  />
                </div>
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <Move className="h-3.5 w-3.5" /> Drag to pan inside {activeSpec.width}×{activeSpec.height} frame
                </p>

                {outputMeta ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      Dimensions: {activeSpec.width}×{activeSpec.height}px
                    </span>
                    <span>•</span>
                    <span>File Size: {outputMeta.sizeKb} KB</span>
                    <span>•</span>
                    <span>JPEG Quality: {Math.round(outputMeta.quality * 100)}%</span>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Upload a photo or signature to generate Teletalk-compliant JPEG output.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
