import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, Gauge, Loader2, Play, Square, WifiOff } from 'lucide-react';
import { useNetwork } from '../../context/NetworkContext';

type TestStage = 'idle' | 'ping' | 'download' | 'upload' | 'complete';

export default function SpeedtestTool() {
  const { isOnline } = useNetwork();
  const [stage, setStage] = useState<TestStage>('idle');
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [jitterMs, setJitterMs] = useState<number | null>(null);
  const [downloadMbps, setDownloadMbps] = useState<number | null>(null);
  const [uploadMbps, setUploadMbps] = useState<number | null>(null);
  const [liveGaugeMbps, setLiveGaugeMbps] = useState(0);
  const [note, setNote] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopTest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStage('idle');
  };

  const runSpeedtest = async () => {
    if (!isOnline) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setNote(null);
    setPingMs(null);
    setJitterMs(null);
    setDownloadMbps(null);
    setUploadMbps(null);
    setLiveGaugeMbps(0);

    try {
      // 1. Ping & Jitter
      setStage('ping');
      const pings: number[] = [];
      for (let i = 0; i < 6; i++) {
        const start = performance.now();
        try {
          await fetch(`https://speed.cloudflare.com/__down?bytes=0&t=${Date.now()}-${i}`, {
            cache: 'no-store',
            signal: controller.signal,
          });
        } catch (err) {
          if (controller.signal.aborted) return;
          // Fallback to local Worker health endpoint if Cloudflare speed endpoint is blocked
          await fetch(`/api/health?t=${Date.now()}-${i}`, {
            cache: 'no-store',
            signal: controller.signal,
          });
          if (i === 0) {
            setNote('Cloudflare speed endpoint unreachable directly; using fallback measurement where possible.');
          }
          void err;
        }
        const elapsed = Math.max(1, performance.now() - start);
        if (i > 0) pings.push(elapsed);
      }

      if (pings.length > 0) {
        const avgPing = pings.reduce((a, b) => a + b, 0) / pings.length;
        const diffs = pings.slice(1).map((v, idx) => Math.abs(v - pings[idx]));
        const avgJitter = diffs.length > 0 ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 0;
        setPingMs(Number(avgPing.toFixed(1)));
        setJitterMs(Number(avgJitter.toFixed(1)));
      }

      // 2. Download test (5 MB then 10 MB)
      setStage('download');
      const downloadSizes = [2_000_000, 8_000_000];
      let dlBytes = 0;
      const dlStart = performance.now();

      try {
        for (const bytes of downloadSizes) {
          const res = await fetch(
            `https://speed.cloudflare.com/__down?bytes=${bytes}&t=${Date.now()}`,
            { cache: 'no-store', signal: controller.signal },
          );
          if (!res.ok || !res.body) throw new Error('Download failed');
          const reader = res.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              dlBytes += value.byteLength;
              const secs = Math.max(0.05, (performance.now() - dlStart) / 1000);
              const mbps = (dlBytes * 8) / (secs * 1_000_000);
              setLiveGaugeMbps(Number(mbps.toFixed(2)));
            }
          }
        }
        const totalDlSecs = Math.max(0.05, (performance.now() - dlStart) / 1000);
        const finalDl = Number(((dlBytes * 8) / (totalDlSecs * 1_000_000)).toFixed(2));
        setDownloadMbps(finalDl);
        setLiveGaugeMbps(finalDl);
      } catch (err) {
        if (controller.signal.aborted) return;
        setNote(
          'Download probe could not reach speed.cloudflare.com (CORS/network filter). Try disabling strict adblockers.',
        );
        void err;
      }

      // 3. Upload test (2 MB payload)
      setStage('upload');
      try {
        const uploadPayload = new Uint8Array(2_000_000);
        const upStart = performance.now();
        const upRes = await fetch('https://speed.cloudflare.com/__up', {
          method: 'POST',
          body: uploadPayload,
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!upRes.ok) throw new Error('Upload failed');
        const upSecs = Math.max(0.05, (performance.now() - upStart) / 1000);
        const finalUp = Number(((uploadPayload.byteLength * 8) / (upSecs * 1_000_000)).toFixed(2));
        setUploadMbps(finalUp);
        setLiveGaugeMbps(finalUp);
      } catch (err) {
        if (controller.signal.aborted) return;
        setNote((prev) =>
          prev ?? 'Upload probe blocked by network/CORS policy; ping and download stats remain valid.',
        );
        void err;
      }

      setStage('complete');
    } catch {
      if (!controller.signal.aborted) {
        setStage('idle');
      }
    }
  };

  // SVG semi-circle gauge math (0..200 Mbps scale)
  const clampedMbps = Math.min(200, Math.max(0, liveGaugeMbps));
  const arcLen = Math.PI * 90;
  const dashOffset = arcLen * (1 - clampedMbps / 200);
  const running = stage === 'ping' || stage === 'download' || stage === 'upload';

  return (
    <div className="space-y-6">
      {!isOnline ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Internet Connection Required</p>
            <p className="text-xs opacity-90">
              Live bandwidth speed testing requires an active internet connection.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative w-full max-w-[280px]">
            <svg viewBox="0 0 220 130" className="w-full">
              <path
                d="M 20 110 A 90 90 0 0 1 200 110"
                fill="none"
                stroke="currentColor"
                strokeWidth="16"
                strokeLinecap="round"
                className="text-slate-200 dark:text-slate-800"
              />
              <path
                d="M 20 110 A 90 90 0 0 1 200 110"
                fill="none"
                stroke="#4f46e5"
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={arcLen}
                strokeDashoffset={dashOffset}
                className="transition-all duration-200"
              />
            </svg>
            <div className="absolute inset-x-0 bottom-2 text-center">
              <p className="font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
                {liveGaugeMbps.toFixed(1)}
              </p>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Mbps ({stage === 'idle' ? 'Ready' : stage})
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            {running ? (
              <button
                type="button"
                onClick={stopTest}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                <Square className="h-4 w-4" />
                <span>Stop Test</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!isOnline}
                onClick={() => void runSpeedtest()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                <span>{stage === 'complete' ? 'Run Again' : 'Start Speedtest'}</span>
              </button>
            )}
          </div>

          {note ? (
            <p className="mt-4 text-center text-xs text-amber-600 dark:text-amber-400">{note}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <ArrowDown className="h-4 w-4 text-emerald-500" />
              <span>Download Speed</span>
            </div>
            <p className="mt-3 font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
              {downloadMbps !== null ? downloadMbps : stage === 'download' ? <Loader2 className="h-6 w-6 animate-spin text-indigo-500" /> : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-400">Megabits per second (Mbps)</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <ArrowUp className="h-4 w-4 text-indigo-500" />
              <span>Upload Speed</span>
            </div>
            <p className="mt-3 font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
              {uploadMbps !== null ? uploadMbps : stage === 'upload' ? <Loader2 className="h-6 w-6 animate-spin text-indigo-500" /> : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-400">Megabits per second (Mbps)</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Activity className="h-4 w-4 text-amber-500" />
              <span>Latency (Ping)</span>
            </div>
            <p className="mt-3 font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
              {pingMs !== null ? `${pingMs}` : stage === 'ping' ? <Loader2 className="h-6 w-6 animate-spin text-indigo-500" /> : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-400">Milliseconds (ms)</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Gauge className="h-4 w-4 text-sky-500" />
              <span>Jitter</span>
            </div>
            <p className="mt-3 font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
              {jitterMs !== null ? `${jitterMs}` : stage === 'ping' ? <Loader2 className="h-6 w-6 animate-spin text-indigo-500" /> : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-400">Milliseconds (ms)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
