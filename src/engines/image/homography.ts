import { clampByte, clampInt, createImageDataSafe, extractImageData } from './utils';

export interface Point {
  x: number;
  y: number;
}

function solveLinear8(A: number[][], b: number[]): number[] {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }

    if (maxVal < 1e-12) {
      throw new Error('Degenerate corner geometry: cannot compute homography.');
    }

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let j = col; j <= n; j++) {
      M[col][j] /= pivot;
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

function validateCorners(corners: [Point, Point, Point, Point]): void {
  for (let i = 0; i < 4; i++) {
    const p = corners[i];
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      throw new Error('Degenerate corner geometry: non-finite corner coordinate.');
    }
    for (let j = i + 1; j < 4; j++) {
      const q = corners[j];
      if (Math.hypot(p.x - q.x, p.y - q.y) <= 1e-3) {
        throw new Error('Degenerate corner geometry: duplicate corners.');
      }
    }
  }

  const triplets: Array<[number, number, number]> = [
    [0, 1, 2],
    [1, 2, 3],
    [2, 3, 0],
    [3, 0, 1],
  ];

  for (const [ia, ib, ic] of triplets) {
    const a = corners[ia];
    const b = corners[ib];
    const c = corners[ic];
    const twiceArea = Math.abs(
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x),
    );
    if (twiceArea <= 1e-3) {
      throw new Error('Degenerate corner geometry: collinear corners.');
    }
  }
}

function computeInverseHomography(
  corners: [Point, Point, Point, Point],
  outWidth: number,
  outHeight: number,
): number[] {
  validateCorners(corners);
  const maxU = Math.max(1, outWidth - 1);
  const maxV = Math.max(1, outHeight - 1);

  const dstPts: [Point, Point, Point, Point] = [
    { x: 0, y: 0 },
    { x: maxU, y: 0 },
    { x: maxU, y: maxV },
    { x: 0, y: maxV },
  ];

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const u = dstPts[i].x;
    const v = dstPts[i].y;
    const x = corners[i].x;
    const y = corners[i].y;

    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }

  return solveLinear8(A, b);
}

export function warpPerspectiveHomography(
  source: HTMLCanvasElement | ImageData,
  corners: [Point, Point, Point, Point],
  outWidth: number,
  outHeight: number,
): ImageData {
  const img = extractImageData(source);
  const dstW = Math.max(1, Math.round(outWidth));
  const dstH = Math.max(1, Math.round(outHeight));
  const srcW = img.width;
  const srcH = img.height;
  const src = img.data;

  if (srcW <= 0 || srcH <= 0) {
    return createImageDataSafe(new Uint8ClampedArray(dstW * dstH * 4), dstW, dstH);
  }

  const h = computeInverseHomography(corners, dstW, dstH);
  const out = new Uint8ClampedArray(dstW * dstH * 4);

  for (let dy = 0; dy < dstH; dy++) {
    const dstRow = dy * dstW;
    for (let dx = 0; dx < dstW; dx++) {
      const denom = h[6] * dx + h[7] * dy + 1;
      if (Math.abs(denom) < 1e-9) continue;

      const sx = (h[0] * dx + h[1] * dy + h[2]) / denom;
      const sy = (h[3] * dx + h[4] * dy + h[5]) / denom;

      if (sx < -0.5 || sx > srcW - 0.5 || sy < -0.5 || sy > srcH - 0.5) {
        continue;
      }

      const cx = Math.min(srcW - 1, Math.max(0, sx));
      const cy = Math.min(srcH - 1, Math.max(0, sy));

      const x0 = Math.floor(cx);
      const y0 = Math.floor(cy);
      const x1 = clampInt(x0 + 1, 0, srcW - 1);
      const y1 = clampInt(y0 + 1, 0, srcH - 1);

      const fx = cx - x0;
      const fy = cy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const dIdx = (dstRow + dx) * 4;
      for (let c = 0; c < 4; c++) {
        out[dIdx + c] = clampByte(
          Math.round(
            src[i00 + c] * w00 +
              src[i10 + c] * w10 +
              src[i01 + c] * w01 +
              src[i11 + c] * w11,
          ),
        );
      }
    }
  }

  return createImageDataSafe(out, dstW, dstH);
}
