import { useCallback, useEffect, useState } from 'react';
import { Download, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { applyPhotoAdjustments } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  imageDataToCanvas,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

const PRESET_LIST = [
  { id: 'none', label: 'Original' },
  { id: 'vivid', label: 'Vivid' },
  { id: 'warm', label: 'Warm' },
  { id: 'bw', label: 'B&W' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'cinematic', label: 'Crisp / Cinematic' },
  { id: 'fade', label: 'Matte / Fade' },
  { id: 'cool', label: 'Cool' },
  { id: 'sepia', label: 'Sepia' },
] as const;

export default function PhotoFilter() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');

  const [preset, setPreset] = useState<string>('none');
  const [brightness, setBrightness] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(0);
  const [saturation, setSaturation] = useState<number>(0);
  const [warmth, setWarmth] = useState<number>(0);
  const [vignette, setVignette] = useState<number>(0);
  const [compareOriginal, setCompareOriginal] = useState<boolean>(false);

  const [outCanvas, setOutCanvas] = useState<HTMLCanvasElement | null>(null);
  const [outUrl, setOutUrl] = useState<string>('');

  const resetSliders = () => {
    setPreset('none');
    setBrightness(0);
    setContrast(0);
    setSaturation(0);
    setWarmth(0);
    setVignette(0);
  };

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setSourceUrl('');
    setOutCanvas(null);
    setOutUrl('');
    setFileName('');
    resetSliders();
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    const canvas = imageToCanvas(img, 2000);
    setSourceCanvas(canvas);
    setSourceUrl(canvas.toDataURL('image/png'));
    setFileName(files[0].name);
  };

  useEffect(() => {
    if (!sourceCanvas) return;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const adjusted = applyPhotoAdjustments(imgData, {
      preset,
      brightness,
      contrast,
      saturation,
      warmth,
      vignette,
    });
    const outC = imageDataToCanvas(adjusted);
    setOutCanvas(outC);
    setOutUrl(outC.toDataURL('image/png'));
  }, [sourceCanvas, preset, brightness, contrast, saturation, warmth, vignette]);

  const handleDownload = async (mime: 'image/png' | 'image/jpeg') => {
    if (!outCanvas) return;
    const blob = await canvasToBlob(outCanvas, mime, 0.94);
    const base = fileName.replace(/\.[^.]+$/, '') || 'filtered-photo';
    downloadBlob(blob, `${base}-${preset}.${mime === 'image/png' ? 'png' : 'jpg'}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Photo Input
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
            label="Upload Photo to Grade"
            hint="Real-time pixel color grading 100% offline"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>2. Presets & Manual Sliders</span>
            </h2>
            <button
              type="button"
              onClick={resetSliders}
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {PRESET_LIST.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`rounded-xl border px-2 py-1.5 text-xs font-semibold ${
                  preset === p.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 pt-1">
            {[
              { label: 'Exposure / Brightness', val: brightness, set: setBrightness, min: -60, max: 60 },
              { label: 'Contrast', val: contrast, set: setContrast, min: -60, max: 60 },
              { label: 'Saturation', val: saturation, set: setSaturation, min: -100, max: 100 },
              { label: 'Warmth / Tint', val: warmth, set: setWarmth, min: -80, max: 80 },
              { label: 'Vignette', val: vignette, set: setVignette, min: 0, max: 100 },
            ].map((s) => (
              <label key={s.label} className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {s.label}: {s.val > 0 && s.min < 0 ? `+${s.val}` : s.val}
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={compareOriginal}
                onChange={(e) => setCompareOriginal(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <span>Hold / Toggle Original</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!outCanvas}
                onClick={() => handleDownload('image/jpeg')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" /> JPG
              </button>
              <button
                type="button"
                disabled={!outCanvas}
                onClick={() => handleDownload('image/png')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> PNG
              </button>
            </div>
          </div>

          <div className="flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
            {outUrl ? (
              <img
                src={compareOriginal ? sourceUrl : outUrl}
                alt="Filtered preview"
                className="max-h-[520px] w-auto rounded border border-slate-300 shadow-md dark:border-slate-700"
              />
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Upload a photo to apply presets & color adjustments.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
