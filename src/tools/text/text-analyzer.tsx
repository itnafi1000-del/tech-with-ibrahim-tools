import { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Clock,
  Copy,
  Download,
  Mic,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { usePrivacyWipe } from '../../lib/storage';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from',
  'has', 'have', 'he', 'her', 'his', 'i', 'in', 'is', 'it', 'its', 'my',
  'not', 'of', 'on', 'or', 'our', 'she', 'that', 'the', 'their', 'them',
  'they', 'this', 'to', 'was', 'we', 'were', 'will', 'with', 'you', 'your',
]);

const SAMPLE_TEXT = `Tech With Ibrahim Tools is an offline-first browser utility studio built for creators, students, and busy print shops.

Every text analyzer metric updates immediately in your browser without sending private drafts to any external server. You can measure word frequency, character counts, sentence density, estimated reading time, and speaking duration in seconds.

Clean writing balances clarity, rhythm, and concise vocabulary. Use the frequency table below to spot overused keywords and tighten your copy.`;

function formatDuration(minutesFloat: number): string {
  if (minutesFloat <= 0) return '0 sec';
  const totalSeconds = Math.max(1, Math.round(minutesFloat * 60));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} sec`;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs} sec`;
}

export default function TextAnalyzerTool() {
  const [text, setText] = useState<string>(SAMPLE_TEXT);
  const [ignoreStopWords, setIgnoreStopWords] = useState(true);
  const [readingWpm, setReadingWpm] = useState<number>(200);
  const [copied, setCopied] = useState(false);

  usePrivacyWipe(() => {
    setText('');
    setCopied(false);
  });

  const analysis = useMemo(() => {
    const charsWithSpaces = text.length;
    const charsWithoutSpaces = text.replace(/\s/g, '').length;
    const trimmed = text.trim();

    const rawWords = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    const wordCount = rawWords.length;

    const lines = text === '' ? 0 : text.split(/\r\n|\r|\n/).length;
    const paragraphs = trimmed
      ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
      : 0;

    const sentences = trimmed
      ? trimmed
          .split(/[.!?।]+(?=\s|$)/)
          .map((s) => s.trim())
          .filter(Boolean).length
      : 0;

    const normalizedWords = rawWords
      .map((w) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
      .filter((w) => w.length > 0);

    let totalWordChars = 0;
    let longestWord = '';
    const freqMap = new Map<string, number>();

    for (const w of normalizedWords) {
      totalWordChars += w.length;
      if (w.length > longestWord.length) {
        longestWord = w;
      }
      if (ignoreStopWords && STOP_WORDS.has(w)) continue;
      freqMap.set(w, (freqMap.get(w) ?? 0) + 1);
    }

    const avgWordLength =
      normalizedWords.length > 0
        ? (totalWordChars / normalizedWords.length).toFixed(1)
        : '0.0';

    const uniqueWords = new Set(normalizedWords).size;

    const topWords = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 15)
      .map(([word, count]) => ({
        word,
        count,
        percent:
          normalizedWords.length > 0
            ? ((count / normalizedWords.length) * 100).toFixed(1)
            : '0.0',
      }));

    const readingTime = formatDuration(wordCount / readingWpm);
    const speakingTime = formatDuration(wordCount / 130);

    return {
      charsWithSpaces,
      charsWithoutSpaces,
      wordCount,
      uniqueWords,
      sentences,
      paragraphs,
      lines,
      avgWordLength,
      longestWord,
      readingTime,
      speakingTime,
      topWords,
    };
  }, [text, ignoreStopWords, readingWpm]);

  const handleCopyText = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadReport = () => {
    const lines = [
      'Text & Word Frequency Analysis Report',
      '====================================',
      `Words: ${analysis.wordCount}`,
      `Unique Words: ${analysis.uniqueWords}`,
      `Characters (with spaces): ${analysis.charsWithSpaces}`,
      `Characters (no spaces): ${analysis.charsWithoutSpaces}`,
      `Sentences: ${analysis.sentences}`,
      `Paragraphs: ${analysis.paragraphs}`,
      `Lines: ${analysis.lines}`,
      `Average Word Length: ${analysis.avgWordLength} chars`,
      `Longest Word: ${analysis.longestWord || '-'}`,
      `Estimated Reading Time (${readingWpm} WPM): ${analysis.readingTime}`,
      `Estimated Speaking Time (130 WPM): ${analysis.speakingTime}`,
      '',
      'Top Word Frequencies:',
      ...analysis.topWords.map(
        (item, idx) => `${idx + 1}. ${item.word} — ${item.count} (${item.percent}%)`,
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `text-analysis-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxFreq = analysis.topWords[0]?.count ?? 1;

  return (
    <div className="space-y-5">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {[
          { label: 'Words', value: analysis.wordCount.toLocaleString() },
          { label: 'Chars (All)', value: analysis.charsWithSpaces.toLocaleString() },
          { label: 'Chars (No Space)', value: analysis.charsWithoutSpaces.toLocaleString() },
          { label: 'Sentences', value: analysis.sentences.toLocaleString() },
          { label: 'Paragraphs', value: analysis.paragraphs.toLocaleString() },
          { label: 'Lines', value: analysis.lines.toLocaleString() },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {stat.label}
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Time & Readability Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reading Time ({readingWpm} WPM)
            </p>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              {analysis.readingTime}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Mic className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Speaking Time (130 WPM)
            </p>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              {analysis.speakingTime}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Unique Words / Avg Length
          </p>
          <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
            {analysis.uniqueWords} unique · {analysis.avgWordLength} chars
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <label
            htmlFor="reading-speed-select"
            className="block text-xs text-slate-500 dark:text-slate-400"
          >
            Reading Speed Pace
          </label>
          <select
            id="reading-speed-select"
            value={readingWpm}
            onChange={(e) => setReadingWpm(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value={150}>Slow (150 WPM)</option>
            <option value={200}>Average (200 WPM)</option>
            <option value={250}>Fast (250 WPM)</option>
          </select>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Editor */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="analyzer-textarea"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Source Text
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setText(SAMPLE_TEXT)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Sparkles className="h-3 w-3 text-indigo-500" aria-hidden="true" />
                <span>Sample</span>
              </button>
              <button
                type="button"
                onClick={() => setText((t) => t.toUpperCase())}
                disabled={!text}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                UPPER
              </button>
              <button
                type="button"
                onClick={() => setText((t) => t.toLowerCase())}
                disabled={!text}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                lower
              </button>
              <button
                type="button"
                onClick={() =>
                  setText((t) =>
                    t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(),
                  )
                }
                disabled={!text}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clean Spaces
              </button>
              <button
                type="button"
                onClick={handleCopyText}
                disabled={!text}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setText('')}
                disabled={!text}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <textarea
            id="analyzer-textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste or type any article, essay, caption, or document text here..."
            rows={14}
            className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
          />
        </div>

        {/* Word Frequency Table */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Top Word Frequency
              </h2>
            </div>
            <button
              type="button"
              onClick={handleDownloadReport}
              disabled={!text}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>Report</span>
            </button>
          </div>

          <label className="mb-3 flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={ignoreStopWords}
              onChange={(e) => setIgnoreStopWords(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Ignore common stop words (the, and, is...)</span>
          </label>

          {analysis.topWords.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Enter text to inspect keyword density and word frequency.
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto pr-1">
              {analysis.topWords.map((item) => {
                const widthPct = Math.max(8, Math.round((item.count / maxFreq) * 100));
                return (
                  <div
                    key={item.word}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {item.word}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {item.count} ({item.percent}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-500 transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
