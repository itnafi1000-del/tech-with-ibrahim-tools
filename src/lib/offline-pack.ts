import type { OfflinePackStatus } from '../types/shop';
import {
  deleteShopValue,
  loadOfflinePackMeta,
  saveOfflinePackMeta,
  SHOP_STORAGE_KEYS,
} from './storage';

export const OFFLINE_PACK_CACHE_NAME = 'twi-offline-pack-v1';
const RAW_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
const NORMALIZED_BASE_URL = RAW_BASE_URL.endsWith('/') ? RAW_BASE_URL : `${RAW_BASE_URL}/`;
export const TESSERACT_WORKER_URL = `${NORMALIZED_BASE_URL}vendor/tesseract/worker.min.js`;
export const TESSERACT_CORE_PATH = `${NORMALIZED_BASE_URL}vendor/tesseract/`;
export const TESSERACT_LANG_PATH = 'https://tessdata.projectnaptha.com/4.0.0';

export const TESSERACT_LANG_FILES = [
  'eng.traineddata.gz',
  'ben.traineddata.gz',
] as const;

export interface OfflinePackProgress {
  stage: string;
  currentFile: string;
  loadedBytes: number;
  totalBytes: number;
  percent: number;
}

function getLangUrl(file: string): string {
  return `${TESSERACT_LANG_PATH}/${file}`;
}

async function measureCachedBytes(cache: Cache): Promise<{
  engReady: boolean;
  benReady: boolean;
  coreReady: boolean;
  ortWasmReady: boolean;
  totalBytes: number;
}> {
  let engReady = false;
  let benReady = false;
  let coreReady = false;
  let ortWasmReady = false;
  let totalBytes = 0;

  const engRes = await cache.match(getLangUrl('eng.traineddata.gz'));
  if (engRes) {
    engReady = true;
    const cl = Number(engRes.headers.get('content-length') || '0');
    totalBytes += cl > 0 ? cl : (await engRes.clone().arrayBuffer()).byteLength;
  }

  const benRes = await cache.match(getLangUrl('ben.traineddata.gz'));
  if (benRes) {
    benReady = true;
    const cl = Number(benRes.headers.get('content-length') || '0');
    totalBytes += cl > 0 ? cl : (await benRes.clone().arrayBuffer()).byteLength;
  }

  const workerRes = await cache.match(TESSERACT_WORKER_URL);
  if (workerRes) {
    coreReady = true;
    const cl = Number(workerRes.headers.get('content-length') || '0');
    totalBytes += cl > 0 ? cl : (await workerRes.clone().arrayBuffer()).byteLength;
  } else {
    try {
      const head = await fetch(TESSERACT_WORKER_URL, { method: 'HEAD' });
      if (head.ok) {
        coreReady = true;
      }
    } catch {
      coreReady = false;
    }
  }

  const keys = await cache.keys();
  for (const req of keys) {
    if (/ort-wasm-.*\.wasm/i.test(req.url) || /staticimgly\.com/i.test(req.url)) {
      ortWasmReady = true;
      const match = await cache.match(req);
      if (match) {
        const cl = Number(match.headers.get('content-length') || '0');
        totalBytes += cl > 0 ? cl : (await match.clone().arrayBuffer()).byteLength;
      }
    }
  }

  return { engReady, benReady, coreReady, ortWasmReady, totalBytes };
}

export async function getOfflinePackStatus(): Promise<OfflinePackStatus> {
  const meta = await loadOfflinePackMeta();

  if (typeof caches === 'undefined') {
    return (
      meta ?? {
        tesseractCoreReady: false,
        tesseractEngReady: false,
        tesseractBenReady: false,
        bgRemovalReady: false,
        totalBytesCached: 0,
      }
    );
  }

  try {
    const cache = await caches.open(OFFLINE_PACK_CACHE_NAME);
    const measured = await measureCachedBytes(cache);
    return {
      tesseractCoreReady: measured.coreReady,
      tesseractEngReady: measured.engReady,
      tesseractBenReady: measured.benReady,
      bgRemovalReady: Boolean(meta?.bgRemovalReady || measured.ortWasmReady),
      lastUpdatedAt: meta?.lastUpdatedAt,
      totalBytesCached: Math.max(measured.totalBytes, meta?.totalBytesCached ?? 0),
    };
  } catch {
    return (
      meta ?? {
        tesseractCoreReady: false,
        tesseractEngReady: false,
        tesseractBenReady: false,
        bgRemovalReady: false,
        totalBytesCached: 0,
      }
    );
  }
}

async function fetchAndCacheWithProgress(
  cache: Cache,
  url: string,
  label: string,
  onChunk: (loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<number> {
  const res = await fetch(url, { mode: 'cors', signal });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${label} (HTTP ${res.status})`);
  }

  const totalHeader = Number(res.headers.get('content-length') || '0');

  if (!res.body) {
    const buf = await res.arrayBuffer();
    const headers = new Headers(res.headers);
    headers.set('content-length', String(buf.byteLength));
    await cache.put(url, new Response(buf, { status: 200, headers }));
    onChunk(buf.byteLength, buf.byteLength);
    return buf.byteLength;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onChunk(loaded, totalHeader || loaded);
    }
  }

  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const headers = new Headers(res.headers);
  headers.set('content-length', String(merged.byteLength));
  await cache.put(url, new Response(merged, { status: 200, headers }));
  return merged.byteLength;
}

export async function downloadOfflinePack(options?: {
  includeBgRemoval?: boolean;
  onProgress?: (progress: OfflinePackProgress) => void;
  signal?: AbortSignal;
}): Promise<OfflinePackStatus> {
  if (typeof caches === 'undefined') {
    throw new Error('Cache Storage API is not available in this browser.');
  }

  const cache = await caches.open(OFFLINE_PACK_CACHE_NAME);
  const filesToCache: Array<{ url: string; label: string; estimatedBytes: number }> = [
    {
      url: TESSERACT_WORKER_URL,
      label: 'Tesseract Worker Runtime',
      estimatedBytes: 150_000,
    },
    {
      url: getLangUrl('eng.traineddata.gz'),
      label: 'English OCR Language Pack (eng)',
      estimatedBytes: 11_000_000,
    },
    {
      url: getLangUrl('ben.traineddata.gz'),
      label: 'Bangla OCR Language Pack (ben)',
      estimatedBytes: 2_800_000,
    },
  ];

  const totalEstimated = filesToCache.reduce((sum, f) => sum + f.estimatedBytes, 0);
  let completedBytes = 0;

  for (const item of filesToCache) {
    const fileBytes = await fetchAndCacheWithProgress(
      cache,
      item.url,
      item.label,
      (loaded, total) => {
        const currentTotal = Math.max(totalEstimated, completedBytes + total);
        const overallLoaded = completedBytes + loaded;
        options?.onProgress?.({
          stage: 'Downloading OCR Assets',
          currentFile: item.label,
          loadedBytes: overallLoaded,
          totalBytes: currentTotal,
          percent: Math.min(
            options?.includeBgRemoval ? 85 : 99,
            Math.round((overallLoaded / currentTotal) * 100),
          ),
        });
      },
      options?.signal,
    );
    completedBytes += fileBytes;
  }

  let bgRemovalReady = false;
  if (options?.includeBgRemoval) {
    options?.onProgress?.({
      stage: 'Preloading AI Background Removal Model',
      currentFile: '@imgly/background-removal',
      loadedBytes: completedBytes,
      totalBytes: completedBytes,
      percent: 90,
    });
    try {
      const bgMod = await import('@imgly/background-removal');
      if (typeof bgMod.preload === 'function') {
        await bgMod.preload();
      }
      bgRemovalReady = true;
    } catch {
      bgRemovalReady = false;
    }
  } else {
    const prevMeta = await loadOfflinePackMeta();
    bgRemovalReady = Boolean(prevMeta?.bgRemovalReady);
  }

  const finalStatus: OfflinePackStatus = {
    tesseractCoreReady: true,
    tesseractEngReady: true,
    tesseractBenReady: true,
    bgRemovalReady,
    lastUpdatedAt: new Date().toISOString(),
    totalBytesCached: completedBytes,
  };

  await saveOfflinePackMeta(finalStatus);
  options?.onProgress?.({
    stage: 'Offline Studio Pack Ready',
    currentFile: 'Verification complete',
    loadedBytes: completedBytes,
    totalBytes: completedBytes,
    percent: 100,
  });

  return finalStatus;
}

export async function verifyPack(): Promise<{
  valid: boolean;
  missing: string[];
  status: OfflinePackStatus;
}> {
  const status = await getOfflinePackStatus();
  const missing: string[] = [];
  if (!status.tesseractCoreReady) missing.push('Tesseract worker runtime');
  if (!status.tesseractEngReady) missing.push('English OCR data (eng.traineddata.gz)');
  if (!status.tesseractBenReady) missing.push('Bangla OCR data (ben.traineddata.gz)');
  return {
    valid: missing.length === 0,
    missing,
    status,
  };
}

export async function clearPack(): Promise<void> {
  if (typeof caches !== 'undefined') {
    await caches.delete(OFFLINE_PACK_CACHE_NAME);
  }
  await deleteShopValue(SHOP_STORAGE_KEYS.offlinePackMeta);
}
