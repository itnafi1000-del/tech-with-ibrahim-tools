export function createImageDataSafe(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): ImageData {
  if (typeof ImageData !== 'undefined') {
    const copy = new Uint8ClampedArray(data.buffer.slice(0)) as Uint8ClampedArray<ArrayBuffer>;
    return new ImageData(copy, width, height);
  }
  return {
    data,
    width,
    height,
    colorSpace: 'srgb',
  } as ImageData;
}

export function extractImageData(source: HTMLCanvasElement | ImageData): ImageData {
  if ('getContext' in source && typeof source.getContext === 'function') {
    const ctx = source.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D rendering context from canvas.');
    }
    return ctx.getImageData(0, 0, source.width, source.height);
  }
  return source as ImageData;
}

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

export function clampInt(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v | 0;
}
