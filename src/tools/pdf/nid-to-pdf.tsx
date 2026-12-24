import { useCallback, useEffect, useState } from 'react';
import { Download, IdCard, RotateCw, Trash2 } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import { canvasToBlob, nidToA4Pdf, triggerDownload } from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface CardSide {
  name: string;
  rawDataUrl: string;
  processedDataUrl: string;
  processedBytes: Uint8Array;
  rotation: 0 | 90 | 180 | 270;
}

async function processCardImage(
  rawDataUrl: string,
  options: {
    rotation: 0 | 90 | 180 | 270;
    brightness: number;
    contrast: number;
    tonerSaver: boolean;
  },
): Promise<{ dataUrl: string; bytes: Uint8Array }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load card image.'));
    el.src = rawDataUrl;
  });

  const swap = options.rotation === 90 || options.rotation === 270;
  const w = swap ? img.naturalHeight : img.naturalWidth;
  const h = swap ? img.naturalWidth : img.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, w);
  canvas.height = Math.max(1, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((options.rotation * Math.PI) / 180);
  ctx.filter = `brightness(${options.brightness}%) contrast(${options.contrast}%)`;
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();

  if (options.tonerSaver) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Clean shadowed card background to crisp white while preserving text & portrait contrast
      const boosted = lum > 175 ? 255 : Math.max(0, Math.min(255, (lum - 45) * 1.45));
      d[i] = boosted;
      d[i + 1] = boosted;
      d[i + 2] = boosted;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  return { dataUrl, bytes };
}

export default function NidToPdfTool() {
  const [frontRaw, setFrontRaw] = useState<{ name: string; url: string; rotation: 0 | 90 | 180 | 270 } | null>(null);
  const [backRaw, setBackRaw] = useState<{ name: string; url: string; rotation: 0 | 90 | 180 | 270 } | null>(null);
  const [frontCard, setFrontCard] = useState<CardSide | null>(null);
  const [backCard, setBackCard] = useState<CardSide | null>(null);

  const [zoomPercent, setZoomPercent] = useState<100 | 115>(100);
  const [brightness, setBrightness] = useState(105);
  const [contrast, setContrast] = useState(110);
  const [tonerSaver, setTonerSaver] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFrontRaw(null);
    setBackRaw(null);
    setFrontCard(null);
    setBackCard(null);
    setError(null);
  });

  const fileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });

  const handleUploadSide = useCallback(
    async (side: 'front' | 'back', files: File[]) => {
      const file = files[0];
      if (!file) return;
      setError(null);
      try {
        const url = await fileToDataUrl(file);
        if (side === 'front') {
          setFrontRaw({ name: file.name, url, rotation: 0 });
        } else {
          setBackRaw({ name: file.name, url, rotation: 0 });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load image.');
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!frontRaw) {
        setFrontCard(null);
      } else {
        const out = await processCardImage(frontRaw.url, {
          rotation: frontRaw.rotation,
          brightness,
          contrast,
          tonerSaver,
        });
        if (active) {
          setFrontCard({
            name: frontRaw.name,
            rawDataUrl: frontRaw.url,
            processedDataUrl: out.dataUrl,
            processedBytes: out.bytes,
            rotation: frontRaw.rotation,
          });
        }
      }
    })().catch(() => {});

    return () => {
      active = false;
    };
  }, [frontRaw, brightness, contrast, tonerSaver]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!backRaw) {
        setBackCard(null);
      } else {
        const out = await processCardImage(backRaw.url, {
          rotation: backRaw.rotation,
          brightness,
          contrast,
          tonerSaver,
        });
        if (active) {
          setBackCard({
            name: backRaw.name,
            rawDataUrl: backRaw.url,
            processedDataUrl: out.dataUrl,
            processedBytes: out.bytes,
            rotation: backRaw.rotation,
          });
        }
      }
    })().catch(() => {});

    return () => {
      active = false;
    };
  }, [backRaw, brightness, contrast, tonerSaver]);

  const handleExportPdf = async () => {
    if (!frontCard && !backCard) return;
    setError(null);
    setExporting(true);
    try {
      const pdfBytes = await nidToA4Pdf(
        frontCard
          ? { bytes: frontCard.processedBytes, mime: 'image/jpeg' }
          : null,
        backCard
          ? { bytes: backCard.processedBytes, mime: 'image/jpeg' }
          : null,
        { zoomPercent },
      );
      triggerDownload(pdfBytes, 'nid-front-back-a4.pdf');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build NID PDF.');
    } finally {
      setExporting(false);
    }
  };

  const cardWidthMm = zoomPercent === 115 ? 85.6 * 1.15 : 85.6;
  const cardHeightMm = zoomPercent === 115 ? 54 * 1.15 : 54;

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. NID Front Side
            </h2>
            {frontRaw ? (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setFrontRaw((p) =>
                      p
                        ? {
                            ...p,
                            rotation: ((p.rotation + 90) % 360) as
                              | 0
                              | 90
                              | 180
                              | 270,
                          }
                        : null,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Rotate</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFrontRaw(null)}
                  className="rounded-lg border border-slate-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400"
                  aria-label="Clear front NID"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          {!frontCard ? (
            <UniversalUploader
              accept="image/*"
              multiple={false}
              label="Upload, paste, or capture NID Front"
              hint="CR80 ID photo (85.6 × 54 mm)"
              onFiles={(files) => handleUploadSide('front', files)}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
              <img
                src={frontCard.processedDataUrl}
                alt="NID Front Preview"
                className="mx-auto aspect-[85.6/54] w-full max-w-sm rounded object-cover"
              />
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              2. NID Back Side
            </h2>
            {backRaw ? (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setBackRaw((p) =>
                      p
                        ? {
                            ...p,
                            rotation: ((p.rotation + 90) % 360) as
                              | 0
                              | 90
                              | 180
                              | 270,
                          }
                        : null,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Rotate</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBackRaw(null)}
                  className="rounded-lg border border-slate-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400"
                  aria-label="Clear back NID"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          {!backCard ? (
            <UniversalUploader
              accept="image/*"
              multiple={false}
              label="Upload, paste, or capture NID Back"
              hint="Centered automatically below the front card"
              onFiles={(files) => handleUploadSide('back', files)}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
              <img
                src={backCard.processedDataUrl}
                alt="NID Back Preview"
                className="mx-auto aspect-[85.6/54] w-full max-w-sm rounded object-cover"
              />
            </div>
          )}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Card Print Size
            </label>
            <select
              value={zoomPercent}
              onChange={(e) =>
                setZoomPercent(Number(e.target.value) as 100 | 115)
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value={100}>100% Exact CR80 (85.6 × 54 mm)</option>
              <option value={115}>115% Photocopy Zoom (98.4 × 62.1 mm)</option>
            </select>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Brightness</span>
              <span>{brightness}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={150}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="mt-2 w-full accent-indigo-600"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Contrast</span>
              <span>{contrast}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={175}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="mt-2 w-full accent-indigo-600"
            />
          </div>

          <div className="flex items-center">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={tonerSaver}
                onChange={(e) => setTonerSaver(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              <span>Toner-Saver B&amp;W Mode</span>
            </label>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <IdCard className="h-4 w-4 text-indigo-500" />
            <span>
              Centered on single A4 sheet ({cardWidthMm.toFixed(1)} ×{' '}
              {cardHeightMm.toFixed(1)} mm per side)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {frontCard || backCard ? (
              <PrintPortal paperSize="A4" triggerLabel="Direct Print A4">
                <div
                  style={{
                    width: '210mm',
                    height: '297mm',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '20mm',
                    background: '#ffffff',
                  }}
                >
                  {frontCard ? (
                    <img
                      src={frontCard.processedDataUrl}
                      alt="NID Front"
                      style={{
                        width: `${cardWidthMm}mm`,
                        height: `${cardHeightMm}mm`,
                        objectFit: 'cover',
                        border: '0.3mm solid #cbd5e1',
                      }}
                    />
                  ) : null}
                  {backCard ? (
                    <img
                      src={backCard.processedDataUrl}
                      alt="NID Back"
                      style={{
                        width: `${cardWidthMm}mm`,
                        height: `${cardHeightMm}mm`,
                        objectFit: 'cover',
                        border: '0.3mm solid #cbd5e1',
                      }}
                    />
                  ) : null}
                </div>
              </PrintPortal>
            ) : null}

            <button
              type="button"
              disabled={exporting || (!frontCard && !backCard)}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>{exporting ? 'Generating PDF...' : 'Download A4 PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
