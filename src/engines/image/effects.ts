import { clampByte, clampInt, createImageDataSafe } from './utils';

export interface BlurRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  mode: 'pixelate' | 'blur';
  strength?: number;
}

export function blurRegions(
  imageData: ImageData,
  regions: BlurRegion[],
): ImageData {
  const { width, height, data } = imageData;
  const out = new Uint8ClampedArray(data);
  if (width === 0 || height === 0 || regions.length === 0) {
    return createImageDataSafe(out, width, height);
  }

  for (const region of regions) {
    const x0 = clampInt(Math.floor(region.x), 0, width);
    const y0 = clampInt(Math.floor(region.y), 0, height);
    const x1 = clampInt(Math.ceil(region.x + region.width), 0, width);
    const y1 = clampInt(Math.ceil(region.y + region.height), 0, height);
    if (x1 <= x0 || y1 <= y0) continue;

    if (region.mode === 'pixelate') {
      const block = clampInt(Math.round(region.strength ?? 14), 2, 100);
      for (let by = y0; by < y1; by += block) {
        const byEnd = Math.min(y1, by + block);
        for (let bx = x0; bx < x1; bx += block) {
          const bxEnd = Math.min(x1, bx + block);
          let r = 0;
          let g = 0;
          let b = 0;
          let a = 0;
          let count = 0;

          for (let y = by; y < byEnd; y++) {
            const row = y * width;
            for (let x = bx; x < bxEnd; x++) {
              const idx = (row + x) * 4;
              r += out[idx];
              g += out[idx + 1];
              b += out[idx + 2];
              a += out[idx + 3];
              count += 1;
            }
          }

          if (count === 0) continue;
          const ar = Math.round(r / count);
          const ag = Math.round(g / count);
          const ab = Math.round(b / count);
          const aa = Math.round(a / count);

          for (let y = by; y < byEnd; y++) {
            const row = y * width;
            for (let x = bx; x < bxEnd; x++) {
              const idx = (row + x) * 4;
              out[idx] = ar;
              out[idx + 1] = ag;
              out[idx + 2] = ab;
              out[idx + 3] = aa;
            }
          }
        }
      }
    } else {
      // 3-pass separable box blur approximating Gaussian blur inside region
      const radius = clampInt(Math.round(region.strength ?? 10), 1, 50);
      const rw = x1 - x0;
      const rh = y1 - y0;
      let bufA = new Float32Array(rw * rh * 4);
      const bufB = new Float32Array(rw * rh * 4);

      for (let ly = 0; ly < rh; ly++) {
        const gy = y0 + ly;
        for (let lx = 0; lx < rw; lx++) {
          const gx = x0 + lx;
          const gIdx = (gy * width + gx) * 4;
          const lIdx = (ly * rw + lx) * 4;
          bufA[lIdx] = out[gIdx];
          bufA[lIdx + 1] = out[gIdx + 1];
          bufA[lIdx + 2] = out[gIdx + 2];
          bufA[lIdx + 3] = out[gIdx + 3];
        }
      }

      const passRadius = Math.max(1, Math.round(radius / 2));
      for (let pass = 0; pass < 3; pass++) {
        // Horizontal
        for (let ly = 0; ly < rh; ly++) {
          const row = ly * rw;
          for (let lx = 0; lx < rw; lx++) {
            const left = Math.max(0, lx - passRadius);
            const right = Math.min(rw - 1, lx + passRadius);
            const count = right - left + 1;
            let r = 0;
            let g = 0;
            let b = 0;
            let a = 0;
            for (let kx = left; kx <= right; kx++) {
              const idx = (row + kx) * 4;
              r += bufA[idx];
              g += bufA[idx + 1];
              b += bufA[idx + 2];
              a += bufA[idx + 3];
            }
            const dIdx = (row + lx) * 4;
            bufB[dIdx] = r / count;
            bufB[dIdx + 1] = g / count;
            bufB[dIdx + 2] = b / count;
            bufB[dIdx + 3] = a / count;
          }
        }

        // Vertical
        for (let ly = 0; ly < rh; ly++) {
          const top = Math.max(0, ly - passRadius);
          const bottom = Math.min(rh - 1, ly + passRadius);
          const count = bottom - top + 1;
          for (let lx = 0; lx < rw; lx++) {
            let r = 0;
            let g = 0;
            let b = 0;
            let a = 0;
            for (let ky = top; ky <= bottom; ky++) {
              const idx = (ky * rw + lx) * 4;
              r += bufB[idx];
              g += bufB[idx + 1];
              b += bufB[idx + 2];
              a += bufB[idx + 3];
            }
            const dIdx = (ly * rw + lx) * 4;
            bufA[dIdx] = r / count;
            bufA[dIdx + 1] = g / count;
            bufA[dIdx + 2] = b / count;
            bufA[dIdx + 3] = a / count;
          }
        }
      }

      for (let ly = 0; ly < rh; ly++) {
        const gy = y0 + ly;
        for (let lx = 0; lx < rw; lx++) {
          const gx = x0 + lx;
          const gIdx = (gy * width + gx) * 4;
          const lIdx = (ly * rw + lx) * 4;
          out[gIdx] = clampByte(Math.round(bufA[lIdx]));
          out[gIdx + 1] = clampByte(Math.round(bufA[lIdx + 1]));
          out[gIdx + 2] = clampByte(Math.round(bufA[lIdx + 2]));
          out[gIdx + 3] = clampByte(Math.round(bufA[lIdx + 3]));
        }
      }
    }
  }

  return createImageDataSafe(out, width, height);
}

export interface PhotoAdjustmentOptions {
  brightness?: number; // -100 to 100
  contrast?: number; // -100 to 100
  saturation?: number; // -100 to 100
  warmth?: number; // -100 to 100
  vignette?: number; // 0 to 100
  preset?: string;
}

interface PresetValues {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  sepia: number;
  fade: number;
}

const PRESETS: Record<string, Partial<PresetValues>> = {
  none: {},
  vivid: { contrast: 18, saturation: 35, brightness: 4 },
  bw: { saturation: -100, contrast: 15 },
  sepia: { sepia: 0.85, contrast: 8, warmth: 15 },
  cool: { warmth: -32, contrast: 8, saturation: 8 },
  warm: { warmth: 32, brightness: 4, saturation: 10 },
  vintage: { sepia: 0.4, fade: 18, contrast: -8, warmth: 18, vignette: 25 },
  cinematic: { contrast: 22, saturation: -15, warmth: -8, vignette: 35 },
  fade: { fade: 26, contrast: -14, saturation: -12 },
};

export function applyPhotoAdjustments(
  imageData: ImageData,
  opts: PhotoAdjustmentOptions,
): ImageData {
  const { width, height, data } = imageData;
  const out = new Uint8ClampedArray(data.length);
  if (width === 0 || height === 0) {
    return createImageDataSafe(out, width, height);
  }

  const preset = PRESETS[(opts.preset ?? 'none').toLowerCase()] ?? {};
  const brightness = (opts.brightness ?? 0) + (preset.brightness ?? 0);
  const contrast = (opts.contrast ?? 0) + (preset.contrast ?? 0);
  const saturation = (opts.saturation ?? 0) + (preset.saturation ?? 0);
  const warmth = (opts.warmth ?? 0) + (preset.warmth ?? 0);
  const vignette = Math.max(0, (opts.vignette ?? 0) + (preset.vignette ?? 0));
  const sepiaAmt = preset.sepia ?? 0;
  const fadeAmt = preset.fade ?? 0;

  const brightOffset = (brightness / 100) * 255 * 0.6;
  const cClamped = Math.max(-99, Math.min(200, contrast * 1.6));
  const contrastFactor = (259 * (cClamped + 255)) / (255 * (259 - cClamped));
  const satFactor = Math.max(0, 1 + saturation / 100);
  const warmShift = (warmth / 100) * 42;
  const vigStrength = (vignette / 100) * 0.85;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const invMaxR2 = 1 / Math.max(1, cx * cx + cy * cy);

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    const dy2 = dy * dy;
    const row = y * width;

    for (let x = 0; x < width; x++) {
      const idx = (row + x) * 4;
      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];

      // Brightness & Warmth
      r += brightOffset + warmShift;
      g += brightOffset + warmShift * 0.15;
      b += brightOffset - warmShift;

      // Contrast
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;

      // Saturation
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = luma + (r - luma) * satFactor;
      g = luma + (g - luma) * satFactor;
      b = luma + (b - luma) * satFactor;

      // Sepia matrix blend
      if (sepiaAmt > 0) {
        const sr = r * 0.393 + g * 0.769 + b * 0.189;
        const sg = r * 0.349 + g * 0.686 + b * 0.168;
        const sb = r * 0.272 + g * 0.534 + b * 0.131;
        r = r * (1 - sepiaAmt) + sr * sepiaAmt;
        g = g * (1 - sepiaAmt) + sg * sepiaAmt;
        b = b * (1 - sepiaAmt) + sb * sepiaAmt;
      }

      // Film fade lift
      if (fadeAmt > 0) {
        r = r + (fadeAmt - r * (fadeAmt / 255));
        g = g + (fadeAmt - g * (fadeAmt / 255));
        b = b + (fadeAmt - b * (fadeAmt / 255));
      }

      // Radial vignette
      if (vigStrength > 0) {
        const dx = x - cx;
        const distNorm = (dx * dx + dy2) * invMaxR2;
        const factor = Math.max(0.08, 1 - vigStrength * distNorm * distNorm);
        r *= factor;
        g *= factor;
        b *= factor;
      }

      out[idx] = clampByte(Math.round(r));
      out[idx + 1] = clampByte(Math.round(g));
      out[idx + 2] = clampByte(Math.round(b));
      out[idx + 3] = data[idx + 3];
    }
  }

  return createImageDataSafe(out, width, height);
}

export function imageToAscii(
  imageData: ImageData,
  cols = 80,
  charset = '@%#*+=-:. ',
): string {
  const { width, height, data } = imageData;
  if (width === 0 || height === 0 || charset.length === 0) return '';

  const targetCols = Math.max(1, Math.round(cols));
  const targetRows = Math.max(1, Math.round(targetCols * (height / width) * 0.5));
  const cellW = width / targetCols;
  const cellH = height / targetRows;

  const lines: string[] = [];
  const charMax = charset.length - 1;

  for (let row = 0; row < targetRows; row++) {
    const sy0 = clampInt(Math.floor(row * cellH), 0, height - 1);
    const sy1 = clampInt(Math.ceil((row + 1) * cellH), sy0 + 1, height);
    let line = '';

    for (let col = 0; col < targetCols; col++) {
      const sx0 = clampInt(Math.floor(col * cellW), 0, width - 1);
      const sx1 = clampInt(Math.ceil((col + 1) * cellW), sx0 + 1, width);

      let lumSum = 0;
      let count = 0;
      for (let y = sy0; y < sy1; y++) {
        const rOff = y * width;
        for (let x = sx0; x < sx1; x++) {
          const idx = (rOff + x) * 4;
          const alpha = data[idx + 3] / 255;
          // Composite over white for transparent pixels
          const r = data[idx] * alpha + 255 * (1 - alpha);
          const g = data[idx + 1] * alpha + 255 * (1 - alpha);
          const b = data[idx + 2] * alpha + 255 * (1 - alpha);
          lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
          count += 1;
        }
      }

      const avgLum = count > 0 ? lumSum / count : 255;
      const charIdx = clampInt(Math.round((avgLum / 255) * charMax), 0, charMax);
      line += charset[charIdx];
    }

    lines.push(line);
  }

  return lines.join('\n');
}

const EMOJI_PALETTE: Array<{ emoji: string; r: number; g: number; b: number }> = [
  { emoji: '⬛', r: 22, g: 22, b: 26 },
  { emoji: '⬜', r: 245, g: 245, b: 247 },
  { emoji: '🟥', r: 225, g: 45, b: 57 },
  { emoji: '🟧', r: 245, g: 130, b: 32 },
  { emoji: '🟨', r: 250, g: 210, b: 45 },
  { emoji: '🟩', r: 46, g: 184, b: 87 },
  { emoji: '🟦', r: 42, g: 125, b: 225 },
  { emoji: '🟪', r: 148, g: 76, b: 212 },
  { emoji: '🟫', r: 135, g: 82, b: 52 },
  { emoji: '🩶', r: 145, g: 150, b: 158 },
  { emoji: '🩷', r: 245, g: 140, b: 185 },
  { emoji: '🩵', r: 120, g: 205, b: 245 },
  { emoji: '🌑', r: 65, g: 68, b: 75 },
  { emoji: '🌕', r: 252, g: 225, b: 120 },
  { emoji: '🌲', r: 28, g: 108, b: 58 },
  { emoji: '🌊', r: 24, g: 92, b: 165 },
  { emoji: '🍒', r: 165, g: 24, b: 45 },
  { emoji: '🍑', r: 248, g: 188, b: 148 },
];

export function imageToEmojiMosaic(imageData: ImageData, cols = 32): string {
  const { width, height, data } = imageData;
  if (width === 0 || height === 0) return '';

  const targetCols = Math.max(1, Math.round(cols));
  const targetRows = Math.max(1, Math.round(targetCols * (height / width)));
  const cellW = width / targetCols;
  const cellH = height / targetRows;

  const lines: string[] = [];

  for (let row = 0; row < targetRows; row++) {
    const sy0 = clampInt(Math.floor(row * cellH), 0, height - 1);
    const sy1 = clampInt(Math.ceil((row + 1) * cellH), sy0 + 1, height);
    let line = '';

    for (let col = 0; col < targetCols; col++) {
      const sx0 = clampInt(Math.floor(col * cellW), 0, width - 1);
      const sx1 = clampInt(Math.ceil((col + 1) * cellW), sx0 + 1, width);

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;

      for (let y = sy0; y < sy1; y++) {
        const rOff = y * width;
        for (let x = sx0; x < sx1; x++) {
          const idx = (rOff + x) * 4;
          const alpha = data[idx + 3] / 255;
          rSum += data[idx] * alpha + 255 * (1 - alpha);
          gSum += data[idx + 1] * alpha + 255 * (1 - alpha);
          bSum += data[idx + 2] * alpha + 255 * (1 - alpha);
          count += 1;
        }
      }

      const avgR = count > 0 ? rSum / count : 255;
      const avgG = count > 0 ? gSum / count : 255;
      const avgB = count > 0 ? bSum / count : 255;

      let bestEmoji = '⬜';
      let bestDist = Infinity;

      for (const item of EMOJI_PALETTE) {
        const dr = avgR - item.r;
        const dg = avgG - item.g;
        const db = avgB - item.b;
        const dist = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
        if (dist < bestDist) {
          bestDist = dist;
          bestEmoji = item.emoji;
        }
      }

      line += bestEmoji;
    }

    lines.push(line);
  }

  return lines.join('\n');
}
