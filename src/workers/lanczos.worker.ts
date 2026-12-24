import { upscaleCanvasLanczos } from '../engines/image/lanczos';

interface LanczosWorkerRequest {
  buffer: ArrayBuffer;
  width: number;
  height: number;
  scale: number;
  sharpenAmount?: number;
}

self.onmessage = (event: MessageEvent<LanczosWorkerRequest>) => {
  const { buffer, width, height, scale, sharpenAmount = 0.25 } = event.data;
  const input = {
    data: new Uint8ClampedArray(buffer),
    width,
    height,
    colorSpace: 'srgb',
  } as ImageData;

  const result = upscaleCanvasLanczos(input, scale, sharpenAmount);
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
