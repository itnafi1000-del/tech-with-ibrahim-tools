import { clampByte, clampInt, createImageDataSafe } from './utils';

export interface WatermarkRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

function defaultGeminiRegion(width: number, height: number): WatermarkRegion {
  const minDim = Math.min(width, height);
  const size = clampInt(Math.round(minDim * 0.095), 28, 136);
  const pad = clampInt(Math.round(minDim * 0.015), 4, 24);
  const rw = Math.min(width, size + pad);
  const rh = Math.min(height, size + pad);
  return {
    x: Math.max(0, width - rw),
    y: Math.max(0, height - rh),
    width: rw,
    height: rh,
  };
}

export function removeGeminiWatermark(
  imageData: ImageData,
  region?: WatermarkRegion,
): ImageData {
  const { width, height, data } = imageData;
  const out = new Uint8ClampedArray(data);
  if (width < 8 || height < 8) {
    return createImageDataSafe(out, width, height);
  }

  const box = region ?? defaultGeminiRegion(width, height);
  const rx0 = clampInt(Math.floor(box.x), 0, width - 1);
  const ry0 = clampInt(Math.floor(box.y), 0, height - 1);
  const rx1 = clampInt(Math.ceil(box.x + box.width), rx0 + 1, width);
  const ry1 = clampInt(Math.ceil(box.y + box.height), ry0 + 1, height);
  const rw = rx1 - rx0;
  const rh = ry1 - ry0;

  if (rw < 3 || rh < 3) {
    return createImageDataSafe(out, width, height);
  }

  // 1. Estimate local background luminance/color from outer border ring of the box
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let borderCount = 0;

  const sampleBorder = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    sumR += data[idx];
    sumG += data[idx + 1];
    sumB += data[idx + 2];
    borderCount += 1;
  };

  for (let x = Math.max(0, rx0 - 2); x < Math.min(width, rx1 + 2); x++) {
    if (ry0 >= 1) sampleBorder(x, ry0 - 1);
    sampleBorder(x, ry0);
    if (ry1 < height) sampleBorder(x, ry1);
  }
  for (let y = ry0; y < ry1; y++) {
    if (rx0 >= 1) sampleBorder(rx0 - 1, y);
    sampleBorder(rx0, y);
    if (rx1 < width) sampleBorder(rx1, y);
  }

  const bgR = borderCount > 0 ? sumR / borderCount : 128;
  const bgG = borderCount > 0 ? sumG / borderCount : 128;
  const bgB = borderCount > 0 ? sumB / borderCount : 128;
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

  // 2. Detect watermark mask + alpha estimate via local excess brightness
  // Mask states: 0 = known clean pixel, 1 = needs inpainting, 2 = semi-transparent unblended
  const total = rw * rh;
  const state = new Uint8Array(total);
  const alphaMap = new Float32Array(total);

  // Measure local neighborhood (outer 5x5) to avoid false positives on bright areas
  const brightDenom = Math.max(24, 255 - bgLum);

  for (let ly = 1; ly < rh - 1; ly++) {
    const gy = ry0 + ly;
    for (let lx = 1; lx < rw - 1; lx++) {
      const gx = rx0 + lx;
      const idx = (gy * width + gx) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // Estimate excess over local background
      const excess = lum - bgLum;
      const minChannelExcess = Math.min(r - bgR, g - bgG, b - bgB);
      const isNeutralBright =
        Math.max(r, g, b) - Math.min(r, g, b) < 42 && excess > 14;

      if (excess > 18 || (isNeutralBright && minChannelExcess > 12)) {
        const estAlpha = Math.min(0.95, Math.max(0.08, excess / brightDenom));
        const mIdx = ly * rw + lx;
        alphaMap[mIdx] = estAlpha;

        if (estAlpha < 0.58 && bgLum < 220) {
          // Reverse alpha blending: dst = (1 - a) * src + a * 255
          const inv = 1 / (1 - estAlpha);
          out[idx] = clampByte(Math.round((r - estAlpha * 255) * inv));
          out[idx + 1] = clampByte(Math.round((g - estAlpha * 255) * inv));
          out[idx + 2] = clampByte(Math.round((b - estAlpha * 255) * inv));
          state[mIdx] = 2;
        } else {
          state[mIdx] = 1;
        }
      }
    }
  }

  // Dilate core mask (state === 1) by 1px to remove bright halo fringes
  const dilated = new Uint8Array(state);
  for (let ly = 1; ly < rh - 1; ly++) {
    for (let lx = 1; lx < rw - 1; lx++) {
      const mIdx = ly * rw + lx;
      if (state[mIdx] === 1) {
        dilated[mIdx - 1] = 1;
        dilated[mIdx + 1] = 1;
        dilated[mIdx - rw] = 1;
        dilated[mIdx + rw] = 1;
      }
    }
  }

  // Keep outermost 1px border known so inpainting always has boundary support
  for (let lx = 0; lx < rw; lx++) {
    dilated[lx] = 0;
    dilated[(rh - 1) * rw + lx] = 0;
  }
  for (let ly = 0; ly < rh; ly++) {
    dilated[ly * rw] = 0;
    dilated[ly * rw + (rw - 1)] = 0;
  }

  // 3. Layer-by-layer Telea-style fast marching radial inpainting for masked pixels
  let remaining = 0;
  for (let i = 0; i < total; i++) {
    if (dilated[i] === 1) remaining += 1;
  }

  const maxPasses = rw + rh;
  const dirs = [
    [-1, 0, 1],
    [1, 0, 1],
    [0, -1, 1],
    [0, 1, 1],
    [-1, -1, 0.7071],
    [1, -1, 0.7071],
    [-1, 1, 0.7071],
    [1, 1, 0.7071],
  ];

  for (let pass = 0; pass < maxPasses && remaining > 0; pass++) {
    const filledThisPass: Array<{ mIdx: number; r: number; g: number; b: number }> = [];

    for (let ly = 1; ly < rh - 1; ly++) {
      for (let lx = 1; lx < rw - 1; lx++) {
        const mIdx = ly * rw + lx;
        if (dilated[mIdx] !== 1) continue;

        let wSum = 0;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;

        for (let d = 0; d < dirs.length; d++) {
          const nx = lx + dirs[d][0];
          const ny = ly + dirs[d][1];
          const nMask = ny * rw + nx;
          if (dilated[nMask] === 1) continue;

          const w = dirs[d][2];
          const gIdx = ((ry0 + ny) * width + (rx0 + nx)) * 4;
          rSum += out[gIdx] * w;
          gSum += out[gIdx + 1] * w;
          bSum += out[gIdx + 2] * w;
          wSum += w;
        }

        if (wSum > 0) {
          filledThisPass.push({
            mIdx,
            r: rSum / wSum,
            g: gSum / wSum,
            b: bSum / wSum,
          });
        }
      }
    }

    if (filledThisPass.length === 0) break;

    for (const item of filledThisPass) {
      dilated[item.mIdx] = 0;
      const ly = Math.floor(item.mIdx / rw);
      const lx = item.mIdx % rw;
      const gIdx = ((ry0 + ly) * width + (rx0 + lx)) * 4;
      out[gIdx] = clampByte(Math.round(item.r));
      out[gIdx + 1] = clampByte(Math.round(item.g));
      out[gIdx + 2] = clampByte(Math.round(item.b));
      remaining -= 1;
    }
  }

  // 4. Gentle 2-iteration Jacobi smoothing strictly inside previously-inpainted core
  const smoothed = new Uint8ClampedArray(out);
  for (let iter = 0; iter < 2; iter++) {
    for (let ly = 1; ly < rh - 1; ly++) {
      for (let lx = 1; lx < rw - 1; lx++) {
        const mIdx = ly * rw + lx;
        if (state[mIdx] !== 1) continue;
        const gIdx = ((ry0 + ly) * width + (rx0 + lx)) * 4;
        const top = ((ry0 + ly - 1) * width + (rx0 + lx)) * 4;
        const bot = ((ry0 + ly + 1) * width + (rx0 + lx)) * 4;
        const lft = ((ry0 + ly) * width + (rx0 + lx - 1)) * 4;
        const rgt = ((ry0 + ly) * width + (rx0 + lx + 1)) * 4;

        for (let c = 0; c < 3; c++) {
          smoothed[gIdx + c] = clampByte(
            Math.round(
              (out[gIdx + c] * 2 +
                out[top + c] +
                out[bot + c] +
                out[lft + c] +
                out[rgt + c]) /
                6,
            ),
          );
        }
      }
    }
    for (let ly = 1; ly < rh - 1; ly++) {
      for (let lx = 1; lx < rw - 1; lx++) {
        const mIdx = ly * rw + lx;
        if (state[mIdx] !== 1) continue;
        const gIdx = ((ry0 + ly) * width + (rx0 + lx)) * 4;
        out[gIdx] = smoothed[gIdx];
        out[gIdx + 1] = smoothed[gIdx + 1];
        out[gIdx + 2] = smoothed[gIdx + 2];
      }
    }
  }

  return createImageDataSafe(out, width, height);
}
