import { useMemo, useState } from 'react';
import { ArrowLeftRight, Columns2, List, RotateCcw, Sparkles } from 'lucide-react';
import { usePrivacyWipe } from '../../lib/storage';

type DiffOpType = 'equal' | 'insert' | 'delete';

interface DiffItem<T> {
  type: DiffOpType;
  value: T;
}

interface LineDiffRow {
  type: 'equal' | 'insert' | 'delete' | 'modified';
  leftLineNo: number | null;
  rightLineNo: number | null;
  leftText: string;
  rightText: string;
  leftTokens?: DiffItem<string>[];
  rightTokens?: DiffItem<string>[];
}

/**
 * Genuine Myers O(ND) shortest edit script algorithm over generic token sequences.
 */
function myersDiff<T>(
  a: T[],
  b: T[],
  equals: (x: T, y: T) => boolean = (x, y) => x === y,
): DiffItem<T>[] {
  const n = a.length;
  const m = b.length;
  const max = n + m;
  if (max === 0) return [];

  const offset = max;
  const v = new Int32Array(2 * max + 1);
  const trace: Int32Array[] = [];

  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
        x = v[offset + k + 1];
      } else {
        x = v[offset + k - 1] + 1;
      }
      let y = x - k;
      while (x < n && y < m && equals(a[x], b[y])) {
        x++;
        y++;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        return backtrackMyers(a, b, trace, d, offset);
      }
    }
  }
  return [];
}

function backtrackMyers<T>(
  a: T[],
  b: T[],
  trace: Int32Array[],
  finalD: number,
  offset: number,
): DiffItem<T>[] {
  let x = a.length;
  let y = b.length;
  const result: DiffItem<T>[] = [];

  for (let d = finalD; d >= 0; d--) {
    const v = trace[d];
    const k = x - y;
    let prevK: number;
    if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = v[offset + prevK];
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) {
      result.push({ type: 'equal', value: a[x - 1] });
      x--;
      y--;
    }

    if (d > 0) {
      if (x === prevX) {
        result.push({ type: 'insert', value: b[y - 1] });
        y--;
      } else {
        result.push({ type: 'delete', value: a[x - 1] });
        x--;
      }
    }
  }

  result.reverse();
  return result;
}

function tokenizeWords(line: string): string[] {
  return line.match(/\S+|\s+/g) ?? [];
}

const SAMPLE_LEFT = `name: tech-with-ibrahim-tools
mode: offline-first
version: 1.0.0
features:
  - Avro Phonetic Engine
  - PDF Merger & Splitter
  - Passport Photo Maker
  - Cash Memo & Ledger
license: Free Personal Brand`;

const SAMPLE_RIGHT = `name: tech-with-ibrahim-tools
mode: offline-first-pwa
version: 1.2.0
features:
  - Avro Phonetic & Bijoy Engine
  - PDF Merger & Page Organizer
  - Passport Photo Maker (8 Countries)
  - Shop Cash Memo & Due Ledger
  - Typing Speed Test
license: 100% Free Personal Brand`;

export default function TextDiffTool() {
  const [leftText, setLeftText] = useState<string>(SAMPLE_LEFT);
  const [rightText, setRightText] = useState<string>(SAMPLE_RIGHT);
  const [viewMode, setViewMode] = useState<'side-by-side' | 'inline'>('side-by-side');
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [wordHighlight, setWordHighlight] = useState(true);

  usePrivacyWipe(() => {
    setLeftText('');
    setRightText('');
  });

  const diffData = useMemo(() => {
    const leftLines = leftText.split(/\r\n|\r|\n/);
    const rightLines = rightText.split(/\r\n|\r|\n/);

    const normalize = (line: string) => {
      let s = line;
      if (ignoreWhitespace) s = s.replace(/\s+/g, ' ').trim();
      if (ignoreCase) s = s.toLowerCase();
      return s;
    };

    const rawOps = myersDiff(
      leftLines,
      rightLines,
      (x, y) => normalize(x) === normalize(y),
    );

    // Pair consecutive delete + insert blocks into side-by-side modified rows
    const rows: LineDiffRow[] = [];
    let leftNo = 1;
    let rightNo = 1;
    let additions = 0;
    let deletions = 0;
    let unchanged = 0;

    let i = 0;
    while (i < rawOps.length) {
      const op = rawOps[i];
      if (op.type === 'equal') {
        unchanged++;
        rows.push({
          type: 'equal',
          leftLineNo: leftNo++,
          rightLineNo: rightNo++,
          leftText: op.value,
          rightText: op.value,
        });
        i++;
        continue;
      }

      const dels: string[] = [];
      const ins: string[] = [];
      while (i < rawOps.length && rawOps[i].type !== 'equal') {
        if (rawOps[i].type === 'delete') {
          dels.push(rawOps[i].value);
        } else {
          ins.push(rawOps[i].value);
        }
        i++;
      }

      deletions += dels.length;
      additions += ins.length;

      const pairCount = Math.max(dels.length, ins.length);
      for (let p = 0; p < pairCount; p++) {
        const l = dels[p];
        const r = ins[p];
        if (l !== undefined && r !== undefined) {
          let leftTokens: DiffItem<string>[] | undefined;
          let rightTokens: DiffItem<string>[] | undefined;
          if (wordHighlight) {
            const wOps = myersDiff(
              tokenizeWords(l),
              tokenizeWords(r),
              (x, y) => (ignoreCase ? x.toLowerCase() === y.toLowerCase() : x === y),
            );
            leftTokens = wOps.filter((w) => w.type !== 'insert');
            rightTokens = wOps.filter((w) => w.type !== 'delete');
          }
          rows.push({
            type: 'modified',
            leftLineNo: leftNo++,
            rightLineNo: rightNo++,
            leftText: l,
            rightText: r,
            leftTokens,
            rightTokens,
          });
        } else if (l !== undefined) {
          rows.push({
            type: 'delete',
            leftLineNo: leftNo++,
            rightLineNo: null,
            leftText: l,
            rightText: '',
          });
        } else if (r !== undefined) {
          rows.push({
            type: 'insert',
            leftLineNo: null,
            rightLineNo: rightNo++,
            leftText: '',
            rightText: r,
          });
        }
      }
    }

    return { rows, additions, deletions, unchanged };
  }, [leftText, rightText, ignoreWhitespace, ignoreCase, wordHighlight]);

  const handleSwap = () => {
    setLeftText(rightText);
    setRightText(leftText);
  };

  const handleLoadSample = () => {
    setLeftText(SAMPLE_LEFT);
    setRightText(SAMPLE_RIGHT);
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('side-by-side')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'side-by-side'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Side-by-Side</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('inline')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'inline'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Inline Unified</span>
          </button>

          <div className="ml-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={wordHighlight}
                onChange={(e) => setWordHighlight(e.target.checked)}
                className="h-3.5 w-3.5 rounded text-indigo-600"
              />
              <span>Word Diff</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={ignoreWhitespace}
                onChange={(e) => setIgnoreWhitespace(e.target.checked)}
                className="h-3.5 w-3.5 rounded text-indigo-600"
              />
              <span>Ignore Spaces</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={ignoreCase}
                onChange={(e) => setIgnoreCase(e.target.checked)}
                className="h-3.5 w-3.5 rounded text-indigo-600"
              />
              <span>Ignore Case</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            <span>Sample</span>
          </button>
          <button
            type="button"
            onClick={handleSwap}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Swap</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLeftText('');
              setRightText('');
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Input Textareas */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <label
            htmlFor="diff-original"
            className="mb-2 block text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300"
          >
            Original Text
          </label>
          <textarea
            id="diff-original"
            value={leftText}
            onChange={(e) => setLeftText(e.target.value)}
            rows={7}
            placeholder="Paste original text..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-950"
          />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <label
            htmlFor="diff-modified"
            className="mb-2 block text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300"
          >
            Modified Text
          </label>
          <textarea
            id="diff-modified"
            value={rightText}
            onChange={(e) => setRightText(e.target.value)}
            rows={7}
            placeholder="Paste modified text..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-950"
          />
        </div>
      </div>

      {/* Diff Result */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Comparison Output (Myers Diff)
          </span>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              +{diffData.additions} additions
            </span>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
              -{diffData.deletions} deletions
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {diffData.unchanged} unchanged lines
            </span>
          </div>
        </div>

        {viewMode === 'side-by-side' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse font-mono text-xs">
              <tbody>
                {diffData.rows.map((row, idx) => {
                  const leftBg =
                    row.type === 'delete' || row.type === 'modified'
                      ? 'bg-rose-50 dark:bg-rose-950/35'
                      : '';
                  const rightBg =
                    row.type === 'insert' || row.type === 'modified'
                      ? 'bg-emerald-50 dark:bg-emerald-950/35'
                      : '';

                  return (
                    <tr
                      key={idx}
                      className="border-b border-slate-100 last:border-b-0 dark:border-slate-800/70"
                    >
                      <td className="w-10 select-none border-r border-slate-200 bg-slate-50 px-2 py-1 text-right text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                        {row.leftLineNo ?? ''}
                      </td>
                      <td className={`w-1/2 whitespace-pre-wrap break-all px-3 py-1 text-slate-800 dark:text-slate-200 ${leftBg}`}>
                        {row.type === 'delete' ? (
                          <span className="mr-1.5 select-none font-bold text-rose-600 dark:text-rose-400">
                            -
                          </span>
                        ) : null}
                        {row.leftTokens
                          ? row.leftTokens.map((tok, tIdx) =>
                              tok.type === 'delete' ? (
                                <mark
                                  key={tIdx}
                                  className="rounded-xs bg-rose-200/80 px-0.5 text-rose-950 dark:bg-rose-800/70 dark:text-rose-100"
                                >
                                  {tok.value}
                                </mark>
                              ) : (
                                <span key={tIdx}>{tok.value}</span>
                              ),
                            )
                          : row.leftText}
                      </td>
                      <td className="w-10 select-none border-x border-slate-200 bg-slate-50 px-2 py-1 text-right text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                        {row.rightLineNo ?? ''}
                      </td>
                      <td className={`w-1/2 whitespace-pre-wrap break-all px-3 py-1 text-slate-800 dark:text-slate-200 ${rightBg}`}>
                        {row.type === 'insert' ? (
                          <span className="mr-1.5 select-none font-bold text-emerald-600 dark:text-emerald-400">
                            +
                          </span>
                        ) : null}
                        {row.rightTokens
                          ? row.rightTokens.map((tok, tIdx) =>
                              tok.type === 'insert' ? (
                                <mark
                                  key={tIdx}
                                  className="rounded-xs bg-emerald-200/80 px-0.5 text-emerald-950 dark:bg-emerald-800/70 dark:text-emerald-100"
                                >
                                  {tok.value}
                                </mark>
                              ) : (
                                <span key={tIdx}>{tok.value}</span>
                              ),
                            )
                          : row.rightText}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto font-mono text-xs">
            {diffData.rows.map((row, idx) => {
              if (row.type === 'equal') {
                return (
                  <div
                    key={idx}
                    className="flex border-b border-slate-100 px-3 py-1 text-slate-700 dark:border-slate-800/60 dark:text-slate-300"
                  >
                    <span className="w-10 shrink-0 select-none text-slate-400">
                      {row.leftLineNo}
                    </span>
                    <span className="w-10 shrink-0 select-none text-slate-400">
                      {row.rightLineNo}
                    </span>
                    <span className="whitespace-pre-wrap break-all">{row.leftText}</span>
                  </div>
                );
              }
              return (
                <div key={idx}>
                  {row.leftLineNo !== null ? (
                    <div className="flex border-b border-rose-100 bg-rose-50 px-3 py-1 text-rose-900 dark:border-rose-950/50 dark:bg-rose-950/35 dark:text-rose-200">
                      <span className="w-10 shrink-0 select-none text-rose-400">
                        {row.leftLineNo}
                      </span>
                      <span className="w-10 shrink-0 select-none text-rose-400">-</span>
                      <span className="whitespace-pre-wrap break-all">
                        {row.leftTokens
                          ? row.leftTokens.map((tok, tIdx) =>
                              tok.type === 'delete' ? (
                                <mark
                                  key={tIdx}
                                  className="rounded-xs bg-rose-200/90 px-0.5 text-rose-950 dark:bg-rose-800/80 dark:text-rose-50"
                                >
                                  {tok.value}
                                </mark>
                              ) : (
                                <span key={tIdx}>{tok.value}</span>
                              ),
                            )
                          : row.leftText}
                      </span>
                    </div>
                  ) : null}
                  {row.rightLineNo !== null ? (
                    <div className="flex border-b border-emerald-100 bg-emerald-50 px-3 py-1 text-emerald-900 dark:border-emerald-950/50 dark:bg-emerald-950/35 dark:text-emerald-200">
                      <span className="w-10 shrink-0 select-none text-emerald-400">+</span>
                      <span className="w-10 shrink-0 select-none text-emerald-400">
                        {row.rightLineNo}
                      </span>
                      <span className="whitespace-pre-wrap break-all">
                        {row.rightTokens
                          ? row.rightTokens.map((tok, tIdx) =>
                              tok.type === 'insert' ? (
                                <mark
                                  key={tIdx}
                                  className="rounded-xs bg-emerald-200/90 px-0.5 text-emerald-950 dark:bg-emerald-800/80 dark:text-emerald-50"
                                >
                                  {tok.value}
                                </mark>
                              ) : (
                                <span key={tIdx}>{tok.value}</span>
                              ),
                            )
                          : row.rightText}
                      </span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
