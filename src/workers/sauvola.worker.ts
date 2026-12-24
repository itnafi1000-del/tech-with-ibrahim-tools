import { applySauvolaThreshold } from '../engines/image/threshold';

interface SauvolaWorkerRequest {
  buffer: ArrayBuffer;
  width: number;
  height: number;
  windowSize?: number;
  k?: number;
}

self.onmessage = (event: MessageEvent<SauvolaWorkerRequest>) => {
  const { buffer, width, height, windowSize = 15, k = 0.2 } = event.data;
  const input = {
    data: new Uint8ClampedArray(buffer),
    width,
    height,
    colorSpace: 'srgb',
  } as ImageData;

  const result = applySauvolaThreshold(input, windowSize, k);
  const outCopy = new Uint8ClampedArray(result.data);
  const outBuffer = outCopy.buffer;

  (self as unknown as Worker).postMessage(
    {
      buffer: outBuffer,
      width: result.width,
      height: result.height,
    },
    [outBuffer],
  );
};
