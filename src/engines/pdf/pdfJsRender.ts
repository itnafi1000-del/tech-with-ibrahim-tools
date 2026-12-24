import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

let workerConfigured = false;

export function ensurePdfJsWorker(): void {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export async function loadPdfJsDocument(
  bytes: Uint8Array | ArrayBuffer,
): Promise<pdfjsLib.PDFDocumentProxy> {
  ensurePdfJsWorker();
  const dataCopy =
    bytes instanceof Uint8Array
      ? new Uint8Array(bytes)
      : new Uint8Array(bytes.slice(0));
  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  return loadingTask.promise;
}

export async function getPdfPageCount(
  bytes: Uint8Array | ArrayBuffer,
): Promise<number> {
  const doc = await loadPdfJsDocument(bytes);
  try {
    return doc.numPages;
  } finally {
    await doc.destroy();
  }
}

export async function renderPdfPageToCanvas(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber1Based: number,
  options: { scale?: number; dpi?: number; background?: string } = {},
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber1Based);
  const scale =
    typeof options.scale === 'number'
      ? options.scale
      : typeof options.dpi === 'number'
        ? options.dpi / 72
        : 1.5;

  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to create 2D canvas context for PDF rendering.');
  }

  if (options.background !== 'transparent') {
    ctx.fillStyle = options.background ?? '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise;

  page.cleanup();
  return canvas;
}

export async function renderAllPdfThumbnails(
  bytes: Uint8Array | ArrayBuffer,
  options: { maxWidth?: number; scale?: number } = {},
): Promise<string[]> {
  const doc = await loadPdfJsDocument(bytes);
  const results: string[] = [];
  const targetWidth = options.maxWidth ?? 220;

  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale =
        options.scale ??
        Math.min(1.5, Math.max(0.25, targetWidth / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      results.push(canvas.toDataURL('image/jpeg', 0.82));
      page.cleanup();
    }
  } finally {
    await doc.destroy();
  }

  return results;
}

export interface ExtractedPdfPageText {
  pageNumber: number;
  lines: string[];
  rawText: string;
}

export async function extractPdfTextPages(
  bytes: Uint8Array | ArrayBuffer,
): Promise<ExtractedPdfPageText[]> {
  const doc = await loadPdfJsDocument(bytes);
  const pages: ExtractedPdfPageText[] = [];

  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const textContent = await page.getTextContent();

      interface PositionedToken {
        str: string;
        x: number;
        y: number;
      }

      const tokens: PositionedToken[] = [];
      for (const item of textContent.items) {
        if ('str' in item && item.str.trim().length > 0) {
          const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
          tokens.push({
            str: item.str,
            x: Number(transform[4] ?? 0),
            y: Number(transform[5] ?? 0),
          });
        }
      }

      // Group tokens into lines by vertical coordinate (y) descending
      tokens.sort((a, b) => {
        if (Math.abs(a.y - b.y) > 4) {
          return b.y - a.y;
        }
        return a.x - b.x;
      });

      const lines: string[] = [];
      let currentLineY: number | null = null;
      let currentParts: PositionedToken[] = [];

      const flushLine = () => {
        if (currentParts.length === 0) return;
        currentParts.sort((a, b) => a.x - b.x);
        const joined = currentParts
          .map((t) => t.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (joined) {
          lines.push(joined);
        }
        currentParts = [];
      };

      for (const tok of tokens) {
        if (currentLineY === null || Math.abs(tok.y - currentLineY) <= 4) {
          if (currentLineY === null) currentLineY = tok.y;
          currentParts.push(tok);
        } else {
          flushLine();
          currentLineY = tok.y;
          currentParts.push(tok);
        }
      }
      flushLine();

      pages.push({
        pageNumber: p,
        lines,
        rawText: lines.join('\n'),
      });
      page.cleanup();
    }
  } finally {
    await doc.destroy();
  }

  return pages;
}

export interface ExtractedPdfImage {
  id: string;
  pageNumber: number;
  resourceName: string;
  width: number;
  height: number;
  kind: 'xobject' | 'inline' | 'page-render';
  dataUrl: string;
  blob: Blob;
}

function pdfImageDataToCanvas(imgObj: unknown): HTMLCanvasElement | null {
  if (!imgObj || typeof imgObj !== 'object') return null;

  // Case 1: ImageBitmap or HTMLImageElement
  if (
    (typeof ImageBitmap !== 'undefined' && imgObj instanceof ImageBitmap) ||
    (typeof HTMLImageElement !== 'undefined' && imgObj instanceof HTMLImageElement) ||
    (typeof HTMLCanvasElement !== 'undefined' && imgObj instanceof HTMLCanvasElement)
  ) {
    const w = imgObj.width;
    const h = imgObj.height;
    if (!w || !h) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(imgObj, 0, 0);
    return canvas;
  }

  // Case 2: pdf.js { width, height, data, kind }
  const candidate = imgObj as {
    width?: number;
    height?: number;
    data?: Uint8ClampedArray | Uint8Array;
    kind?: number;
    bitmap?: ImageBitmap;
  };

  if (candidate.bitmap) {
    return pdfImageDataToCanvas(candidate.bitmap);
  }

  const w = candidate.width ?? 0;
  const h = candidate.height ?? 0;
  const raw = candidate.data;
  if (!w || !h || !raw) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rgba = new Uint8ClampedArray(w * h * 4);
  const pixelCount = w * h;

  if (raw.length === pixelCount * 4) {
    rgba.set(raw);
  } else if (raw.length === pixelCount * 3) {
    for (let i = 0, j = 0; i < pixelCount; i++, j += 3) {
      const k = i * 4;
      rgba[k] = raw[j];
      rgba[k + 1] = raw[j + 1];
      rgba[k + 2] = raw[j + 2];
      rgba[k + 3] = 255;
    }
  } else if (raw.length === pixelCount) {
    for (let i = 0; i < pixelCount; i++) {
      const k = i * 4;
      const g = raw[i];
      rgba[k] = g;
      rgba[k + 1] = g;
      rgba[k + 2] = g;
      rgba[k + 3] = 255;
    }
  } else {
    return null;
  }

  const imgData = new ImageData(rgba, w, h);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: 'image/png' | 'image/jpeg' | 'image/webp' = 'image/png',
  quality = 0.92,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to encode canvas into image blob.'));
        }
      },
      mime,
      quality,
    );
  });
}

export async function extractEmbeddedImagesFromPdf(
  bytes: Uint8Array | ArrayBuffer,
): Promise<{
  images: ExtractedPdfImage[];
  pageSummaries: { pageNumber: number; xObjectNames: string[]; inlineCount: number }[];
}> {
  const doc = await loadPdfJsDocument(bytes);
  const images: ExtractedPdfImage[] = [];
  const pageSummaries: { pageNumber: number; xObjectNames: string[]; inlineCount: number }[] = [];

  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      // Ensure resources/objs are populated by rendering onto a tiny scratch or calling getOperatorList
      const opList = await page.getOperatorList();
      const xObjectNames = new Set<string>();
      let inlineCount = 0;

      // Render page at 1.0 scale offscreen so pdf.js resolves all XObject image entries into page.objs
      const scratchCanvas = await renderPdfPageToCanvas(doc, p, { scale: 0.5 });
      scratchCanvas.width = 1;
      scratchCanvas.height = 1;

      for (let i = 0; i < opList.fnArray.length; i++) {
        const fn = opList.fnArray[i];
        const args = opList.argsArray[i];

        if (
          fn === pdfjsLib.OPS.paintImageXObject ||
          fn === pdfjsLib.OPS.paintImageXObjectRepeat
        ) {
          const objName = typeof args?.[0] === 'string' ? args[0] : '';
          if (objName && !xObjectNames.has(objName)) {
            xObjectNames.add(objName);
            const resolved = await new Promise<unknown>((res) => {
              try {
                if (page.objs.has(objName)) {
                  res(page.objs.get(objName));
                } else if (page.commonObjs.has(objName)) {
                  res(page.commonObjs.get(objName));
                } else {
                  res(null);
                }
              } catch {
                res(null);
              }
            });

            const canvas = pdfImageDataToCanvas(resolved);
            if (canvas) {
              const blob = await canvasToBlob(canvas, 'image/png');
              images.push({
                id: `p${p}-${objName}`,
                pageNumber: p,
                resourceName: objName,
                width: canvas.width,
                height: canvas.height,
                kind: 'xobject',
                dataUrl: canvas.toDataURL('image/png'),
                blob,
              });
            }
          }
        } else if (fn === pdfjsLib.OPS.paintInlineImageXObject) {
          inlineCount++;
          const inlineObj = args?.[0];
          const canvas = pdfImageDataToCanvas(inlineObj);
          if (canvas) {
            const blob = await canvasToBlob(canvas, 'image/png');
            images.push({
              id: `p${p}-inline-${inlineCount}`,
              pageNumber: p,
              resourceName: `Inline-${inlineCount}`,
              width: canvas.width,
              height: canvas.height,
              kind: 'inline',
              dataUrl: canvas.toDataURL('image/png'),
              blob,
            });
          }
        }
      }

      pageSummaries.push({
        pageNumber: p,
        xObjectNames: Array.from(xObjectNames),
        inlineCount,
      });

      page.cleanup();
    }
  } finally {
    await doc.destroy();
  }

  return { images, pageSummaries };
}
