import { PDFDocument, PageSizes, degrees } from 'pdf-lib';
import {
  canvasToBlob,
  loadPdfJsDocument,
  renderPdfPageToCanvas,
} from './pdfJsRender';

export const MM_TO_PT = 72 / 25.4;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / 1024 ** exp;
  return `${val.toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
}

export function triggerDownload(
  data: Blob | Uint8Array,
  filename: string,
  mime = 'application/pdf',
): void {
  const blob =
    data instanceof Blob
      ? data
      : new Blob([new Uint8Array(data)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Parse a 1-based page specification like "1-3, 5, 8-10" into sorted unique 1-based page numbers.
 */
export function parsePageRanges(input: string, totalPages: number): number[] {
  if (totalPages < 1) return [];
  const trimmed = input.trim();
  if (!trimmed) return [];

  const result: number[] = [];
  const seen = new Set<number>();

  const parts = trimmed.split(/[,;]+/);
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      let start = Number(rangeMatch[1]);
      let end = Number(rangeMatch[2]);
      if (Number.isNaN(start) || Number.isNaN(end)) continue;
      start = Math.max(1, Math.min(totalPages, start));
      end = Math.max(1, Math.min(totalPages, end));
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        if (!seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
    } else if (/^\d+$/.test(part)) {
      const p = Number(part);
      if (p >= 1 && p <= totalPages && !seen.has(p)) {
        seen.add(p);
        result.push(p);
      }
    }
  }

  return result;
}

/**
 * Parse split groups like "1-3, 4-6, 7" into arrays of 1-based page numbers.
 */
export function parseSplitGroups(input: string, totalPages: number): number[][] {
  if (totalPages < 1) return [];
  const parts = input
    .split(/[,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const groups: number[][] = [];
  for (const part of parts) {
    const pages = parsePageRanges(part, totalPages);
    if (pages.length > 0) {
      groups.push(pages);
    }
  }
  return groups;
}

export async function mergePdfs(buffers: Uint8Array[]): Promise<Uint8Array> {
  if (buffers.length === 0) {
    throw new Error('At least one PDF file is required to merge.');
  }
  const merged = await PDFDocument.create();

  for (const buf of buffers) {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    for (const page of copied) {
      merged.addPage(page);
    }
  }

  return merged.save({ useObjectStreams: true });
}

export async function extractPdfPages(
  bytes: Uint8Array,
  pages1Based: number[],
): Promise<Uint8Array> {
  if (pages1Based.length === 0) {
    throw new Error('Select at least one page to extract.');
  }
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const validIndices = pages1Based
    .filter((p) => p >= 1 && p <= total)
    .map((p) => p - 1);

  if (validIndices.length === 0) {
    throw new Error('No valid page numbers selected.');
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, validIndices);
  for (const page of copied) {
    out.addPage(page);
  }
  return out.save({ useObjectStreams: true });
}

export async function removePdfPages(
  bytes: Uint8Array,
  pagesToRemove1Based: number[],
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const removeSet = new Set(pagesToRemove1Based);
  const keepIndices: number[] = [];

  for (let p = 1; p <= total; p++) {
    if (!removeSet.has(p)) {
      keepIndices.push(p - 1);
    }
  }

  if (keepIndices.length === 0) {
    throw new Error('Cannot remove every page from the PDF.');
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, keepIndices);
  for (const page of copied) {
    out.addPage(page);
  }
  return out.save({ useObjectStreams: true });
}

export async function splitPdf(
  bytes: Uint8Array,
  groups1Based: number[][],
): Promise<{ label: string; bytes: Uint8Array }[]> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const outputs: { label: string; bytes: Uint8Array }[] = [];

  for (let i = 0; i < groups1Based.length; i++) {
    const group = groups1Based[i].filter((p) => p >= 1 && p <= total);
    if (group.length === 0) continue;

    const out = await PDFDocument.create();
    const copied = await out.copyPages(
      src,
      group.map((p) => p - 1),
    );
    for (const page of copied) {
      out.addPage(page);
    }
    const saved = await out.save({ useObjectStreams: true });
    const label =
      group.length === 1
        ? `page-${group[0]}`
        : `pages-${group[0]}-to-${group[group.length - 1]}`;
    outputs.push({ label, bytes: saved });
  }

  return outputs;
}

export interface OrganizePageOp {
  pageIndex0: number;
  rotationDelta: 0 | 90 | 180 | 270;
}

export async function organizePdfPages(
  bytes: Uint8Array,
  ops: OrganizePageOp[],
): Promise<Uint8Array> {
  if (ops.length === 0) {
    throw new Error('Cannot save an empty PDF with 0 pages.');
  }
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const out = await PDFDocument.create();

  for (const op of ops) {
    if (op.pageIndex0 < 0 || op.pageIndex0 >= total) continue;
    const [copied] = await out.copyPages(src, [op.pageIndex0]);
    if (op.rotationDelta !== 0) {
      const currentAngle = copied.getRotation().angle;
      copied.setRotation(degrees((currentAngle + op.rotationDelta) % 360));
    }
    out.addPage(copied);
  }

  if (out.getPageCount() === 0) {
    throw new Error('No valid pages remaining after reorganization.');
  }

  return out.save({ useObjectStreams: true });
}

export async function compressPdf(
  bytes: Uint8Array,
  options: {
    mode: 'structure' | 'rasterize';
    dpi?: number;
    jpegQuality?: number;
    onProgress?: (current: number, total: number) => void;
  },
): Promise<Uint8Array> {
  if (options.mode === 'structure') {
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    src.setProducer('Tech With Ibrahim Tools');
    src.setCreator('Tech With Ibrahim Tools');
    return src.save({
      useObjectStreams: true,
      addDefaultPage: false,
      objectsPerTick: 100,
    });
  }

  const dpi = Math.max(60, Math.min(240, options.dpi ?? 120));
  const jpegQuality = Math.max(0.2, Math.min(0.95, options.jpegQuality ?? 0.65));

  const jsDoc = await loadPdfJsDocument(bytes);
  const out = await PDFDocument.create();

  try {
    const total = jsDoc.numPages;
    for (let p = 1; p <= total; p++) {
      options.onProgress?.(p, total);
      const page = await jsDoc.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const ptWidth = baseViewport.width;
      const ptHeight = baseViewport.height;
      page.cleanup();

      const canvas = await renderPdfPageToCanvas(jsDoc, p, { dpi });
      const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', jpegQuality);
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await out.embedJpg(jpgBytes);

      const pdfPage = out.addPage([ptWidth, ptHeight]);
      pdfPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: ptWidth,
        height: ptHeight,
      });
    }
  } finally {
    await jsDoc.destroy();
  }

  return out.save({ useObjectStreams: true });
}

export interface ImagePdfInput {
  bytes: Uint8Array;
  mime: string;
  width: number;
  height: number;
}

export async function embedImageForPdf(
  doc: PDFDocument,
  bytes: Uint8Array,
  mime: string,
) {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) {
    return doc.embedPng(bytes);
  }
  if (lower.includes('jpeg') || lower.includes('jpg')) {
    return doc.embedJpg(bytes);
  }
  // Convert WebP/BMP/other formats into PNG via offscreen canvas
  const blob = new Blob([new Uint8Array(bytes)], { type: mime || 'image/png' });
  const imgUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image for PDF embedding.'));
      el.src = imgUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 1;
    canvas.height = img.naturalHeight || 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to obtain 2D canvas context.');
    ctx.drawImage(img, 0, 0);
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    return doc.embedPng(pngBytes);
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export async function imagesToPdf(
  images: ImagePdfInput[],
  options: {
    pageSize: 'A4' | 'Letter' | 'Fit';
    orientation: 'portrait' | 'landscape' | 'auto';
    marginPt: number;
  },
): Promise<Uint8Array> {
  if (images.length === 0) {
    throw new Error('Add at least one image to create a PDF.');
  }

  const doc = await PDFDocument.create();
  const margin = Math.max(0, options.marginPt);

  for (const item of images) {
    const embedded = await embedImageForPdf(doc, item.bytes, item.mime);
    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW: number;
    let pageH: number;

    if (options.pageSize === 'Fit') {
      pageW = imgW + margin * 2;
      pageH = imgH + margin * 2;
    } else {
      const base =
        options.pageSize === 'Letter' ? PageSizes.Letter : PageSizes.A4;
      const isLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && imgW > imgH);
      pageW = isLandscape ? base[1] : base[0];
      pageH = isLandscape ? base[0] : base[1];
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - margin * 2);
    const availH = Math.max(10, pageH - margin * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    page.drawImage(embedded, { x, y, width: drawW, height: drawH });
  }

  return doc.save({ useObjectStreams: true });
}

export async function nidToA4Pdf(
  front: { bytes: Uint8Array; mime: string } | null,
  back: { bytes: Uint8Array; mime: string } | null,
  options: { zoomPercent: 100 | 115 },
): Promise<Uint8Array> {
  if (!front && !back) {
    throw new Error('Upload at least the front or back side of the NID card.');
  }

  const doc = await PDFDocument.create();
  const [pageW, pageH] = PageSizes.A4; // 595.28 x 841.89 pt
  const page = doc.addPage([pageW, pageH]);

  const factor = options.zoomPercent === 115 ? 1.15 : 1.0;
  const cardW = 85.6 * MM_TO_PT * factor;
  const cardH = 54.0 * MM_TO_PT * factor;
  const gapY = 20 * MM_TO_PT;
  const x = (pageW - cardW) / 2;

  if (front && back) {
    const totalHeight = cardH * 2 + gapY;
    const startY = (pageH - totalHeight) / 2;

    const frontImg = await embedImageForPdf(doc, front.bytes, front.mime);
    const backImg = await embedImageForPdf(doc, back.bytes, back.mime);

    // Top card = Front (pdf-lib y=0 is bottom-left)
    page.drawImage(frontImg, {
      x,
      y: startY + cardH + gapY,
      width: cardW,
      height: cardH,
    });
    page.drawImage(backImg, {
      x,
      y: startY,
      width: cardW,
      height: cardH,
    });
  } else {
    const single = front ?? back;
    if (single) {
      const img = await embedImageForPdf(doc, single.bytes, single.mime);
      page.drawImage(img, {
        x,
        y: (pageH - cardH) / 2,
        width: cardW,
        height: cardH,
      });
    }
  }

  return doc.save({ useObjectStreams: true });
}

export async function canvasesToA4Pdf(
  canvases: HTMLCanvasElement[],
  options: { landscape?: boolean } = {},
): Promise<Uint8Array> {
  if (canvases.length === 0) {
    throw new Error('No pages available to export.');
  }
  const doc = await PDFDocument.create();
  const pageW = options.landscape ? PageSizes.A4[1] : PageSizes.A4[0];
  const pageH = options.landscape ? PageSizes.A4[0] : PageSizes.A4[1];

  for (const canvas of canvases) {
    const pngBlob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    const bytes = new Uint8Array(await pngBlob.arrayBuffer());
    const img = await doc.embedJpg(bytes);
    const page = doc.addPage([pageW, pageH]);
    page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
  }

  return doc.save({ useObjectStreams: true });
}

// =========================================================================
// Zero-dependency PKZip Store + CRC32 archive builder for batch downloads
// =========================================================================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipBlob(
  entries: Array<{ name: string; data: Uint8Array }>,
): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, entry.data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [...localParts, ...centralParts, eocd].map(
    (u8) => new Uint8Array(u8),
  );
  return new Blob(blobParts, { type: 'application/zip' });
}
