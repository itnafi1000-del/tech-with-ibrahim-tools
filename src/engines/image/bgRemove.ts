import { clampByte, createImageDataSafe } from './utils';

export interface BgRemoveOptions {
  tolerance?: number;
  feather?: number;
  targetColor?: [number, number, number];
}

function sampleDominantBorderColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): [number, number, number] {
  const bins = new Map<
    number,
    { count: number; sumR: number; sumG: number; sumB: number }
  >();

  const addSample = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 128) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const entry = bins.get(key);
    if (entry) {
      entry.count += 1;
      entry.sumR += r;
      entry.sumG += g;
      entry.sumB += b;
    } else {
      bins.set(key, { count: 1, sumR: r, sumG: g, sumB: b });
    }
  };

  const stepX = Math.max(1, Math.floor(width / 120));
  const stepY = Math.max(1, Math.floor(height / 120));

  for (let x = 0; x < width; x += stepX) {
    addSample(x, 0);
    if (height > 1) addSample(x, height - 1);
  }
  for (let y = 0; y < height; y += stepY) {
    addSample(0, y);
    if (width > 1) addSample(width - 1, y);
  }

  let best: { count: number; sumR: number; sumG: number; sumB: number } | null = null;
  for (const entry of bins.values()) {
    if (!best || entry.count > best.count) {
      best = entry;
    }
  }

  if (!best || best.count === 0) {
    return [data[0] ?? 255, data[1] ?? 255, data[2] ?? 255];
  }

  return [
    Math.round(best.sumR / best.count),
    Math.round(best.sumG / best.count),
    Math.round(best.sumB / best.count),
  ];
}

function perceptualColorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db) / 3;
}

export function chromaEdgeRemoveBg(
  imageData: ImageData,
  options?: BgRemoveOptions,
): ImageData {
  const { width, height, data } = imageData;
  const out = new Uint8ClampedArray(data);
  const total = width * height;
  if (total === 0) {
    return createImageDataSafe(out, width, height);
  }

  const tolerance = Math.max(1, options?.tolerance ?? 36);
  const feather = Math.max(0, options?.feather ?? 16);
  const target =
    options?.targetColor ?? sampleDominantBorderColor(data, width, height);
  const [tr, tg, tb] = target;

  // Compute perceptual distance to background color per pixel
  const dists = new Float32Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    dists[i] = perceptualColorDist(data[p], data[p + 1], data[p + 2], tr, tg, tb);
  }

  // Flood-fill connected background from all 4 image edges
  const floodThreshold = tolerance + feather;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (idx: number) => {
    if (visited[idx]) return;
    if (dists[idx] <= floodThreshold || data[idx * 4 + 3] < 20) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x);
    if (height > 1) trySeed((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    trySeed(y * width);
    if (width > 1) trySeed(y * width + (width - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) trySeed(idx - 1);
    if (x + 1 < width) trySeed(idx + 1);
    if (y > 0) trySeed(idx - width);
    if (y + 1 < height) trySeed(idx + width);
  }

  // Compute soft matte alpha for visited exterior background + edge spill suppression
  const hardCutoff = Math.max(0, tolerance - feather * 0.4);
  const softRange = Math.max(1, floodThreshold - hardCutoff);

  for (let i = 0; i < total; i++) {
    if (!visited[i]) continue;
    const p = i * 4;
    const d = dists[i];

    if (d <= hardCutoff) {
      out[p + 3] = 0;
    } else {
      const t = Math.min(1, Math.max(0, (d - hardCutoff) / softRange));
      const smoothT = t * t * (3 - 2 * t);
      const origA = data[p + 3];
      const newA = Math.round(origA * smoothT);
      out[p + 3] = newA;

      // Color spill suppression on semi-transparent boundary pixels
      if (newA > 0 && newA < 255) {
        const bgWeight = 1 - smoothT;
        const denom = Math.max(0.25, smoothT);
        out[p] = clampByte(Math.round((data[p] - tr * bgWeight * 0.65) / denom));
        out[p + 1] = clampByte(
          Math.round((data[p + 1] - tg * bgWeight * 0.65) / denom),
        );
        out[p + 2] = clampByte(
          Math.round((data[p + 2] - tb * bgWeight * 0.65) / denom),
        );
      }
    }
  }

  return createImageDataSafe(out, width, height);
}
