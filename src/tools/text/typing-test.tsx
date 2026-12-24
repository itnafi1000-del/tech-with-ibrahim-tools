import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Play, RefreshCw, Timer } from 'lucide-react';
import { usePrivacyWipe } from '../../lib/storage';

type DurationSeconds = 30 | 60 | 120;

interface Passage {
  id: string;
  title: string;
  text: string;
}

const PASSAGES: Passage[] = [
  {
    id: 'studio',
    title: 'Offline Digital Studio',
    text: 'Modern web applications can process documents, photos, and text completely offline inside your browser without waiting for remote servers. Fast keyboard accuracy saves hours every week when preparing client reports, resumes, and government job applications at a busy service counter.',
  },
  {
    id: 'engineering',
    title: 'Clean Software Craft',
    text: 'Great software feels effortless because every small interaction has been tested carefully. Simple interfaces reduce cognitive load, clear visual feedback prevents mistakes, and reliable local storage ensures your work stays safe even when the network drops unexpectedly.',
  },
  {
    id: 'productivity',
    title: 'Focus & Rhythm',
    text: 'Typing fluency is built through relaxed posture, steady rhythm, and looking ahead at the next word instead of rushing single keystrokes. Over time, consistent daily practice raises both speed and precision while keeping your hands comfortable during long writing sessions.',
  },
  {
    id: 'science',
    title: 'Science & Discovery',
    text: 'Every breakthrough begins with curiosity, careful measurement, and a willingness to test assumptions against real evidence. From tiny microchips to global communication networks, disciplined engineering turns abstract ideas into practical tools used by millions of people daily.',
  },
];

interface WpmPoint {
  second: number;
  wpm: number;
}

export default function TypingTestTool() {
  const [duration, setDuration] = useState<DurationSeconds>(60);
  const [passageIdx, setPassageIdx] = useState<number>(0);
  const [typed, setTyped] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'running' | 'finished'>('idle');
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [wpmHistory, setWpmHistory] = useState<WpmPoint[]>([]);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const typedRef = useRef<string>('');
  typedRef.current = typed;

  const passage = PASSAGES[passageIdx] ?? PASSAGES[0];

  const resetTest = useCallback(
    (nextDuration?: DurationSeconds, nextPassageIdx?: number) => {
      const targetDuration = nextDuration ?? duration;
      if (nextDuration !== undefined) setDuration(nextDuration);
      if (nextPassageIdx !== undefined) setPassageIdx(nextPassageIdx);
      setTyped('');
      typedRef.current = '';
      setStatus('idle');
      setTimeLeft(targetDuration);
      setWpmHistory([]);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    [duration],
  );

  usePrivacyWipe(() => {
    resetTest(60, 0);
  });

  // Compute live accuracy, correct chars, error count
  const metrics = useMemo(() => {
    const target = passage.text;
    let correctChars = 0;
    let errors = 0;

    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === target[i]) {
        correctChars++;
      } else {
        errors++;
      }
    }

    const elapsedSeconds =
      status === 'idle' ? 0 : Math.max(1, duration - timeLeft);
    const elapsedMinutes = elapsedSeconds / 60;

    const wpm =
      elapsedSeconds > 0 ? Math.round(correctChars / 5 / elapsedMinutes) : 0;
    const rawWpm =
      elapsedSeconds > 0 ? Math.round(typed.length / 5 / elapsedMinutes) : 0;
    const cpm =
      elapsedSeconds > 0 ? Math.round(correctChars / elapsedMinutes) : 0;
    const accuracy =
      typed.length > 0 ? Math.round((correctChars / typed.length) * 100) : 100;

    return {
      correctChars,
      errors,
      wpm,
      rawWpm,
      cpm,
      accuracy,
      elapsedSeconds,
    };
  }, [passage.text, typed, status, duration, timeLeft]);

  // Countdown + 1-second WPM chart sampler
  useEffect(() => {
    if (status !== 'running') return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        const nextLeft = prev - 1;
        const elapsed = duration - nextLeft;
        const currentTyped = typedRef.current;
        const target = passage.text;
        let correct = 0;
        for (let i = 0; i < currentTyped.length; i++) {
          if (currentTyped[i] === target[i]) correct++;
        }
        const currentWpm =
          elapsed > 0 ? Math.round(correct / 5 / (elapsed / 60)) : 0;

        setWpmHistory((hist) => [...hist, { second: elapsed, wpm: currentWpm }]);

        if (nextLeft <= 0) {
          setStatus('finished');
          return 0;
        }
        return nextLeft;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [status, duration, passage.text]);

  const handleInputChange = (value: string) => {
    if (status === 'finished') return;

    const clipped = value.slice(0, passage.text.length);

    if (status === 'idle' && clipped.length > 0) {
      setStatus('running');
      setTimeLeft(duration);
      setWpmHistory([{ second: 0, wpm: 0 }]);
    }

    setTyped(clipped);
    typedRef.current = clipped;

    if (clipped.length >= passage.text.length) {
      setStatus('finished');
    }
  };

  // Build SVG chart coordinates
  const chartData = useMemo(() => {
    const width = 560;
    const height = 160;
    const padLeft = 36;
    const padRight = 14;
    const padTop = 16;
    const padBottom = 26;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const points = wpmHistory.length > 0 ? wpmHistory : [{ second: 0, wpm: 0 }];
    const maxWpm = Math.max(40, ...points.map((p) => p.wpm));
    const yCeiling = Math.ceil(maxWpm / 20) * 20;
    const maxSec = Math.max(duration, points[points.length - 1]?.second ?? duration);

    const coords = points.map((p) => {
      const x = padLeft + (p.second / maxSec) * plotW;
      const y = padTop + plotH - (p.wpm / yCeiling) * plotH;
      return { x, y, ...p };
    });

    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints =
      coords.length > 1
        ? `${coords[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} ${polylinePoints} ${coords[coords.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)}`
        : '';

    const peakWpm = Math.max(0, ...points.map((p) => p.wpm));

    return {
      width,
      height,
      padLeft,
      padTop,
      plotW,
      plotH,
      yCeiling,
      coords,
      polylinePoints,
      areaPoints,
      peakWpm,
    };
  }, [wpmHistory, duration]);

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Timer className="h-4 w-4 text-indigo-500" aria-hidden="true" />
            Duration:
          </span>
          {([30, 60, 120] as DurationSeconds[]).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => resetTest(sec)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                duration === sec
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="typing-passage-select" className="sr-only">
            Select Passage
          </label>
          <select
            id="typing-passage-select"
            value={passageIdx}
            onChange={(e) => resetTest(undefined, Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {PASSAGES.map((p, idx) => (
              <option key={p.id} value={idx}>
                Passage: {p.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => resetTest()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restart Test</span>
          </button>
        </div>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Time Remaining
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {timeLeft}s
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Live WPM
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {metrics.wpm}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Accuracy
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {metrics.accuracy}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            CPM / Raw WPM
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {metrics.cpm} <span className="text-sm font-medium text-slate-400">/ {metrics.rawWpm}</span>
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:col-span-1 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Errors
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {metrics.errors}
          </p>
        </div>
      </div>

      {/* Passage Display */}
      <div
        onClick={() => inputRef.current?.focus()}
        className="cursor-text rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition focus-within:border-indigo-500 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {passage.title}
          </span>
          <span>
            {status === 'idle' ? (
              <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                <Play className="h-3 w-3" aria-hidden="true" />
                Start typing below to begin timer
              </span>
            ) : status === 'running' ? (
              'Test in progress...'
            ) : (
              'Test completed'
            )}
          </span>
        </div>

        <p className="select-none rounded-xl bg-slate-50 p-4 font-mono text-base leading-relaxed tracking-wide dark:bg-slate-950/70 sm:text-lg">
          {passage.text.split('').map((char, idx) => {
            const isTyped = idx < typed.length;
            const isCurrent = idx === typed.length && status !== 'finished';
            let cls = 'text-slate-400 dark:text-slate-500';
            if (isTyped) {
              cls =
                typed[idx] === char
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'rounded-xs bg-rose-200 text-rose-900 underline dark:bg-rose-900/70 dark:text-rose-200';
            } else if (isCurrent) {
              cls =
                'rounded-xs bg-indigo-600 text-white dark:bg-indigo-500';
            }
            return (
              <span key={idx} className={cls}>
                {char}
              </span>
            );
          })}
        </p>

        <textarea
          ref={inputRef}
          value={typed}
          onChange={(e) => handleInputChange(e.target.value)}
          disabled={status === 'finished'}
          rows={3}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-label="Typing test input"
          placeholder="Click here and start typing the passage above..."
          className="mt-4 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900"
        />
      </div>

      {/* Completion Banner */}
      {status === 'finished' ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/40">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white">
              <Award className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-100">
                Session Complete — {metrics.wpm} WPM ({metrics.accuracy}% Accuracy)
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Peak speed: {chartData.peakWpm} WPM · {metrics.correctChars} correct keystrokes · {metrics.errors} errors
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => resetTest()}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Retry Passage
            </button>
            <button
              type="button"
              onClick={() => resetTest(undefined, (passageIdx + 1) % PASSAGES.length)}
              className="rounded-xl border border-emerald-400 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-200"
            >
              Next Passage
            </button>
          </div>
        </div>
      ) : null}

      {/* Live SVG WPM Progress Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              WPM Over Time (Live Progress Chart)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Samples net words-per-minute every second during your run
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            Peak: {chartData.peakWpm} WPM
          </span>
        </div>

        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          className="h-44 w-full overflow-visible"
          role="img"
          aria-label="Live WPM over time chart"
        >
          <defs>
            <linearGradient id="twi-wpm-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = chartData.padTop + chartData.plotH * (1 - ratio);
            const labelVal = Math.round(chartData.yCeiling * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={chartData.padLeft}
                  y1={y}
                  x2={chartData.padLeft + chartData.plotW}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeDasharray="3 3"
                />
                <text
                  x={chartData.padLeft - 6}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px]"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {chartData.areaPoints ? (
            <polygon points={chartData.areaPoints} fill="url(#twi-wpm-grad)" />
          ) : null}

          {chartData.coords.length > 1 ? (
            <polyline
              fill="none"
              stroke="#6366f1"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={chartData.polylinePoints}
            />
          ) : null}

          {chartData.coords.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={idx === chartData.coords.length - 1 ? 4 : 2.5}
              fill="#6366f1"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          ))}

          <text
            x={chartData.padLeft}
            y={chartData.height - 6}
            className="fill-slate-400 text-[10px]"
          >
            0s
          </text>
          <text
            x={chartData.padLeft + chartData.plotW / 2}
            y={chartData.height - 6}
            textAnchor="middle"
            className="fill-slate-400 text-[10px]"
          >
            {Math.round(duration / 2)}s
          </text>
          <text
            x={chartData.padLeft + chartData.plotW}
            y={chartData.height - 6}
            textAnchor="end"
            className="fill-slate-400 text-[10px]"
          >
            {duration}s
          </text>
        </svg>
      </div>
    </div>
  );
}
