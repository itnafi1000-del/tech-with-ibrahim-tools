import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  formatBytes,
  imagesToPdf,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface QueuedImage {
  id: string;
  name: string;
  bytes: Uint8Array;
  mime: string;
  width: number;
  height: number;
  previewUrl: string;
}

export default function ImageToPdfTool() {
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [pageSize, setPageSize] = useState<'A4' | 'Letter' | 'Fit'>('A4');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>(
    'auto',
  );
  const [marginPt, setMarginPt] = useState(24);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlsRef = useRef<string[]>([]);

  const revokeAll = useCallback(() => {
    for (const u of urlsRef.current) {
      URL.revokeObjectURL(u);
    }
    urlsRef.current = [];
  }, []);

  usePrivacyWipe(() => {
    revokeAll();
    setImages([]);
    setError(null);
  });

  useEffect(() => revokeAll, [revokeAll]);

  const handleFiles = useCallback(async (files: File[]) => {
    setError(null);
    const added: QueuedImage[] = [];

    for (const file of files) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const previewUrl = URL.createObjectURL(file);
        urlsRef.current.push(previewUrl);
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => resolve({ w: 800, h: 600 });
          img.src = previewUrl;
        });

        added.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          bytes,
          mime: file.type || 'image/jpeg',
          width: dims.w,
          height: dims.h,
          previewUrl,
        });
      } catch {
        // skip unreadable image
      }
    }

    if (added.length === 0) {
      setError('Could not load any valid images.');
      return;
    }

    setImages((prev) => [...prev, ...added]);
  }, []);

  const moveImage = (idx: number, delta: -1 | 1) => {
    const next = idx + delta;
    if (next < 0 || next >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(next, 0, moved);
      return copy;
    });
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleConvert = async () => {
    if (images.length === 0) return;
    setError(null);
    setBuilding(true);
    try {
      const pdfBytes = await imagesToPdf(
        images.map((i) => ({
          bytes: i.bytes,
          mime: i.mime,
          width: i.width,
          height: i.height,
        })),
        { pageSize, orientation, marginPt },
      );
      triggerDownload(pdfBytes, 'images-to-pdf.pdf');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create PDF.');
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept="image/jpeg,image/png,image/webp,image/*"
        multiple
        label="Drop JPG, PNG, or WebP images here, paste, or capture"
        hint="Combine multiple photos into an A4, Letter, or Fit-to-Image PDF"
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

      {images.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-4 border-b border-slate-200 pb-5 sm:grid-cols-3 dark:border-slate-800">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Page Size
              </label>
              <select
                value={pageSize}
                onChange={(e) =>
                  setPageSize(e.target.value as 'A4' | 'Letter' | 'Fit')
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="Letter">US Letter (8.5 × 11 in)</option>
                <option value="Fit">Fit to Image Dimensions</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Orientation
              </label>
              <select
                value={orientation}
                disabled={pageSize === 'Fit'}
                onChange={(e) =>
                  setOrientation(
                    e.target.value as 'auto' | 'portrait' | 'landscape',
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="auto">Auto (Match Image)</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Page Margin</span>
                <span>{marginPt} pt</span>
              </div>
              <input
                type="range"
                min={0}
                max={64}
                step={4}
                value={marginPt}
                onChange={(e) => setMarginPt(Number(e.target.value))}
                className="mt-2 w-full accent-indigo-600"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <img
                  src={item.previewUrl}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white object-cover dark:border-slate-700"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {item.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.width}×{item.height} • {formatBytes(item.bytes.byteLength)}
                  </p>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveImage(idx, -1)}
                      aria-label="Move up"
                      className="rounded border border-slate-200 bg-white p-1 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => moveImage(idx, 1)}
                      aria-label="Move down"
                      className="rounded border border-slate-200 bg-white p-1 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeImage(item.id)}
                    aria-label="Remove image"
                    className="rounded border border-slate-200 bg-white p-1 text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-900 dark:text-rose-400"
                  >
                    <Trash2 className="mx-auto h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled={building}
              onClick={handleConvert}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>
                {building
                  ? 'Creating PDF...'
                  : `Convert ${images.length} Image${images.length > 1 ? 's' : ''} to PDF`}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
