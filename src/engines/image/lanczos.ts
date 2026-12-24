import { clampByte, clampInt, createImageDataSafe, extractImageData } from './utils';

function lanczosKernel(x: number, a = 3): number {
  const ax = Math.abs(x);
  if (ax === 0) return 1;
  if (ax >= a) return 0;
  const pix = Math.PI * ax;
  return (Math.sin(pix) / pix) * (Math.sin(pix / a) / (pix / a));
}

interface FilterTap {
  start: number;
  weights: Float32Array;
}

function buildFilterTaps(srcSize: number, dstSize: number, a = 3): FilterTap[] {
  const ratio = srcSize / dstSize;
  const scale = ratio > 1 ? 1 / ratio : 1; // downsampling widens support
  const support = a / scale;
  const taps: FilterTap[] = new Array(dstSize);

  for (let dst = 0; dst < dstSize; dst++) {
    const center = (dst + 0.5) * ratio - 0.5;
    const left = Math.ceil(center - support);
    const right = Math.floor(center + support);
    const count = Math.max(1, right - left + 1);
    const weights = new Float32Array(count);

    let sum = 0;
    for (let k = 0; k < count; k++) {
      const srcPos = left + k;
      const w = lanczosKernel((srcPos - center) * scale, a);
      weights[k] = w;
      sum += w;
    }

    if (sum !== 0) {
      for (let k = 0; k < count; k++) {
        weights[k] /= sum;
      }
    } else {
      weights[0] = 1;
    }

    taps[dst] = { start: left, weights };
  }

  return taps;
}

function applyUnsharpMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number,
): void {
  if (amount <= 0 || width < 3 || height < 3) return;

  const blurred = new Float32Array(rgba.length);
  const temp = new Float32Array(rgba.length);

  // Horizontal [1, 2, 1] / 4
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const xm1 = x > 0 ? x - 1 : 0;
      const xp1 = x + 1 < width ? x + 1 : width - 1;
      const i0 = (row + xm1) * 4;
      const i1 = (row + x) * 4;
      const i2 = (row + xp1) * 4;
      for (let c = 0; c < 3; c++) {
        temp[i1 + c] = (rgba[i0 + c] + 2 * rgba[i1 + c] + rgba[i2 + c]) * 0.25;
      }
    }
  }

  // Vertical [1, 2, 1] / 4
  for (let y = 0; y < height; y++) {
    const ym1 = y > 0 ? y - 1 : 0;
    const yp1 = y + 1 < height ? y + 1 : height - 1;
    const r0 = ym1 * width;
    const r1 = y * width;
    const r2 = yp1 * width;
    for (let x = 0; x < width; x++) {
      const i0 = (r0 + x) * 4;
      const i1 = (r1 + x) * 4;
      const i2 = (r2 + x) * 4;
      for (let c = 0; c < 3; c++) {
        blurred[i1 + c] = (temp[i0 + c] + 2 * temp[i1 + c] + temp[i2 + c]) * 0.25;
      }
    }
  }

  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = clampByte(Math.round(rgba[i] + amount * (rgba[i] - blurred[i])));
    rgba[i + 1] = clampByte(
      Math.round(rgba[i + 1] + amount * (rgba[i + 1] - blurred[i + 1])),
    );
    rgba[i + 2] = clampByte(
      Math.round(rgba[i + 2] + amount * (rgba[i + 2] - blurred[i + 2])),
    );
  }
}

export function upscaleCanvasLanczos(
  source: HTMLCanvasElement | ImageData,
  scale: number,
  sharpenAmount = 0.25,
): ImageData {
  const img = extractImageData(source);
  const srcW = img.width;
  const srcH = img.height;
  const safeScale = Math.max(0.1, scale);
  const dstW = Math.max(1, Math.round(srcW * safeScale));
  const dstH = Math.max(1, Math.round(srcH * safeScale));

  if (srcW === 0 || srcH === 0) {
    return createImageDataSafe(new Uint8ClampedArray(0), dstW, dstH);
  }

  const src = img.data;
  const xTaps = buildFilterTaps(srcW, dstW, 3);
  const yTaps = buildFilterTaps(srcH, dstH, 3);

  // Horizontal pass -> Float32 buffer (dstW x srcH x 4)
  const horiz = new Float32Array(dstW * srcH * 4);
  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcW;
    const dstRow = y * dstW;
    for (let dx = 0; dx < dstW; dx++) {
      const { start, weights } = xTaps[dx];
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let k = 0; k < weights.length; k++) {
        const sx = clampInt(start + k, 0, srcW - 1);
        const sIdx = (srcRow + sx) * 4;
        const w = weights[k];
        r += src[sIdx] * w;
        g += src[sIdx + 1] * w;
        b += src[sIdx + 2] * w;
        a += src[sIdx + 3] * w;
      }

      const dIdx = (dstRow + dx) * 4;
      horiz[dIdx] = r;
      horiz[dIdx + 1] = g;
      horiz[dIdx + 2] = b;
      horiz[dIdx + 3] = a;
    }
  }

  // Vertical pass -> Uint8ClampedArray (dstW x dstH x 4)
  const out = new Uint8ClampedArray(dstW * dstH * 4);
  for (let dy = 0; dy < dstH; dy++) {
    const { start, weights } = yTaps[dy];
    const dstRow = dy * dstW;
    for (let dx = 0; dx < dstW; dx++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let k = 0; k < weights.length; k++) {
        const sy = clampInt(start + k, 0, srcH - 1);
        const hIdx = (sy * dstW + dx) * 4;
        const w = weights[k];
        r += horiz[hIdx] * w;
        g += horiz[hIdx + 1] * w;
        b += horiz[hIdx + 2] * w;
        a += horiz[hIdx + 3] * w;
      }

      const oIdx = (dstRow + dx) * 4;
      out[oIdx] = clampByte(Math.round(r));
      out[oIdx + 1] = clampByte(Math.round(g));
      out[oIdx + 2] = clampByte(Math.round(b));
      out[oIdx + 3] = clampByte(Math.round(a));
    }
  }

  if (sharpenAmount > 0) {
    applyUnsharpMask(out, dstW, dstH, sharpenAmount);
  }

  return createImageDataSafe(out, dstW, dstH);
}

interface LanczosWorkerResponse {
  buffer: ArrayBuffer;
  width: number;
  height: number;
}

export async function runLanczosInWorker(
  imageData: ImageData,
  scale: number,
  sharpenAmount = 0.25,
): Promise<ImageData> {
  if (typeof Worker === 'undefined') {
    return upscaleCanvasLanczos(imageData, scale, sharpenAmount);
  }

  return new Promise<ImageData>((resolve) => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(
        new URL('../../workers/lanczos.worker.ts', import.meta.url),
        { type: 'module' },
      );

      const copy = new Uint8ClampedArray(imageData.data);
      const buffer = copy.buffer;

      worker.onmessage = (e: MessageEvent<LanczosWorkerResponse>) => {
        worker?.terminate();
        const { buffer: outBuf, width, height } = e.data;
        resolve(createImageDataSafe(new Uint8ClampedArray(outBuf), width, height));
      };

      worker.onerror = () => {
        worker?.terminate();
        resolve(upscaleCanvasLanczos(imageData, scale, sharpenAmount));
      };

      worker.postMessage(
        {
          buffer,
          width: imageData.width,
          height: imageData.height,
          scale,
          sharpenAmount,
        },
        [buffer],
      );
    } catch {
      worker?.terminate();
      resolve(upscaleCanvasLanczos(imageData, scale, sharpenAmount));
    }
  });
}
