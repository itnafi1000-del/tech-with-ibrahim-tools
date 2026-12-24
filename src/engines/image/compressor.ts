function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/webp',
  quality: number,
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        try {
          const dataUrl = canvas.toDataURL(mimeType, quality);
          const commaIdx = dataUrl.indexOf(',');
          if (commaIdx === -1) {
            reject(new Error('Canvas encoding returned an empty blob.'));
            return;
          }
          const base64 = dataUrl.slice(commaIdx + 1);
          const bin = atob(base64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) {
            bytes[i] = bin.charCodeAt(i);
          }
          resolve(new Blob([bytes], { type: mimeType }));
        } catch (err) {
          reject(
            err instanceof Error
              ? err
              : new Error('Failed to encode canvas to image blob.'),
          );
        }
      },
      mimeType,
      quality,
    );
  });
}

async function binarySearchQuality(
  canvas: HTMLCanvasElement,
  targetBytes: number,
  mimeType: 'image/jpeg' | 'image/webp',
  minQ = 0.05,
  maxQ = 0.98,
): Promise<{ bestUnder: { blob: Blob; quality: number } | null; smallest: { blob: Blob; quality: number } }> {
  const maxBlob = await canvasToBlobAsync(canvas, mimeType, maxQ);
  if (maxBlob.size <= targetBytes) {
    return {
      bestUnder: { blob: maxBlob, quality: maxQ },
      smallest: { blob: maxBlob, quality: maxQ },
    };
  }

  const minBlob = await canvasToBlobAsync(canvas, mimeType, minQ);
  let smallest = { blob: minBlob, quality: minQ };
  if (minBlob.size > targetBytes) {
    return { bestUnder: null, smallest };
  }

  let low = minQ;
  let high = maxQ;
  let bestUnder: { blob: Blob; quality: number } = {
    blob: minBlob,
    quality: minQ,
  };

  for (let iter = 0; iter < 12; iter++) {
    const mid = Number(((low + high) / 2).toFixed(4));
    const blob = await canvasToBlobAsync(canvas, mimeType, mid);
    if (blob.size < smallest.blob.size) {
      smallest = { blob, quality: mid };
    }
    if (blob.size <= targetBytes) {
      bestUnder = { blob, quality: mid };
      low = mid;
    } else {
      high = mid;
    }
    if (high - low < 0.005) break;
  }

  return { bestUnder, smallest };
}

export async function compressToTargetKb(
  canvas: HTMLCanvasElement,
  targetKb: number,
  mimeType: 'image/jpeg' | 'image/webp' = 'image/jpeg',
): Promise<{ blob: Blob; quality: number; sizeKb: number; hitTarget: boolean }> {
  if (!Number.isFinite(targetKb) || targetKb <= 0) {
    const minQuality = 0.05;
    const blob = await canvasToBlobAsync(canvas, mimeType, minQuality);
    return {
      blob,
      quality: minQuality,
      sizeKb: Number((blob.size / 1024).toFixed(2)),
      hitTarget: false,
    };
  }

  const targetBytes = Math.floor(targetKb * 1024);

  const primary = await binarySearchQuality(canvas, targetBytes, mimeType, 0.05, 0.98);
  if (primary.bestUnder) {
    const { blob, quality } = primary.bestUnder;
    return {
      blob,
      quality: Number(quality.toFixed(3)),
      sizeKb: Number((blob.size / 1024).toFixed(2)),
      hitTarget: true,
    };
  }

  // Minor scale fallback if even min quality at full resolution exceeds targetKb
  let smallestOverall = primary.smallest;
  const scales = [0.85, 0.7, 0.55, 0.4, 0.25];

  if (typeof document !== 'undefined') {
    for (const scale of scales) {
      const w = Math.max(32, Math.round(canvas.width * scale));
      const h = Math.max(32, Math.round(canvas.height * scale));
      const scaled = document.createElement('canvas');
      scaled.width = w;
      scaled.height = h;
      const ctx = scaled.getContext('2d');
      if (!ctx) continue;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas, 0, 0, w, h);

      const attempt = await binarySearchQuality(scaled, targetBytes, mimeType, 0.05, 0.92);
      if (attempt.smallest.blob.size < smallestOverall.blob.size) {
        smallestOverall = attempt.smallest;
      }
      if (attempt.bestUnder) {
        const { blob, quality } = attempt.bestUnder;
        return {
          blob,
          quality: Number(quality.toFixed(3)),
          sizeKb: Number((blob.size / 1024).toFixed(2)),
          hitTarget: true,
        };
      }
    }
  }

  return {
    blob: smallestOverall.blob,
    quality: Number(smallestOverall.quality.toFixed(3)),
    sizeKb: Number((smallestOverall.blob.size / 1024).toFixed(2)),
    hitTarget: smallestOverall.blob.size <= targetBytes,
  };
}
