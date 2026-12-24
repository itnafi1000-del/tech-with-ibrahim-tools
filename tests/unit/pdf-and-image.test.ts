import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  applyOtsuThreshold,
  applySauvolaThreshold,
  chromaEdgeRemoveBg,
  compressToTargetKb,
  removeGeminiWatermark,
  upscaleCanvasLanczos,
  warpPerspectiveHomography,
} from '../../src/engines/image';
import {
  createZipBlob,
  extractPdfPages,
  mergePdfs,
  nidToA4Pdf,
  organizePdfPages,
  parsePageRanges,
  parseSplitGroups,
  removePdfPages,
  splitPdf,
} from '../../src/engines/pdf';

async function makeTestPdf(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([400 + i * 20, 600]);
    page.drawText(`Page ${i + 1}`, { x: 40, y: 520 });
  }
  return doc.save();
}

// Minimal valid 1x1 transparent PNG
const TINY_PNG_BYTES = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  ),
  (c) => c.charCodeAt(0),
);

function makePatternImageData(width: number, height: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const isDark = x >= 4 && x < width - 4 && y >= 4 && y < height - 4;
      const v = isDark ? 25 : 240;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  return new ImageData(data, width, height);
}

describe('PDF Operations (pdf-lib)', () => {
  it('parses page ranges and split groups cleanly', () => {
    expect(parsePageRanges('1-3, 5, 8-7', 10)).toEqual([1, 2, 3, 5, 8, 7]);
    expect(parseSplitGroups('1-2, 3-4, 5', 5)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('merges, extracts, removes, splits, and organizes PDF pages', async () => {
    const pdfA = await makeTestPdf(2);
    const pdfB = await makeTestPdf(3);

    const mergedBytes = await mergePdfs([pdfA, pdfB]);
    const mergedDoc = await PDFDocument.load(mergedBytes);
    expect(mergedDoc.getPageCount()).toBe(5);

    const extractedBytes = await extractPdfPages(mergedBytes, [1, 3, 5]);
    const extractedDoc = await PDFDocument.load(extractedBytes);
    expect(extractedDoc.getPageCount()).toBe(3);

    const removedBytes = await removePdfPages(mergedBytes, [2, 4]);
    const removedDoc = await PDFDocument.load(removedBytes);
    expect(removedDoc.getPageCount()).toBe(3);

    const splits = await splitPdf(mergedBytes, [
      [1, 2],
      [3, 4, 5],
    ]);
    expect(splits).toHaveLength(2);
    expect((await PDFDocument.load(splits[0].bytes)).getPageCount()).toBe(2);
    expect((await PDFDocument.load(splits[1].bytes)).getPageCount()).toBe(3);

    const organizedBytes = await organizePdfPages(mergedBytes, [
      { pageIndex0: 4, rotationDelta: 90 },
      { pageIndex0: 0, rotationDelta: 180 },
    ]);
    const organizedDoc = await PDFDocument.load(organizedBytes);
    expect(organizedDoc.getPageCount()).toBe(2);
    expect(organizedDoc.getPage(0).getRotation().angle).toBe(90);
    expect(organizedDoc.getPage(1).getRotation().angle).toBe(180);
  });

  it('creates an A4 PDF with front & back NID images', async () => {
    const a4Bytes = await nidToA4Pdf(
      { bytes: TINY_PNG_BYTES, mime: 'image/png' },
      { bytes: TINY_PNG_BYTES, mime: 'image/png' },
      { zoomPercent: 100 },
    );
    const doc = await PDFDocument.load(a4Bytes);
    expect(doc.getPageCount()).toBe(1);
    const size = doc.getPage(0).getSize();
    expect(size.width).toBeCloseTo(595.28, 1);
    expect(size.height).toBeCloseTo(841.89, 1);
  });

  it('builds a valid PKZip Store archive with local & central headers', async () => {
    const blob = createZipBlob([
      { name: 'hello.txt', data: new TextEncoder().encode('hello') },
      { name: 'img.png', data: TINY_PNG_BYTES },
    ]);
    const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
    const bytes = new Uint8Array(buf);
    // PK\x03\x04 local file header signature
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);
  });
});

describe('Image DSP & Binary-Search Compression Engines', () => {
  it('binary-searches JPEG/WebP quality to hit target KB', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 300;
    canvas.toBlob = ((cb: BlobCallback, mime = 'image/jpeg', quality = 0.92) => {
      // Simulate realistic monotonic byte size wrt quality and canvas area
      const areaFactor = (canvas.width * canvas.height) / (300 * 300);
      const size = Math.max(1024, Math.round((8000 + quality * 150000) * areaFactor));
      cb(new Blob([new Uint8Array(size)], { type: mime }));
    }) as typeof canvas.toBlob;

    const result = await compressToTargetKb(canvas, 60, 'image/jpeg');
    expect(result.hitTarget).toBe(true);
    expect(result.sizeKb).toBeLessThanOrEqual(60);
    expect(result.quality).toBeGreaterThanOrEqual(0.05);
    expect(result.quality).toBeLessThanOrEqual(0.98);
  });

  it('applies Sauvola and Otsu adaptive thresholding producing binary 0/255 output', () => {
    const src = makePatternImageData(24, 24);
    const sauvola = applySauvolaThreshold(src, 9, 0.2);
    const otsu = applyOtsuThreshold(src);

    expect(sauvola.width).toBe(24);
    expect(otsu.width).toBe(24);

    for (let i = 0; i < otsu.data.length; i += 4) {
      expect([0, 255]).toContain(otsu.data[i]);
      expect([0, 255]).toContain(sauvola.data[i]);
    }
    // Corner pixel (light 240) -> white (255), center pixel (dark 25) -> black (0)
    expect(otsu.data[0]).toBe(255);
    const centerIdx = (12 * 24 + 12) * 4;
    expect(otsu.data[centerIdx]).toBe(0);
  });

  it('upscales ImageData using multi-tap Lanczos resampling', () => {
    const src = makePatternImageData(12, 10);
    const upscaled = upscaleCanvasLanczos(src, 2, 0.25);
    expect(upscaled.width).toBe(24);
    expect(upscaled.height).toBe(20);
    expect(upscaled.data.length).toBe(24 * 20 * 4);
  });

  it('warps 4 corners using perspective homography', () => {
    const src = makePatternImageData(20, 20);
    const warped = warpPerspectiveHomography(
      src,
      [
        { x: 0, y: 0 },
        { x: 19, y: 0 },
        { x: 19, y: 19 },
        { x: 0, y: 19 },
      ],
      16,
      16,
    );
    expect(warped.width).toBe(16);
    expect(warped.height).toBe(16);
    expect(warped.data[0]).toBeGreaterThan(200);
  });

  it('cleans corner watermark pixels without corrupting outer pixels', () => {
    const width = 32;
    const height = 32;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 60;
      data[i + 1] = 80;
      data[i + 2] = 100;
      data[i + 3] = 255;
    }
    // Paint bright watermark spot in bottom-right corner
    for (let y = 24; y < 29; y++) {
      for (let x = 24; x < 29; x++) {
        const idx = (y * width + x) * 4;
        data[idx] = 240;
        data[idx + 1] = 240;
        data[idx + 2] = 240;
      }
    }
    const img = new ImageData(data, width, height);
    const cleaned = removeGeminiWatermark(img, {
      x: 20,
      y: 20,
      width: 12,
      height: 12,
    });

    const spotIdx = (26 * width + 26) * 4;
    expect(cleaned.data[spotIdx]).toBeLessThan(200);
    expect(cleaned.data[0]).toBe(60);
  });

  it('removes solid border background via chromaEdgeRemoveBg', () => {
    const width = 20;
    const height = 20;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const isSubject = x >= 6 && x <= 13 && y >= 6 && y <= 13;
        data[idx] = isSubject ? 220 : 20;
        data[idx + 1] = isSubject ? 40 : 220;
        data[idx + 2] = isSubject ? 40 : 40;
        data[idx + 3] = 255;
      }
    }
    const img = new ImageData(data, width, height);
    const cutout = chromaEdgeRemoveBg(img, { tolerance: 36, feather: 10 });

    // Border pixel becomes transparent
    expect(cutout.data[3]).toBe(0);
    // Center red subject pixel remains opaque
    const centerIdx = (10 * width + 10) * 4;
    expect(cutout.data[centerIdx + 3]).toBe(255);
  });
});
