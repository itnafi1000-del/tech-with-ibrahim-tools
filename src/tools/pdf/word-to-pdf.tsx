import { useCallback, useState } from 'react';
import { Download, FileCheck2, FileType2, Printer, Sparkles } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  convertDocxEncoding,
  parseDocxWithFontAwareness,
  type DocxBlock,
  type DocxParagraphBlock,
  type DocxTextRun,
  type ParsedDocxDocument,
} from '../../engines/bangla';
import { canvasesToA4Pdf, triggerDownload } from '../../engines/pdf';
import { desktopConvertWordToPdfNative, isDesktopApp } from '../../lib/desktop';
import { usePrivacyWipe } from '../../lib/storage';

type RenderMode = 'smart-unicode' | 'native-bijoy';

const BANGLA_FONT_STACK =
  '"Nirmala UI", "SolaimanLipi", "Kalpurush", "Nikosh", "Noto Sans Bengali", "Hind Siliguri", "Segoe UI", Arial, sans-serif';
const BIJOY_FONT_STACK =
  '"SutonnyMJ", "Sutonny", "SulekhaMJ", "TonnyBanglaMJ", Arial, sans-serif';
const ENGLISH_FONT_STACK = '"Calibri", "Segoe UI", Arial, sans-serif';

function resolveRenderFont(run: DocxTextRun, mode: RenderMode): string {
  if (run.script === 'bijoy') {
    return mode === 'native-bijoy' ? BIJOY_FONT_STACK : BANGLA_FONT_STACK;
  }
  if (run.script === 'unicode_bangla') {
    return BANGLA_FONT_STACK;
  }
  return ENGLISH_FONT_STACK;
}

function resolveRunText(run: DocxTextRun, mode: RenderMode): string {
  return mode === 'native-bijoy' ? run.rawText : run.displayUnicodeText;
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

interface StyledToken {
  text: string;
  fontCss: string;
  fontSizePx: number;
  bold: boolean;
  italic: boolean;
  colorHex: string;
}

function buildCanvasTokens(runs: DocxTextRun[], mode: RenderMode, basePt: number): StyledToken[] {
  const tokens: StyledToken[] = [];
  for (const run of runs) {
    const raw = resolveRunText(run, mode);
    const fontFamily = resolveRenderFont(run, mode);
    const fontSizePx = Math.max(18, Math.round((run.fontSizePt || basePt) * 2.15));
    const fontStyle = `${run.italic ? 'italic ' : ''}${run.bold ? 'bold ' : ''}`;
    const fontCss = `${fontStyle}${fontSizePx}px ${fontFamily}`;

    const lines = raw.split('\n');
    lines.forEach((segment, lIdx) => {
      if (lIdx > 0) {
        tokens.push({
          text: '\n',
          fontCss,
          fontSizePx,
          bold: run.bold,
          italic: run.italic,
          colorHex: run.colorHex || '#0f172a',
        });
      }
      const parts = segment.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        tokens.push({
          text: part,
          fontCss,
          fontSizePx,
          bold: run.bold,
          italic: run.italic,
          colorHex: run.colorHex || '#0f172a',
        });
      }
    });
  }
  return tokens;
}

function paginateBlocksToA4Canvases(blocks: DocxBlock[], mode: RenderMode): HTMLCanvasElement[] {
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_X = 88;
  const MARGIN_TOP = 92;
  const MARGIN_BOTTOM = 88;
  const MAX_W = PAGE_W - MARGIN_X * 2;

  const canvases: HTMLCanvasElement[] = [];

  const createPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to create 2D canvas for PDF rendering.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.textBaseline = 'top';
    canvases.push(canvas);
    return ctx;
  };

  let ctx = createPage();
  let cursorY = MARGIN_TOP;

  const drawParagraph = (block: DocxParagraphBlock) => {
    let basePt = 11.5;
    let spaceAfter = 14;
    let indent = 0;

    if (block.kind === 'h1') {
      basePt = 18;
      spaceAfter = 20;
    } else if (block.kind === 'h2') {
      basePt = 14.5;
      spaceAfter = 16;
    } else if (block.kind === 'h3') {
      basePt = 12.5;
      spaceAfter = 12;
    } else if (block.kind === 'li') {
      indent = 24;
    }

    const prefixTokens: StyledToken[] =
      block.kind === 'li'
        ? [
            {
              text: '* ',
              fontCss: `bold ${Math.round(basePt * 2.15)}px ${ENGLISH_FONT_STACK}`,
              fontSizePx: Math.round(basePt * 2.15),
              bold: true,
              italic: false,
              colorHex: '#0f172a',
            },
          ]
        : [];
    const tokens = [...prefixTokens, ...buildCanvasTokens(block.runs, mode, basePt)];
    const availableW = MAX_W - indent;

    const lines: StyledToken[][] = [[]];
    let lineW = 0;
    for (const tok of tokens) {
      if (tok.text === '\n') {
        lines.push([]);
        lineW = 0;
        continue;
      }
      ctx.font = tok.fontCss;
      const w = ctx.measureText(tok.text).width;
      if (lineW > 0 && lineW + w > availableW && tok.text.trim().length > 0) {
        lines.push([tok]);
        lineW = w;
      } else {
        if (lines[lines.length - 1].length === 0 && tok.text.trim().length === 0) {
          continue;
        }
        lines[lines.length - 1].push(tok);
        lineW += w;
      }
    }

    for (const line of lines) {
      const maxFontPx = line.reduce((m, t) => Math.max(m, t.fontSizePx), Math.round(basePt * 2.15));
      const lineH = Math.round(maxFontPx * 1.48);

      if (cursorY + lineH > PAGE_H - MARGIN_BOTTOM) {
        ctx = createPage();
        cursorY = MARGIN_TOP;
      }

      let totalW = 0;
      for (const t of line) {
        ctx.font = t.fontCss;
        totalW += ctx.measureText(t.text).width;
      }

      let cursorX = MARGIN_X + indent;
      if (block.align === 'center') cursorX = MARGIN_X + indent + Math.max(0, (availableW - totalW) / 2);
      else if (block.align === 'right') cursorX = MARGIN_X + indent + Math.max(0, availableW - totalW);

      for (const t of line) {
        ctx.font = t.fontCss;
        ctx.fillStyle = t.colorHex;
        ctx.fillText(t.text, cursorX, cursorY);
        cursorX += ctx.measureText(t.text).width;
      }
      cursorY += lineH;
    }

    cursorY += spaceAfter;
  };

  for (const block of blocks) {
    if (block.kind === 'table') {
      const maxCols = Math.max(1, ...block.rows.map((r) => r.length));
      const colW = MAX_W / maxCols;
      for (const row of block.rows) {
        let rowHeight = 46;
        const cellTexts: Array<{ col: number; lines: string[]; fontCss: string }> = [];
        row.forEach((cellParas, colIdx) => {
          const text = cellParas
            .map((p) => p.runs.map((r) => resolveRunText(r, mode)).join(''))
            .join(' ');
          const hasBijoy = cellParas.some((p) => p.runs.some((r) => r.script === 'bijoy'));
          const hasBangla = cellParas.some((p) => p.runs.some((r) => r.script === 'unicode_bangla'));
          const fontFamily =
            hasBijoy && mode === 'native-bijoy'
              ? BIJOY_FONT_STACK
              : hasBijoy || hasBangla
                ? BANGLA_FONT_STACK
                : ENGLISH_FONT_STACK;
          const fontCss = `21px ${fontFamily}`;
          ctx.font = fontCss;
          const words = text.split(/\s+/).filter(Boolean);
          const wrapped: string[] = [];
          let cur = '';
          for (const w of words) {
            const candidate = cur ? `${cur} ${w}` : w;
            if (ctx.measureText(candidate).width <= colW - 18) {
              cur = candidate;
            } else {
              if (cur) wrapped.push(cur);
              cur = w;
            }
          }
          if (cur) wrapped.push(cur);
          const h = Math.max(46, wrapped.length * 30 + 18);
          if (h > rowHeight) rowHeight = h;
          cellTexts.push({ col: colIdx, lines: wrapped.length > 0 ? wrapped : [''], fontCss });
        });

        if (cursorY + rowHeight > PAGE_H - MARGIN_BOTTOM) {
          ctx = createPage();
          cursorY = MARGIN_TOP;
        }

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        for (let c = 0; c < maxCols; c++) {
          ctx.strokeRect(MARGIN_X + c * colW, cursorY, colW, rowHeight);
        }
        for (const ct of cellTexts) {
          ctx.font = ct.fontCss;
          ctx.fillStyle = '#0f172a';
          ct.lines.forEach((ln, idx) => {
            ctx.fillText(ln, MARGIN_X + ct.col * colW + 9, cursorY + 9 + idx * 30);
          });
        }
        cursorY += rowHeight;
      }
      cursorY += 18;
    } else {
      drawParagraph(block);
    }
  }

  return canvases;
}

function DocxParagraphPreview({
  block,
  mode,
}: {
  block: DocxParagraphBlock;
  mode: RenderMode;
}) {
  const Tag = block.kind === 'h1' ? 'h1' : block.kind === 'h2' ? 'h2' : block.kind === 'h3' ? 'h3' : 'p';
  const alignClass =
    block.align === 'center'
      ? 'text-center'
      : block.align === 'right'
        ? 'text-right'
        : block.align === 'justify'
          ? 'text-justify'
          : 'text-left';

  const baseClass =
    block.kind === 'h1'
      ? 'mb-3 text-2xl font-bold'
      : block.kind === 'h2'
        ? 'mb-2 mt-4 text-lg font-bold'
        : block.kind === 'h3'
          ? 'mb-1.5 mt-3 text-base font-semibold'
          : block.kind === 'li'
            ? 'mb-1.5 ml-5 list-item text-sm leading-relaxed'
            : 'mb-2 text-sm leading-relaxed';

  return (
    <Tag className={`${baseClass} ${alignClass}`}>
      {block.runs.map((run, idx) => (
        <span
          key={idx}
          style={{
            fontFamily: resolveRenderFont(run, mode),
            fontWeight: run.bold ? 700 : undefined,
            fontStyle: run.italic ? 'italic' : undefined,
            textDecoration: run.underline ? 'underline' : undefined,
            color: run.colorHex,
          }}
        >
          {resolveRunText(run, mode)}
        </span>
      ))}
    </Tag>
  );
}

export default function WordToPdfTool() {
  const [fileName, setFileName] = useState('');
  const [rawFileName, setRawFileName] = useState('');
  const [rawBuffer, setRawBuffer] = useState<ArrayBuffer | null>(null);
  const [parsedDoc, setParsedDoc] = useState<ParsedDocxDocument | null>(null);
  const [renderMode, setRenderMode] = useState<RenderMode>('smart-unicode');
  const [isLegacyDoc, setIsLegacyDoc] = useState(false);

  const [parsing, setParsing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [nativeBusy, setNativeBusy] = useState(false);
  const [convertingDocx, setConvertingDocx] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setRawFileName('');
    setRawBuffer(null);
    setParsedDoc(null);
    setIsLegacyDoc(false);
    setNotice(null);
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    setParsing(true);
    setParsedDoc(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const lowerName = file.name.toLowerCase();
      setRawFileName(file.name);
      setFileName(file.name.replace(/\.docx?$/i, ''));
      setRawBuffer(arrayBuffer);

      if (lowerName.endsWith('.doc') && !lowerName.endsWith('.docx')) {
        setIsLegacyDoc(true);
        setNotice(
          isDesktopApp()
            ? 'Legacy .doc file loaded. Click "1:1 Native MS Word / LibreOffice PDF" to preserve exact Bijoy SutonnyMJ fonts and layout.'
            : 'Legacy .doc files require the Windows Desktop App (.exe) with MS Word/LibreOffice, or save the file as .docx first.',
        );
        return;
      }

      setIsLegacyDoc(false);
      const parsed = await parseDocxWithFontAwareness(arrayBuffer);
      setParsedDoc(parsed);

      if (parsed.stats.bijoyRuns > 0) {
        setNotice(
          `Detected ${parsed.stats.bijoyRuns} Bijoy (SutonnyMJ) run(s), ${parsed.stats.unicodeBanglaRuns} Unicode Bangla run(s), and ${parsed.stats.englishRuns} English run(s). Smart Unicode mode prevents broken glyphs on every PC.`,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to parse Word file. Ensure it is a valid .docx document.',
      );
    } finally {
      setParsing(false);
    }
  }, []);

  const handleDownloadPdf = async () => {
    if (!parsedDoc) return;
    setError(null);
    setExporting(true);
    try {
      const canvases = paginateBlocksToA4Canvases(parsedDoc.blocks, renderMode);
      const pdfBytes = await canvasesToA4Pdf(canvases);
      const suffix = renderMode === 'native-bijoy' ? '_bijoy' : '';
      triggerDownload(pdfBytes, `${fileName || 'document'}${suffix}.pdf`);
      setNotice(
        renderMode === 'native-bijoy'
          ? 'Exported PDF keeping original Bijoy (SutonnyMJ) encoding.'
          : 'Exported Smart Bangla + English PDF with crisp fonts (zero broken glyphs).',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleNativeExportPdf = async () => {
    if (!rawBuffer || !rawFileName) return;
    setError(null);
    setNativeBusy(true);
    try {
      const b64 = arrayBufferToBase64(rawBuffer);
      const result = await desktopConvertWordToPdfNative(rawFileName, b64);
      const pdfBytes = base64ToUint8Array(result.pdfBase64);
      triggerDownload(pdfBytes, result.fileName || `${fileName || 'document'}.pdf`);
      setNotice(
        `Exported exact 1:1 PDF via ${result.engine === 'ms-word' ? 'Microsoft Word' : 'LibreOffice'} — original Bijoy SutonnyMJ fonts, tables & layout preserved!`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg.replace('NATIVE_OFFICE_UNAVAILABLE: ', ''));
    } finally {
      setNativeBusy(false);
    }
  };

  const handleConvertDocxFile = async (mode: 'bijoy-to-unicode' | 'unicode-to-bijoy') => {
    if (!rawBuffer || isLegacyDoc) return;
    setError(null);
    setConvertingDocx(true);
    try {
      const outBytes = await convertDocxEncoding(rawBuffer, mode);
      const outName =
        mode === 'bijoy-to-unicode'
          ? `${fileName || 'document'}_unicode.docx`
          : `${fileName || 'document'}_bijoy_sutonny.docx`;
      triggerDownload(
        outBytes,
        outName,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      );
      setNotice(
        mode === 'bijoy-to-unicode'
          ? 'Downloaded converted .docx (Bijoy -> Avro/Unicode Nirmala UI; English untouched).'
          : 'Downloaded converted .docx (Avro/Unicode -> Bijoy SutonnyMJ; English untouched).',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to convert .docx encoding.');
    } finally {
      setConvertingDocx(false);
    }
  };

  return (
    <div className="space-y-5">
      <UniversalUploader
        accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
        multiple={false}
        enableCamera={false}
        label="Drop a Word (.docx or .doc) file — Bijoy (SutonnyMJ), Avro/Unicode & English supported"
        hint="Font-aware OOXML parser prevents broken Bangla + Native MS Word/LibreOffice 1:1 PDF on Desktop App"
        onFiles={handleFiles}
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {parsing ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Inspecting Word fonts (SutonnyMJ / Unicode / English)...
        </div>
      ) : null}

      {(parsedDoc || isLegacyDoc) && rawBuffer ? (
        <div className="space-y-4">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FileCheck2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {rawFileName} Ready
                  </p>
                  {parsedDoc ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Detected: <strong>{parsedDoc.stats.bijoyRuns}</strong> Bijoy runs |{' '}
                      <strong>{parsedDoc.stats.unicodeBanglaRuns}</strong> Unicode Bangla runs |{' '}
                      <strong>{parsedDoc.stats.englishRuns}</strong> English runs
                      {parsedDoc.stats.detectedFonts.length > 0
                        ? ` (${parsedDoc.stats.detectedFonts.slice(0, 4).join(', ')})`
                        : ''}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Legacy .doc format — use Native MS Word / LibreOffice export below.
                    </p>
                  )}
                </div>
              </div>

              {isDesktopApp() ? (
                <button
                  type="button"
                  disabled={nativeBusy}
                  onClick={() => void handleNativeExportPdf()}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Printer className="h-4 w-4" />
                  <span>
                    {nativeBusy
                      ? 'Exporting via Office...'
                      : '1:1 Native MS Word / LibreOffice PDF'}
                  </span>
                </button>
              ) : null}
            </div>

            {parsedDoc ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRenderMode('smart-unicode')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      renderMode === 'smart-unicode'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Smart Bangla + English (No Broken Font)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenderMode('native-bijoy')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      renderMode === 'native-bijoy'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'border border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Keep Native Bijoy (SutonnyMJ)
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <PrintPortal paperSize="A4" triggerLabel="Print A4 PDF">
                    <div className="mx-auto w-[210mm] bg-white p-[16mm] text-slate-900">
                      {parsedDoc.blocks.map((block, bIdx) =>
                        block.kind === 'table' ? (
                          <table
                            key={bIdx}
                            className="my-3 w-full border-collapse text-xs"
                          >
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {row.map((cellParas, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="border border-slate-300 p-2 align-top"
                                    >
                                      {cellParas.map((cp, pIdx) => (
                                        <DocxParagraphPreview
                                          key={pIdx}
                                          block={cp}
                                          mode={renderMode}
                                        />
                                      ))}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <DocxParagraphPreview key={bIdx} block={block} mode={renderMode} />
                        ),
                      )}
                    </div>
                  </PrintPortal>

                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => void handleDownloadPdf()}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>{exporting ? 'Exporting PDF...' : 'Download .pdf'}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {parsedDoc ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Convert .docx Encoding (layout preserved):
                </span>
                <button
                  type="button"
                  disabled={convertingDocx}
                  onClick={() => void handleConvertDocxFile('bijoy-to-unicode')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-900 hover:border-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <FileType2 className="h-3.5 w-3.5" />
                  <span>Bijoy -&gt; Unicode .docx</span>
                </button>
                <button
                  type="button"
                  disabled={convertingDocx}
                  onClick={() => void handleConvertDocxFile('unicode-to-bijoy')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-900 hover:border-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <FileType2 className="h-3.5 w-3.5" />
                  <span>Unicode -&gt; Bijoy .docx</span>
                </button>
              </div>
            ) : null}
          </div>

          {parsedDoc ? (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-6 dark:border-slate-800 dark:bg-slate-950">
              <div className="mx-auto min-h-[297mm] w-full max-w-[210mm] rounded-lg bg-white p-10 text-slate-900 shadow-md">
                {parsedDoc.blocks.map((block, bIdx) =>
                  block.kind === 'table' ? (
                    <table key={bIdx} className="my-4 w-full border-collapse text-xs">
                      <tbody>
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cellParas, cIdx) => (
                              <td key={cIdx} className="border border-slate-300 p-2 align-top">
                                {cellParas.map((cp, pIdx) => (
                                  <DocxParagraphPreview
                                    key={pIdx}
                                    block={cp}
                                    mode={renderMode}
                                  />
                                ))}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <DocxParagraphPreview key={bIdx} block={block} mode={renderMode} />
                  ),
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
