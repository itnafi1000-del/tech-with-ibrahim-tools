import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import {
  applyOtsuThreshold,
  applyPhotoAdjustments,
  applySauvolaThreshold,
  blurRegions,
  chromaEdgeRemoveBg,
  compressToTargetKb,
  imageToAscii,
  imageToEmojiMosaic,
  removeGeminiWatermark,
  upscaleCanvasLanczos,
  warpPerspectiveHomography,
} from '../../src/engines/image';
import {
  canvasesToA4Pdf,
  compressPdf,
  createZipBlob,
  extractPdfPages,
  formatBytes,
  imagesToPdf,
  mergePdfs,
  nidToA4Pdf,
  organizePdfPages,
  parsePageRanges,
  parseSplitGroups,
  removePdfPages,
  splitPdf,
} from '../../src/engines/pdf';
import {
  PRIVACY_WIPE_EVENT,
  SHOP_STORAGE_KEYS,
  THEME_LOCAL_STORAGE_KEY,
  triggerCustomerPrivacyWipe,
} from '../../src/lib/storage';

const WORKSPACE_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

// Mock idb-keyval with an in-memory Map to empirically verify key selection in triggerCustomerPrivacyWipe
const memIdb = new Map<IDBValidKey, unknown>();
vi.mock('idb-keyval', () => ({
  get: vi.fn(async (k: IDBValidKey) => memIdb.get(k)),
  set: vi.fn(async (k: IDBValidKey, v: unknown) => {
    memIdb.set(k, v);
  }),
  del: vi.fn(async (k: IDBValidKey) => {
    memIdb.delete(k);
  }),
  keys: vi.fn(async () => Array.from(memIdb.keys())),
}));

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function makeSolidImage(
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): ImageData {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
  return new ImageData(data, w, h);
}

function assertNoNaN(img: ImageData) {
  for (let i = 0; i < img.data.length; i++) {
    expect(Number.isNaN(img.data[i])).toBe(false);
  }
}

describe('Gate 2 Challenger: 71-Tool Completeness, English UI & Worker Type Hygiene', () => {
  it('scans all src/tools, src/components, src/pages, and worker/ for stubs, leaked Bangla UI, secrets, and Env any', () => {
    const srcFiles = walkTsFiles(path.join(WORKSPACE_ROOT, 'src'));
    const workerFiles = walkTsFiles(path.join(WORKSPACE_ROOT, 'worker'));

    const stubRegex = /\b(coming\s*soon|not\s*implemented|under\s*construction|fixme|xxx)\b|\btodo\b/i;
    const anyRegex = /:\s*any\b|\bas\s+any\b|<any>/;
    const secretRegex =
      /(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|-----BEGIN (RSA|EC|PRIVATE) KEY-----)/;
    const banglaRegex = /[\u0980-\u09FF]/;

    // Exclude Taka currency sign U+09F3 which appears in invoice/cash-memo currency formatting
    const banglaNonCurrencyRegex = /[\u0980-\u09F2\u09F4-\u09FF]/;
    const allowedBanglaFiles = new Set([
      'src/engines/bangla/avro.ts',
      'src/engines/bangla/bijoy.ts',
      'src/engines/bangla/reverse.ts',
      'src/tools/studio/bangla-form-templates.tsx',
      'src/tools/studio/bangla-compose-pad.tsx',
      'src/tools/text/banglish-to-bangla.tsx',
      'src/tools/text/bangla-to-banglish.tsx',
      'src/tools/text/unicode-bijoy.tsx',
      'src/tools/image/img-text-extractor.tsx',
      'src/tools/bd/bd-nid-reader.tsx',
    ]);

    for (const file of [...srcFiles, ...workerFiles]) {
      const rel = path.relative(WORKSPACE_ROOT, file).replace(/\\/g, '/');
      const content = readFileSync(file, 'utf8');

      expect(stubRegex.test(content), `Stub/TODO marker found in ${rel}`).toBe(false);
      expect(anyRegex.test(content), `Explicit any type found in ${rel}`).toBe(false);
      expect(secretRegex.test(content), `Hardcoded secret pattern found in ${rel}`).toBe(false);

      if (!allowedBanglaFiles.has(rel)) {
        expect(
          banglaNonCurrencyRegex.test(content),
          `Unexpected Bangla text outside Bangla-functional files in ${rel}`,
        ).toBe(false);
      }
      // Verify no bangla leaked into components/pages
      if (rel.startsWith('src/components/') || rel.startsWith('src/pages/')) {
        expect(banglaRegex.test(content), `Bangla character leaked in ${rel}`).toBe(false);
      }
    }

    const envDts = path.join(WORKSPACE_ROOT, 'worker', 'env.d.ts');
    expect(existsSync(envDts)).toBe(true);
    expect(anyRegex.test(readFileSync(envDts, 'utf8'))).toBe(false);
  });
});

describe('Gate 2 Challenger: Image DSP Boundary Probes', () => {
  it('applySauvolaThreshold & applyOtsuThreshold handle uniform white, black, and 1x1 images without NaN', () => {
    const white = applySauvolaThreshold(makeSolidImage(16, 16, 255, 255, 255));
    assertNoNaN(white);
    expect(white.data[0]).toBe(255);

    const black = applySauvolaThreshold(makeSolidImage(16, 16, 0, 0, 0));
    assertNoNaN(black);
    expect(black.data[0]).toBe(0);

    const oneWhite = applySauvolaThreshold(makeSolidImage(1, 1, 255, 255, 255));
    assertNoNaN(oneWhite);
    expect(oneWhite.data[0]).toBe(255);

    const oneBlack = applySauvolaThreshold(makeSolidImage(1, 1, 0, 0, 0));
    assertNoNaN(oneBlack);
    expect(oneBlack.data[0]).toBe(0);

    const oneMid = applySauvolaThreshold(makeSolidImage(1, 1, 128, 128, 128), 0, 0.2);
    assertNoNaN(oneMid);
    expect([0, 255]).toContain(oneMid.data[0]);

    const otsuWhite = applyOtsuThreshold(makeSolidImage(1, 1, 255, 255, 255));
    assertNoNaN(otsuWhite);
    const otsuBlack = applyOtsuThreshold(makeSolidImage(1, 1, 0, 0, 0));
    assertNoNaN(otsuBlack);
  });

  it('warpPerspectiveHomography handles degenerate/collinear/duplicate corners and 1x1 output', () => {
    const src = makeSolidImage(20, 20, 100, 150, 200);

    // 4 collinear corners -> singular system -> throws Degenerate
    expect(() =>
      warpPerspectiveHomography(
        src,
        [
          { x: 0, y: 5 },
          { x: 5, y: 5 },
          { x: 10, y: 5 },
          { x: 15, y: 5 },
        ],
        10,
        10,
      ),
    ).toThrow(/Degenerate/i);

    // Duplicate corners -> throws Degenerate
    expect(() =>
      warpPerspectiveHomography(
        src,
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 19, y: 19 },
          { x: 0, y: 19 },
        ],
        10,
        10,
      ),
    ).toThrow(/Degenerate/i);

    // 3 collinear corners [(0,0), (10,0), (19,0)] + (5,19) -> degenerate quad -> must throw
    expect(() =>
      warpPerspectiveHomography(
        src,
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 19, y: 0 },
          { x: 5, y: 19 },
        ],
        10,
        10,
      ),
    ).toThrow(/Degenerate/i);

    const tinyOut = warpPerspectiveHomography(
      src,
      [
        { x: 0, y: 0 },
        { x: 19, y: 0 },
        { x: 19, y: 19 },
        { x: 0, y: 19 },
      ],
      1,
      1,
    );
    expect(tinyOut.width).toBe(1);
    expect(tinyOut.height).toBe(1);
    assertNoNaN(tinyOut);

    const bowtie = warpPerspectiveHomography(
      src,
      [
        { x: 0, y: 0 },
        { x: 19, y: 19 },
        { x: 19, y: 0 },
        { x: 0, y: 19 },
      ],
      10,
      10,
    );
    expect(bowtie.width).toBe(10);
    assertNoNaN(bowtie);
  });

  it('removeGeminiWatermark handles small images (1x1..20x20) and out-of-bounds regions cleanly', () => {
    for (const dim of [1, 3, 7, 8, 12, 20]) {
      const img = makeSolidImage(dim, dim, 50, 80, 120);
      const out = removeGeminiWatermark(img);
      expect(out.width).toBe(dim);
      expect(out.height).toBe(dim);
      assertNoNaN(out);
    }

    const img20 = makeSolidImage(20, 20, 50, 80, 120);
    const oob = removeGeminiWatermark(img20, { x: 100, y: 100, width: 10, height: 10 });
    expect(oob.width).toBe(20);
    const neg = removeGeminiWatermark(img20, { x: -10, y: -10, width: 5, height: 5 });
    expect(neg.width).toBe(20);
  });

  it('compressToTargetKb handles tiny targets (0, -5, 1KB, NaN) accurately', async () => {
    const origToBlob = HTMLCanvasElement.prototype.toBlob;
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
    ) {
      if (type === '2d') {
        return {
          imageSmoothingEnabled: true,
          imageSmoothingQuality: 'high',
          drawImage: () => {},
        } as unknown as CanvasRenderingContext2D;
      }
      return null;
    } as typeof HTMLCanvasElement.prototype.getContext;

    HTMLCanvasElement.prototype.toBlob = function (
      this: HTMLCanvasElement,
      cb: BlobCallback,
      mime = 'image/jpeg',
      quality = 0.92,
    ) {
      const areaFactor = (this.width * this.height) / (200 * 200);
      const size = Math.max(2500, Math.round((5000 + quality * 80000) * areaFactor));
      cb(new Blob([new Uint8Array(size)], { type: mime }));
    };

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 200;
      canvas.height = 200;

      const r1 = await compressToTargetKb(canvas, 1, 'image/jpeg');
      expect(r1.hitTarget).toBe(false);
      expect(r1.blob.size).toBeGreaterThan(1024);

      const r0 = await compressToTargetKb(canvas, 0, 'image/jpeg');
      expect(r0.hitTarget).toBe(false);

      const rNeg = await compressToTargetKb(canvas, -5, 'image/webp');
      expect(rNeg.hitTarget).toBe(false);

      // Regression: NaN targetKb must NOT report hitTarget: true
      const rNan = await compressToTargetKb(canvas, Number.NaN, 'image/jpeg');
      expect(rNan.hitTarget).toBe(false);
    } finally {
      HTMLCanvasElement.prototype.toBlob = origToBlob;
      HTMLCanvasElement.prototype.getContext = origGetContext;
    }
  });

  it('upscaleCanvasLanczos, chromaEdgeRemoveBg, blurRegions, photoAdjustments, ascii, emoji handle 1x1 cleanly', () => {
    const one = makeSolidImage(1, 1, 120, 60, 200);
    expect(upscaleCanvasLanczos(one, 2).width).toBe(2);
    expect(upscaleCanvasLanczos(one, 0).width).toBe(1);
    expect(chromaEdgeRemoveBg(one).width).toBe(1);
    expect(blurRegions(one, [{ x: 0, y: 0, width: 10, height: 10, mode: 'blur' }]).width).toBe(1);
    expect(blurRegions(one, [{ x: 0, y: 0, width: 10, height: 10, mode: 'pixelate' }]).width).toBe(1);
    expect(applyPhotoAdjustments(one, { preset: 'vivid', vignette: 50 }).width).toBe(1);
    expect(imageToAscii(one, 10).length).toBeGreaterThan(0);
    expect(imageToEmojiMosaic(one, 4).length).toBeGreaterThan(0);
  });
});

describe('Gate 2 Challenger: PDF Ops Empty & Invalid Input Boundaries', () => {
  it('handles empty, out-of-range, and corrupt PDF inputs safely', async () => {
    const invalid = new TextEncoder().encode('not-a-pdf');
    const empty = new Uint8Array(0);

    await expect(mergePdfs([])).rejects.toThrow(/At least one PDF/i);
    await expect(mergePdfs([empty])).rejects.toThrow();
    await expect(mergePdfs([invalid])).rejects.toThrow();

    const doc = await PDFDocument.create();
    doc.addPage([200, 200]);
    doc.addPage([200, 200]);
    const validPdf = await doc.save();

    await expect(extractPdfPages(validPdf, [])).rejects.toThrow(/Select at least one page/i);
    await expect(extractPdfPages(validPdf, [99, 0, -1])).rejects.toThrow(/No valid page/i);
    await expect(extractPdfPages(invalid, [1])).rejects.toThrow();

    await expect(removePdfPages(validPdf, [1, 2])).rejects.toThrow(/Cannot remove every page/i);
    await expect(removePdfPages(invalid, [1])).rejects.toThrow();

    expect(await splitPdf(validPdf, [])).toEqual([]);
    expect(await splitPdf(validPdf, [[99]])).toEqual([]);
    await expect(splitPdf(invalid, [[1]])).rejects.toThrow();

    await expect(organizePdfPages(validPdf, [])).rejects.toThrow(/empty PDF/i);
    await expect(
      organizePdfPages(validPdf, [{ pageIndex0: 99, rotationDelta: 0 }]),
    ).rejects.toThrow(/No valid pages/i);

    await expect(
      imagesToPdf([], { pageSize: 'A4', orientation: 'auto', marginPt: 10 }),
    ).rejects.toThrow(/at least one image/i);
    await expect(nidToA4Pdf(null, null, { zoomPercent: 100 })).rejects.toThrow(/at least/i);
    await expect(canvasesToA4Pdf([])).rejects.toThrow(/No pages/i);
    await expect(compressPdf(invalid, { mode: 'structure' })).rejects.toThrow();

    expect(parsePageRanges('', 5)).toEqual([]);
    expect(parsePageRanges('1-3', 0)).toEqual([]);
    expect(parsePageRanges('abc, 0, -2, 99', 5)).toEqual([]);
    expect(parseSplitGroups('', 5)).toEqual([]);
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
    expect(createZipBlob([]).size).toBe(22);
  });
});

describe('Gate 2 Challenger: Shop Mode Privacy Wipe Boundaries', () => {
  it('triggerCustomerPrivacyWipe clears twi:customer:* & sessionStorage while preserving shop profile, cash ledger, pins, pack meta & theme', async () => {
    memIdb.clear();
    window.localStorage.clear();
    window.sessionStorage.clear();

    // Seed customer/session data that MUST be wiped
    memIdb.set('twi:customer:photo-1', { data: 'secret-nid' });
    memIdb.set('twi:customer:cv-upload', { name: 'applicant' });
    window.localStorage.setItem('twi:customer:cv-draft', '{"fullName":"Customer"}');
    window.localStorage.setItem('twi:session:last-tab', 'studio');
    window.sessionStorage.setItem('temp-key', 'temp-val');

    // Seed shop/pack/theme data that MUST survive untouched
    const shopProfile = { shopName: 'Ibrahim Cyber Cafe', ownerName: 'Ibrahim' };
    const cashLedger = [{ id: '1', totalAmount: 500 }];
    const pins = ['photo-print-sheet', 'id-print-studio'];
    const offlineMeta = { tesseractCoreReady: true, totalBytesCached: 12345 };
    memIdb.set(SHOP_STORAGE_KEYS.profile, shopProfile);
    memIdb.set(SHOP_STORAGE_KEYS.cashLedger, cashLedger);
    memIdb.set(SHOP_STORAGE_KEYS.pins, pins);
    memIdb.set(SHOP_STORAGE_KEYS.mode, true);
    memIdb.set(SHOP_STORAGE_KEYS.courierTokens, { pathaoToken: 'tok-123' });
    memIdb.set(SHOP_STORAGE_KEYS.customTemplates, [{ id: 't1' }]);
    memIdb.set(SHOP_STORAGE_KEYS.offlinePackMeta, offlineMeta);
    window.localStorage.setItem(THEME_LOCAL_STORAGE_KEY, 'dark');

    let eventDetail: unknown = null;
    const listener = (e: Event) => {
      eventDetail = (e as CustomEvent).detail;
    };
    window.addEventListener(PRIVACY_WIPE_EVENT, listener);

    const res = await triggerCustomerPrivacyWipe();
    window.removeEventListener(PRIVACY_WIPE_EVENT, listener);

    expect(res.wipedIdbKeys).toBe(2);
    expect(res.wipedLocalKeys).toBe(2);
    expect(eventDetail).toMatchObject({ wipedIdbKeys: 2, wipedLocalKeys: 2 });

    expect(memIdb.has('twi:customer:photo-1')).toBe(false);
    expect(memIdb.has('twi:customer:cv-upload')).toBe(false);
    expect(window.localStorage.getItem('twi:customer:cv-draft')).toBeNull();
    expect(window.localStorage.getItem('twi:session:last-tab')).toBeNull();
    expect(window.sessionStorage.length).toBe(0);

    expect(memIdb.get(SHOP_STORAGE_KEYS.profile)).toEqual(shopProfile);
    expect(memIdb.get(SHOP_STORAGE_KEYS.cashLedger)).toEqual(cashLedger);
    expect(memIdb.get(SHOP_STORAGE_KEYS.pins)).toEqual(pins);
    expect(memIdb.get(SHOP_STORAGE_KEYS.mode)).toBe(true);
    expect(memIdb.get(SHOP_STORAGE_KEYS.courierTokens)).toEqual({ pathaoToken: 'tok-123' });
    expect(memIdb.get(SHOP_STORAGE_KEYS.customTemplates)).toEqual([{ id: 't1' }]);
    expect(memIdb.get(SHOP_STORAGE_KEYS.offlinePackMeta)).toEqual(offlineMeta);
    expect(window.localStorage.getItem(THEME_LOCAL_STORAGE_KEY)).toBe('dark');
  });
});
