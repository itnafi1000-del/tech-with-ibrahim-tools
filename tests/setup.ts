import '@testing-library/jest-dom/vitest';

if (typeof globalThis.DOMMatrix === 'undefined') {
  class DOMMatrixPolyfill {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;
    constructor(init?: number[] | string) {
      if (Array.isArray(init) && init.length >= 6) {
        [this.a, this.b, this.c, this.d, this.e, this.f] = init;
      }
    }
    multiply() {
      return new DOMMatrixPolyfill();
    }
    translate() {
      return new DOMMatrixPolyfill();
    }
    scale() {
      return new DOMMatrixPolyfill();
    }
    inverse() {
      return new DOMMatrixPolyfill();
    }
  }
  (globalThis as unknown as { DOMMatrix: typeof DOMMatrixPolyfill }).DOMMatrix =
    DOMMatrixPolyfill;
}

if (typeof globalThis.ImageData === 'undefined') {
  class ImageDataPolyfill {
    readonly width: number;
    readonly height: number;
    readonly data: Uint8ClampedArray;
    constructor(
      dataOrWidth: Uint8ClampedArray | number,
      widthOrHeight: number,
      height?: number,
    ) {
      if (typeof dataOrWidth === 'number') {
        this.width = dataOrWidth;
        this.height = widthOrHeight;
        this.data = new Uint8ClampedArray(this.width * this.height * 4);
      } else {
        this.data = dataOrWidth;
        this.width = widthOrHeight;
        this.height = height ?? Math.floor(dataOrWidth.length / (4 * widthOrHeight));
      }
    }
  }
  (globalThis as unknown as { ImageData: typeof ImageDataPolyfill }).ImageData =
    ImageDataPolyfill;
}

if (typeof HTMLCanvasElement !== 'undefined') {
  const proto = HTMLCanvasElement.prototype as HTMLCanvasElement & {
    __twiPatched?: boolean;
  };
  if (!proto.__twiPatched) {
    proto.__twiPatched = true;
    const origGetContext = proto.getContext;
    proto.getContext = function getContextPatched(
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type === '2d') {
        try {
          const existing = origGetContext?.apply(this, [type, ...args] as never);
          if (existing) return existing;
        } catch {
          // jsdom without node-canvas throws or returns null
        }
        const width = this.width || 300;
        const height = this.height || 150;
        const store = new Uint8ClampedArray(width * height * 4);
        return {
          canvas: this,
          imageSmoothingEnabled: true,
          imageSmoothingQuality: 'high',
          fillStyle: '#000000',
          strokeStyle: '#000000',
          fillRect: () => {},
          clearRect: () => {},
          drawImage: () => {},
          beginPath: () => {},
          roundRect: () => {},
          fill: () => {},
          getImageData: (_x: number, _y: number, w: number, h: number) =>
            new ImageData(new Uint8ClampedArray(w * h * 4), w, h),
          putImageData: (img: ImageData) => {
            store.set(img.data.subarray(0, store.length));
          },
          createImageData: (w: number, h: number) =>
            new ImageData(new Uint8ClampedArray(w * h * 4), w, h),
        } as unknown as CanvasRenderingContext2D;
      }
      return origGetContext?.apply(this, [type, ...args] as never) ?? null;
    } as typeof proto.getContext;
  }
}
