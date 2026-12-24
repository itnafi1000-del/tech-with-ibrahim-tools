import { createImageDataSafe } from './utils';

export function applySauvolaThreshold(
  imageData: ImageData,
  windowSize = 15,
  k = 0.2,
): ImageData {
  const { width, height, data } = imageData;
  if (width <= 0 || height <= 0) {
    return createImageDataSafe(new Uint8ClampedArray(0), width, height);
  }

  let win = Math.max(3, Math.round(windowSize));
  if (win % 2 === 0) win += 1;
  const half = (win - 1) >> 1;

  const pixelCount = width * height;
  const lum = new Float32Array(pixelCount);
  const stride = width + 1;
  const intSum = new Float64Array(stride * (height + 1));
  const intSq = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    let rowSq = 0;
    const rowOffset = y * width;
    const curIntRow = (y + 1) * stride;
    const prevIntRow = y * stride;

    for (let x = 0; x < width; x++) {
      const pIdx = (rowOffset + x) * 4;
      const gray =
        0.299 * data[pIdx] + 0.587 * data[pIdx + 1] + 0.114 * data[pIdx + 2];
      lum[rowOffset + x] = gray;
      rowSum += gray;
      rowSq += gray * gray;
      intSum[curIntRow + x + 1] = intSum[prevIntRow + x + 1] + rowSum;
      intSq[curIntRow + x + 1] = intSq[prevIntRow + x + 1] + rowSq;
    }
  }

  const out = new Uint8ClampedArray(data.length);

  for (let y = 0; y < height; y++) {
    const y1 = y - half < 0 ? 0 : y - half;
    const y2 = y + half >= height ? height - 1 : y + half;
    const y1Row = y1 * stride;
    const y2Row = (y2 + 1) * stride;
    const rowOffset = y * width;

    for (let x = 0; x < width; x++) {
      const x1 = x - half < 0 ? 0 : x - half;
      const x2 = x + half >= width ? width - 1 : x + half;

      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        intSum[y2Row + x2 + 1] -
        intSum[y1Row + x2 + 1] -
        intSum[y2Row + x1] +
        intSum[y1Row + x1];
      const sq =
        intSq[y2Row + x2 + 1] -
        intSq[y1Row + x2 + 1] -
        intSq[y2Row + x1] +
        intSq[y1Row + x1];

      const mean = sum / count;
      const variance = Math.max(0, sq / count - mean * mean);
      const std = Math.sqrt(variance);
      const threshold = mean * (1 + k * (std / 128 - 1));

      const pIdx = (rowOffset + x) * 4;
      const bw = lum[rowOffset + x] > threshold ? 255 : 0;
      out[pIdx] = bw;
      out[pIdx + 1] = bw;
      out[pIdx + 2] = bw;
      out[pIdx + 3] = data[pIdx + 3];
    }
  }

  return createImageDataSafe(out, width, height);
}

export function applyOtsuThreshold(imageData: ImageData): ImageData {
  const { width, height, data } = imageData;
  const total = width * height;
  if (total === 0) {
    return createImageDataSafe(new Uint8ClampedArray(0), width, height);
  }

  const hist = new Uint32Array(256);
  const lum = new Uint8Array(total);

  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const g = Math.round(
      0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2],
    );
    const clamped = g < 0 ? 0 : g > 255 ? 255 : g;
    lum[i] = clamped;
    hist[clamped] += 1;
  }

  let sumAll = 0;
  for (let t = 0; t < 256; t++) {
    sumAll += t * hist[t];
  }

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let bestThreshold = 127;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const diff = mB - mF;
    const betweenVar = wB * wF * diff * diff;

    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      bestThreshold = t;
    }
  }

  const out = new Uint8ClampedArray(data.length);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const bw = lum[i] > bestThreshold ? 255 : 0;
    out[p] = bw;
    out[p + 1] = bw;
    out[p + 2] = bw;
    out[p + 3] = data[p + 3];
  }

  return createImageDataSafe(out, width, height);
}

interface SauvolaWorkerResponse {
  buffer: ArrayBuffer;
  width: number;
  height: number;
}

export async function runSauvolaInWorker(
  imageData: ImageData,
  windowSize = 15,
  k = 0.2,
): Promise<ImageData> {
  if (typeof Worker === 'undefined') {
    return applySauvolaThreshold(imageData, windowSize, k);
  }

  return new Promise<ImageData>((resolve) => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(
        new URL('../../workers/sauvola.worker.ts', import.meta.url),
        { type: 'module' },
      );

      const copy = new Uint8ClampedArray(imageData.data);
      const buffer = copy.buffer;

      worker.onmessage = (e: MessageEvent<SauvolaWorkerResponse>) => {
        worker?.terminate();
        const { buffer: outBuf, width, height } = e.data;
        resolve(createImageDataSafe(new Uint8ClampedArray(outBuf), width, height));
      };

      worker.onerror = () => {
        worker?.terminate();
        resolve(applySauvolaThreshold(imageData, windowSize, k));
      };

      worker.postMessage(
        {
          buffer,
          width: imageData.width,
          height: imageData.height,
          windowSize,
          k,
        },
        [buffer],
      );
    } catch {
      worker?.terminate();
      resolve(applySauvolaThreshold(imageData, windowSize, k));
    }
  });
}
