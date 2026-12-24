import { createWorker } from 'tesseract.js';
import {
  TESSERACT_CORE_PATH,
  TESSERACT_LANG_PATH,
  TESSERACT_WORKER_URL,
} from '../../lib/offline-pack';

export type OcrLanguage = 'eng' | 'ben' | 'eng+ben';

export interface OcrResult {
  text: string;
  confidence: number;
}

export async function runOcr(
  image: File | Blob | HTMLCanvasElement | string,
  lang: OcrLanguage,
  onProgress?: (p: number) => void,
): Promise<OcrResult> {
  let lastReported = 0;
  const emitProgress = (pct: number) => {
    const clamped = Math.max(lastReported, Math.min(100, Math.round(pct)));
    lastReported = clamped;
    onProgress?.(clamped);
  };

  emitProgress(5);

  const worker = await createWorker(lang, 1, {
    workerPath: TESSERACT_WORKER_URL,
    corePath: TESSERACT_CORE_PATH,
    langPath: TESSERACT_LANG_PATH,
    workerBlobURL: false,
    gzip: true,
    logger: (msg) => {
      if (msg.status === 'recognizing text') {
        emitProgress(45 + msg.progress * 55);
      } else if (
        msg.status === 'loading tesseract core' ||
        msg.status === 'initializing tesseract'
      ) {
        emitProgress(10 + msg.progress * 15);
      } else if (
        msg.status === 'loading language traineddata' ||
        msg.status === 'initializing api'
      ) {
        emitProgress(25 + msg.progress * 20);
      }
    },
  });

  try {
    const result = await worker.recognize(image);
    emitProgress(100);
    return {
      text: (result.data.text ?? '').trim(),
      confidence: Number((result.data.confidence ?? 0).toFixed(1)),
    };
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}

export async function runAiBgRemoval(
  image: File | Blob,
  onProgress?: (p: number) => void,
): Promise<Blob> {
  onProgress?.(5);
  try {
    const mod = await import('@imgly/background-removal');
    const removeFn = mod.removeBackground ?? mod.default;
    if (typeof removeFn !== 'function') {
      throw new Error('AI background removal module could not be initialized.');
    }

    let lastPct = 5;
    const blob = await removeFn(image, {
      output: {
        format: 'image/png',
        quality: 0.95,
      },
      progress: (_key: string, current: number, total: number) => {
        if (total > 0) {
          const pct = Math.max(
            lastPct,
            Math.min(99, Math.round(10 + (current / total) * 88)),
          );
          lastPct = pct;
          onProgress?.(pct);
        }
      },
    });

    onProgress?.(100);
    return blob;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `AI background removal failed (${detail}). Download the Offline Studio Pack while online or switch to offline Smart Edge/Chroma removal.`,
    );
  }
}
