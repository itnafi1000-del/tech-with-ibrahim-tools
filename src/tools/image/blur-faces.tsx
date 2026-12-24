import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, EyeOff, ScanFace, Trash2, Undo2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { blurRegions, type BlurRegion } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import {
  canvasToBlob,
  downloadBlob,
  imageDataToCanvas,
  imageToCanvas,
  loadImageFromFile,
} from './image-utils';

interface FaceDetectorLike {
  detect: (
    image: CanvasImageSource,
  ) => Promise<Array<{ boundingBox: { x: number; y: number; width: number; height: number } }>>;
}

export default function BlurFaces() {
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [regions, setRegions] = useState<BlurRegion[]>([]);
  const [mode, setMode] = useState<'pixelate' | 'blur'>('pixelate');
  const [strength, setStrength] = useState<number>(18);

  const [outCanvas, setOutCanvas] = useState<HTMLCanvasElement | null>(null);
  const [outUrl, setOutUrl] = useState<string>('');
  const [draftBox, setDraftBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [detectNote, setDetectNote] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleReset = useCallback(() => {
    setSourceCanvas(null);
    setOutCanvas(null);
    setOutUrl('');
    setFileName('');
    setRegions([]);
    setDraftBox(null);
    setDetectNote(null);
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = async (files: File[]) => {
    if (!files[0]) return;
    const img = await loadImageFromFile(files[0]);
    const canvas = imageToCanvas(img, 1800);
    setSourceCanvas(canvas);
    setFileName(files[0].name);
    setRegions([]);
    setDetectNote(null);
  };

  useEffect(() => {
    if (!sourceCanvas) return;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const applied = regions.map((r) => ({ ...r, mode, strength }));
    const res = blurRegions(imgData, applied);
    const outC = imageDataToCanvas(res);
    setOutCanvas(outC);
    setOutUrl(outC.toDataURL('image/png'));
  }, [sourceCanvas, regions, mode, strength]);

  const handleAutoDetect = async () => {
    if (!sourceCanvas) return;
    const win = window as unknown as { FaceDetector?: new () => FaceDetectorLike };
    if (typeof win.FaceDetector !== 'function') {
      setDetectNote(
        'Native FaceDetector API is not enabled in this browser. Draw boxes directly on the image to blur any faces or ID details.',
      );
      return;
    }

    try {
      const detector = new win.FaceDetector();
      const faces = await detector.detect(sourceCanvas);
      if (faces.length === 0) {
        setDetectNote('No faces automatically detected — draw manual boxes on the image.');
        return;
      }
      const next: BlurRegion[] = faces.map((f) => ({
        x: f.boundingBox.x,
        y: f.boundingBox.y,
        width: f.boundingBox.width,
        height: f.boundingBox.height,
        mode,
        strength,
      }));
      setRegions((prev) => [...prev, ...next]);
      setDetectNote(`Detected ${faces.length} face region(s).`);
    } catch {
      setDetectNote('Face auto-detection unavailable on this device. Draw boxes manually.');
    }
  };

  const toImageCoords = (clientX: number, clientY: number) => {
    if (!imgRef.current || !sourceCanvas) return null;
    const rect = imgRef.current.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * sourceCanvas.width;
    const y = ((clientY - rect.top) / rect.height) * sourceCanvas.height;
    return {
      x: Math.max(0, Math.min(sourceCanvas.width, x)),
      y: Math.max(0, Math.min(sourceCanvas.height, y)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = toImageCoords(e.clientX, e.clientY);
    if (!pt) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = pt;
    setDraftBox({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const pt = toImageCoords(e.clientX, e.clientY);
    if (!pt) return;
    const x = Math.min(dragStartRef.current.x, pt.x);
    const y = Math.min(dragStartRef.current.y, pt.y);
    const w = Math.abs(pt.x - dragStartRef.current.x);
    const h = Math.abs(pt.y - dragStartRef.current.y);
    setDraftBox({ x, y, w, h });
  };

  const handlePointerUp = () => {
    if (draftBox && draftBox.w >= 8 && draftBox.h >= 8) {
      setRegions((prev) => [
        ...prev,
        {
          x: draftBox.x,
          y: draftBox.y,
          width: draftBox.w,
          height: draftBox.h,
          mode,
          strength,
        },
      ]);
    }
    dragStartRef.current = null;
    setDraftBox(null);
  };

  const handleDownload = async () => {
    if (!outCanvas) return;
    const blob = await canvasToBlob(outCanvas, 'image/png');
    const base = fileName.replace(/\.[^.]+$/, '') || 'redacted';
    downloadBlob(blob, `${base}-blurred.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Upload Image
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
            label="Upload Photo to Redact"
            hint="Click & drag on the photo to blur faces, plates, or NIDs"
            onFiles={handleFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <EyeOff className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>2. Redaction Mode & Tools</span>
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('pixelate')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                mode === 'pixelate'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Mosaic Pixelate
            </button>
            <button
              type="button"
              onClick={() => setMode('blur')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                mode === 'blur'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Gaussian Blur
            </button>
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Intensity: {strength}px
            <input
              type="range"
              min={4}
              max={48}
              value={strength}
              onChange={(e) => setStrength(Number(e.target.value))}
              className="mt-1 w-full accent-indigo-600"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!sourceCanvas}
              onClick={handleAutoDetect}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              <ScanFace className="h-4 w-4" /> Auto-Detect Faces
            </button>

            <button
              type="button"
              disabled={regions.length === 0}
              onClick={() => setRegions((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </button>
          </div>

          {detectNote ? (
            <p className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              {detectNote}
            </p>
          ) : null}

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active blurred regions: <strong>{regions.length}</strong>
          </p>
        </div>
      </div>

      <div className="lg:col-span-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Click & Drag to Blur Regions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Draw multiple rectangles over any sensitive area.
              </p>
            </div>

            <button
              type="button"
              disabled={!outCanvas}
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>Download Redacted PNG</span>
            </button>
          </div>

          <div className="flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
            {sourceCanvas && outUrl ? (
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="relative inline-block cursor-crosshair select-none touch-none"
              >
                <img
                  ref={imgRef}
                  src={outUrl}
                  alt="Redacted preview"
                  draggable={false}
                  className="block max-h-[520px] w-auto rounded border border-slate-300 shadow-md dark:border-slate-700"
                />
                {draftBox ? (
                  <div
                    className="pointer-events-none absolute border-2 border-indigo-500 bg-indigo-500/20"
                    style={{
                      left: `${(draftBox.x / sourceCanvas.width) * 100}%`,
                      top: `${(draftBox.y / sourceCanvas.height) * 100}%`,
                      width: `${(draftBox.w / sourceCanvas.width) * 100}%`,
                      height: `${(draftBox.h / sourceCanvas.height) * 100}%`,
                    }}
                  />
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Upload an image to draw blur/pixelate regions offline.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
