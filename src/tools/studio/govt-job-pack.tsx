import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, FileArchive, Sparkles, Trash2 } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { UniversalUploader } from '../../components/UniversalUploader';
import { compressToTargetKb } from '../../engines/image';
import { usePrivacyWipe } from '../../lib/storage';
import { downloadBlob, formatBytes, loadImageFromFile } from '../image/image-utils';
import { buildZipBlob, type ZipFileEntry } from './pkzip';

interface ProcessedAsset {
  blob: Blob;
  url: string;
  sizeKb: number;
  width: number;
  height: number;
  filename: string;
}

function cleanSignatureCanvas(
  img: HTMLImageElement,
  enabled: boolean,
  whiteThreshold: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 300, 80);

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(288 / srcW, 72 / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (300 - dw) / 2, (80 - dh) / 2, dw, dh);

  if (enabled) {
    const imgData = ctx.getImageData(0, 0, 300, 80);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum >= whiteThreshold) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
      } else {
        // Slightly deepen ink strokes for crisp signature legibility
        const darken = Math.max(0.55, lum / whiteThreshold);
        data[i] = Math.round(data[i] * darken);
        data[i + 1] = Math.round(data[i + 1] * darken);
        data[i + 2] = Math.round(data[i + 2] * darken);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas;
}

export default function GovtJobPack() {
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [sigImg, setSigImg] = useState<HTMLImageElement | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);

  const [photoResult, setPhotoResult] = useState<ProcessedAsset | null>(null);
  const [sigResult, setSigResult] = useState<ProcessedAsset | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfInfo, setPdfInfo] = useState<{ pages: number; sizeKb: number; name: string } | null>(null);

  const [cleanSigBg, setCleanSigBg] = useState<boolean>(true);
  const [sigThreshold, setSigThreshold] = useState<number>(175);
  const [photoZoom, setPhotoZoom] = useState<number>(1.0);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeUrlsRef = useRef<{ photo: string; sig: string }>({
    photo: '',
    sig: '',
  });

  const handleReset = useCallback(() => {
    if (activeUrlsRef.current.photo) {
      URL.revokeObjectURL(activeUrlsRef.current.photo);
      activeUrlsRef.current.photo = '';
    }
    if (activeUrlsRef.current.sig) {
      URL.revokeObjectURL(activeUrlsRef.current.sig);
      activeUrlsRef.current.sig = '';
    }
    setPhotoResult(null);
    setSigResult(null);
    setPhotoImg(null);
    setSigImg(null);
    setDocFile(null);
    setPdfBytes(null);
    setPdfInfo(null);
    setErrorMsg(null);
  }, []);

  usePrivacyWipe(handleReset);

  // Process 300x300 <= 100KB Photo whenever photoImg or zoom changes
  useEffect(() => {
    if (!photoImg) return;
    let cancelled = false;
    (async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 300, 300);

      const srcW = photoImg.naturalWidth || photoImg.width;
      const srcH = photoImg.naturalHeight || photoImg.height;
      const scale = Math.max(300 / srcW, 300 / srcH) * photoZoom;
      const dw = srcW * scale;
      const dh = srcH * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(photoImg, (300 - dw) / 2, (300 - dh) / 2, dw, dh);

      const compressed = await compressToTargetKb(canvas, 98, 'image/jpeg');
      if (cancelled) return;
      const url = URL.createObjectURL(compressed.blob);
      if (activeUrlsRef.current.photo) {
        URL.revokeObjectURL(activeUrlsRef.current.photo);
      }
      activeUrlsRef.current.photo = url;
      setPhotoResult({
        blob: compressed.blob,
        url,
        sizeKb: compressed.sizeKb,
        width: 300,
        height: 300,
        filename: 'photo_300x300.jpg',
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [photoImg, photoZoom]);

  // Process 300x80 <= 60KB Signature whenever sigImg or cleaner changes
  useEffect(() => {
    if (!sigImg) return;
    let cancelled = false;
    (async () => {
      const canvas = cleanSignatureCanvas(sigImg, cleanSigBg, sigThreshold);
      const compressed = await compressToTargetKb(canvas, 58, 'image/jpeg');
      if (cancelled) return;
      const url = URL.createObjectURL(compressed.blob);
      if (activeUrlsRef.current.sig) {
        URL.revokeObjectURL(activeUrlsRef.current.sig);
      }
      activeUrlsRef.current.sig = url;
      setSigResult({
        blob: compressed.blob,
        url,
        sizeKb: compressed.sizeKb,
        width: 300,
        height: 80,
        filename: 'signature_300x80.jpg',
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [sigImg, cleanSigBg, sigThreshold]);

  useEffect(() => {
    const urls = activeUrlsRef.current;
    return () => {
      if (urls.photo) URL.revokeObjectURL(urls.photo);
      if (urls.sig) URL.revokeObjectURL(urls.sig);
    };
  }, []);

  const handlePhotoUpload = async (files: File[]) => {
    if (!files[0]) return;
    setErrorMsg(null);
    const img = await loadImageFromFile(files[0]);
    setPhotoImg(img);
  };

  const handleSigUpload = async (files: File[]) => {
    if (!files[0]) return;
    setErrorMsg(null);
    const img = await loadImageFromFile(files[0]);
    setSigImg(img);
  };

  const handleDocUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setErrorMsg(null);
    setBusy(true);
    setDocFile(file);

    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const srcBytes = new Uint8Array(await file.arrayBuffer());
        const srcPdf = await PDFDocument.load(srcBytes);
        const outPdf = await PDFDocument.create();
        const indices = srcPdf.getPageIndices();
        const copied = await outPdf.copyPages(srcPdf, indices);

        // Normalize oversized pages to A4 bounds (595.28 x 841.89 pt) while preserving aspect ratio
        for (const p of copied) {
          const { width, height } = p.getSize();
          if (width > 620 || height > 880) {
            const scale = Math.min(595.28 / width, 841.89 / height);
            p.scale(scale, scale);
          }
          outPdf.addPage(p);
        }

        const optimized = await outPdf.save({ useObjectStreams: true });
        setPdfBytes(optimized);
        setPdfInfo({
          pages: outPdf.getPageCount(),
          sizeKb: Number((optimized.byteLength / 1024).toFixed(1)),
          name: 'document_resized.pdf',
        });
      } else if (file.type.startsWith('image/')) {
        const img = await loadImageFromFile(file);
        const canvas = document.createElement('canvas');
        const maxDim = 1400;
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
        canvas.width = Math.max(1, Math.round(srcW * ratio));
        canvas.height = Math.max(1, Math.round(srcH * ratio));
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);

        const jpg = await compressToTargetKb(canvas, 280, 'image/jpeg');
        const jpgBytes = new Uint8Array(await jpg.blob.arrayBuffer());
        const outPdf = await PDFDocument.create();
        const page = outPdf.addPage([595.28, 841.89]);
        const embedded = await outPdf.embedJpg(jpgBytes);
        const scale = Math.min(535 / embedded.width, 780 / embedded.height);
        const dw = embedded.width * scale;
        const dh = embedded.height * scale;
        page.drawImage(embedded, {
          x: (595.28 - dw) / 2,
          y: (841.89 - dh) / 2,
          width: dw,
          height: dh,
        });
        const optimized = await outPdf.save({ useObjectStreams: true });
        setPdfBytes(optimized);
        setPdfInfo({
          pages: 1,
          sizeKb: Number((optimized.byteLength / 1024).toFixed(1)),
          name: 'document_resized.pdf',
        });
      } else {
        setErrorMsg('Please upload a PDF or image file for the application document.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process PDF document.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadZip = async () => {
    const entries: ZipFileEntry[] = [];
    if (photoResult) {
      entries.push({
        name: 'photo_300x300.jpg',
        data: new Uint8Array(await photoResult.blob.arrayBuffer()),
      });
    }
    if (sigResult) {
      entries.push({
        name: 'signature_300x80.jpg',
        data: new Uint8Array(await sigResult.blob.arrayBuffer()),
      });
    }
    if (pdfBytes) {
      entries.push({
        name: 'document_resized.pdf',
        data: pdfBytes,
      });
    }
    if (entries.length === 0) return;
    const zipBlob = buildZipBlob(entries);
    downloadBlob(zipBlob, 'govt-job-pack.zip');
  };

  const readyCount =
    (photoResult ? 1 : 0) + (sigResult ? 1 : 0) + (pdfBytes ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Teletalk & BD Govt Job Bundle ({readyCount}/3 files ready)
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Exact 300×300px (≤100KB) Photo, 300×80px (≤60KB) Signature & Resized PDF in one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Reset All</span>
          </button>

          <button
            type="button"
            disabled={readyCount === 0}
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileArchive className="h-4 w-4" />
            <span>Download All (govt-job-pack.zip)</span>
          </button>
        </div>
      </div>

      {errorMsg ? (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Card 1: Photo 300x300 <=100KB */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                1. Applicant Photo
              </h3>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                300×300px ≤100KB
              </span>
            </div>

            <UniversalUploader
              accept="image/*"
              multiple={false}
              enableCamera
              label="Upload Photo"
              hint="Auto-cropped to 300×300 JPEG"
              onFiles={handlePhotoUpload}
            />

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Crop Zoom: {Math.round(photoZoom * 100)}%
              <input
                type="range"
                min={0.75}
                max={2.2}
                step={0.05}
                value={photoZoom}
                onChange={(e) => setPhotoZoom(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>

            {photoResult ? (
              <div className="flex flex-col items-center rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <img
                  src={photoResult.url}
                  alt="300x300 photo preview"
                  className="h-32 w-32 rounded-lg border border-slate-300 object-cover shadow-xs"
                />
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  300×300px • {photoResult.sizeKb} KB (≤100 KB)
                </p>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!photoResult}
            onClick={() => photoResult && downloadBlob(photoResult.blob, 'photo_300x300.jpg')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download photo_300x300.jpg</span>
          </button>
        </div>

        {/* Card 2: Signature 300x80 <=60KB + White-BG Auto Cleaner */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                2. Signature + White Cleaner
              </h3>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                300×80px ≤60KB
              </span>
            </div>

            <UniversalUploader
              accept="image/*"
              multiple={false}
              enableCamera
              label="Upload Signature"
              hint="Removes paper shadow automatically"
              onFiles={handleSigUpload}
            />

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40 space-y-2">
              <label className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                  White-Background Auto-Cleaner
                </span>
                <input
                  type="checkbox"
                  checked={cleanSigBg}
                  onChange={(e) => setCleanSigBg(e.target.checked)}
                  className="h-4 w-4 rounded text-indigo-600"
                />
              </label>

              {cleanSigBg ? (
                <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                  Paper Cleanup Cutoff: {sigThreshold}
                  <input
                    type="range"
                    min={110}
                    max={235}
                    step={2}
                    value={sigThreshold}
                    onChange={(e) => setSigThreshold(Number(e.target.value))}
                    className="mt-1 w-full accent-indigo-600"
                  />
                </label>
              ) : null}
            </div>

            {sigResult ? (
              <div className="flex flex-col items-center rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <img
                  src={sigResult.url}
                  alt="300x80 signature preview"
                  className="h-14 w-auto rounded border border-slate-300 bg-white shadow-xs"
                />
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  300×80px • {sigResult.sizeKb} KB (≤60 KB)
                </p>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!sigResult}
            onClick={() => sigResult && downloadBlob(sigResult.blob, 'signature_300x80.jpg')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download signature_300x80.jpg</span>
          </button>
        </div>

        {/* Card 3: Document PDF Resize */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                3. Certificate / NID PDF
              </h3>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                A4 Optimized PDF
              </span>
            </div>

            <UniversalUploader
              accept=".pdf,application/pdf,image/*"
              multiple={false}
              enableCamera
              label="Upload PDF or Scan Image"
              hint="Normalizes to clean A4 PDF"
              onFiles={handleDocUpload}
            />

            {busy ? (
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Optimizing PDF with pdf-lib...
              </p>
            ) : null}

            {pdfInfo ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                  document_resized.pdf ready
                </p>
                <p className="mt-1 text-emerald-700 dark:text-emerald-300">
                  Source: {docFile?.name} ({docFile ? formatBytes(docFile.size) : ''}) →{' '}
                  {pdfInfo.pages} page(s), {pdfInfo.sizeKb} KB
                </p>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!pdfBytes}
            onClick={() =>
              pdfBytes &&
              downloadBlob(
                new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
                'document_resized.pdf',
              )
            }
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download document_resized.pdf</span>
          </button>
        </div>
      </div>
    </div>
  );
}
