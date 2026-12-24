import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  ExternalLink,
  QrCode,
  RotateCcw,
} from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { usePrivacyWipe } from '../../lib/storage';

function isValidHttpUrl(text: string): boolean {
  try {
    const u = new URL(text.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function QrScannerTool() {
  const [decoded, setDecoded] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanningCamera, setScanningCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const scanSessionRef = useRef(0);

  const stopCamera = useCallback(() => {
    scanSessionRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanningCamera(false);
  }, []);

  const resetAll = useCallback(() => {
    stopCamera();
    setDecoded(null);
    setScanError(null);
    setCameraError(null);
    setCopied(false);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [stopCamera]);

  usePrivacyWipe(resetAll);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const decodeImageFile = (file: File) => {
    stopCamera();
    setScanError(null);
    setDecoded(null);
    const url = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setScanError('Unable to inspect image canvas.');
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (code && code.data) {
        setDecoded(code.data);
      } else {
        setScanError('No QR code detected in this image. Try cropping closer or improving contrast.');
      }
    };
    img.onerror = () => setScanError('Failed to load image file.');
    img.src = url;
  };

  const startLiveScanner = async () => {
    setCameraError(null);
    setScanError(null);

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCameraError('Live webcam scanning is not available in this browser context.');
      return;
    }

    const session = ++scanSessionRef.current;

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (!mountedRef.current || session !== scanSessionRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      setScanningCamera(true);

      const scratchCanvas = document.createElement('canvas');
      const scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });

      const tick = () => {
        const video = videoRef.current;
        if (!video || !streamRef.current || !mountedRef.current) return;

        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && scratchCtx) {
          scratchCanvas.width = video.videoWidth;
          scratchCanvas.height = video.videoHeight;
          scratchCtx.drawImage(video, 0, 0, scratchCanvas.width, scratchCanvas.height);
          const imageData = scratchCtx.getImageData(0, 0, scratchCanvas.width, scratchCanvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (code && code.data) {
            setDecoded(code.data);
            stopCamera();
            return;
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      requestAnimationFrame(() => {
        if (!mountedRef.current || session !== scanSessionRef.current) return;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        rafRef.current = requestAnimationFrame(tick);
      });
    } catch (err) {
      if (!mountedRef.current || session !== scanSessionRef.current) return;
      setCameraError(err instanceof Error ? err.message : 'Unable to start camera.');
      setScanningCamera(false);
    }
  };

  const handleCopy = async () => {
    if (!decoded) return;
    try {
      await navigator.clipboard.writeText(decoded);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-6">
        <UniversalUploader
          accept="image/*"
          multiple={false}
          label="Upload, drop, or Ctrl+V paste a QR code image"
          hint="100% offline decoding powered by jsQR"
          onFiles={(files) => {
            if (files[0]) decodeImageFile(files[0]);
          }}
        />

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Continuous Live Webcam Scanner
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hold a QR code in front of your camera to decode automatically.
              </p>
            </div>
            {scanningCamera ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <CameraOff className="h-3.5 w-3.5" />
                <span>Stop Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startLiveScanner()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Start Live Scan</span>
              </button>
            )}
          </div>

          {cameraError ? (
            <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              {cameraError}
            </div>
          ) : null}

          {scanningCamera ? (
            <div className="mt-3 overflow-hidden rounded-xl bg-black">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="aspect-video w-full object-cover"
              />
            </div>
          ) : previewUrl ? (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
              <img src={previewUrl} alt="QR preview" className="max-h-56 w-full object-contain" />
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 lg:col-span-6">
        <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <QrCode className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Decoded Result</span>
              </span>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>

            {scanError ? (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                {scanError}
              </div>
            ) : null}

            {decoded ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    Decoded Payload
                  </p>
                  <pre className="mt-2 whitespace-pre-wrap break-all font-mono text-sm text-slate-900 dark:text-slate-100">
                    {decoded}
                  </pre>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy Content'}</span>
                  </button>

                  {isValidHttpUrl(decoded) ? (
                    <a
                      href={decoded.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Link</span>
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-8 flex flex-col items-center justify-center py-10 text-center text-xs text-slate-400">
                <QrCode className="mb-2 h-10 w-10 opacity-30" />
                <p>Upload a QR image, paste with Ctrl+V, or start the live webcam scanner.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
