import { useCallback, useState } from 'react';
import mammoth from 'mammoth';
import { Download, FileCheck2 } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import { canvasesToA4Pdf, triggerDownload } from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface RenderBlock {
  kind: 'h1' | 'h2' | 'h3' | 'li' | 'p';
  text: string;
}

function htmlToRenderBlocks(html: string): RenderBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks: RenderBlock[] = [];

  const walk = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) blocks.push({ kind: tag, text });
      return;
    }
    if (tag === 'li') {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) blocks.push({ kind: 'li', text: `• ${text}` });
      return;
    }
    if (tag === 'p') {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) blocks.push({ kind: 'p', text });
      return;
    }
    if (tag === 'tr') {
      const cells = Array.from(node.querySelectorAll('th, td')).map((c) =>
        (c.textContent || '').replace(/\s+/g, ' ').trim(),
      );
      const rowText = cells.filter(Boolean).join('   |   ');
      if (rowText) blocks.push({ kind: 'p', text: rowText });
      return;
    }
    for (const child of Array.from(node.children)) {
      walk(child);
    }
  };

  for (const child of Array.from(doc.body.children)) {
    walk(child);
  }

  if (blocks.length === 0) {
    const plain = (doc.body.textContent || '').trim();
    if (plain) {
      for (const line of plain.split(/\r?\n/)) {
        if (line.trim()) blocks.push({ kind: 'p', text: line.trim() });
      }
    }
  }

  return blocks;
}

function paginateBlocksToA4Canvases(blocks: RenderBlock[]): HTMLCanvasElement[] {
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_X = 96;
  const MARGIN_TOP = 104;
  const MARGIN_BOTTOM = 96;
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
    ctx.fillStyle = '#0f172a';
    ctx.textBaseline = 'top';
    canvases.push(canvas);
    return ctx;
  };

  let ctx = createPage();
  let cursorY = MARGIN_TOP;

  const wrapLines = (text: string, font: string, maxWidth: number): string[] => {
    ctx.font = font;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [''];
  };

  for (const block of blocks) {
    let font = '24px "Segoe UI", Arial, sans-serif';
    let lineH = 36;
    let spaceAfter = 14;
    let indent = 0;

    if (block.kind === 'h1') {
      font = 'bold 38px "Segoe UI", Arial, sans-serif';
      lineH = 50;
      spaceAfter = 20;
    } else if (block.kind === 'h2') {
      font = 'bold 30px "Segoe UI", Arial, sans-serif';
      lineH = 42;
      spaceAfter = 16;
    } else if (block.kind === 'h3') {
      font = 'bold 26px "Segoe UI", Arial, sans-serif';
      lineH = 38;
      spaceAfter = 12;
    } else if (block.kind === 'li') {
      indent = 20;
    }

    const lines = wrapLines(block.text, font, MAX_W - indent);
    ctx.font = font;
    ctx.fillStyle = '#0f172a';

    for (const line of lines) {
      if (cursorY + lineH > PAGE_H - MARGIN_BOTTOM) {
        ctx = createPage();
        cursorY = MARGIN_TOP;
        ctx.font = font;
        ctx.fillStyle = '#0f172a';
      }
      ctx.fillText(line, MARGIN_X + indent, cursorY);
      cursorY += lineH;
    }
    cursorY += spaceAfter;
  }

  return canvases;
}

export default function WordToPdfTool() {
  const [fileName, setFileName] = useState('');
  const [htmlContent, setHtmlContent] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [parsing, setParsing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setHtmlContent('');
    setWarnings([]);
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setParsing(true);
    setHtmlContent('');
    setWarnings([]);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      setFileName(file.name.replace(/\.docx?$/i, ''));
      setHtmlContent(result.value);
      setWarnings(result.messages.map((m) => m.message));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to parse .docx file. Ensure it is a valid Word (.docx) document.',
      );
    } finally {
      setParsing(false);
    }
  }, []);

  const handleDownloadPdf = async () => {
    if (!htmlContent) return;
    setError(null);
    setExporting(true);
    try {
      const blocks = htmlToRenderBlocks(htmlContent);
      const canvases = paginateBlocksToA4Canvases(blocks);
      const pdfBytes = await canvasesToA4Pdf(canvases);
      triggerDownload(pdfBytes, `${fileName || 'document'}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        multiple={false}
        enableCamera={false}
        label="Drop a Word (.docx) file here to preview and convert to PDF"
        hint="Converts .docx locally via Mammoth + A4 PrintPortal & multi-page PDF export"
        onFiles={handleFiles}
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {parsing ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Converting Word document...
        </div>
      ) : null}

      {htmlContent ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <FileCheck2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {fileName}.docx Ready
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Print directly via A4 PrintPortal or download a paginated `.pdf` file.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <PrintPortal paperSize="A4" triggerLabel="Print A4 PDF">
                <div
                  className="mx-auto w-[210mm] bg-white p-[18mm] text-slate-900 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-2 [&_p]:text-sm [&_p]:leading-relaxed [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-1.5 [&_td]:text-xs [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:p-1.5 [&_th]:text-xs"
                  dangerouslySetInnerHTML={{ __html: htmlContent }}
                />
              </PrintPortal>

              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>{exporting ? 'Exporting PDF...' : 'Download .pdf'}</span>
              </button>
            </div>
          </div>

          {warnings.length > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
              Conversion notes: {warnings.slice(0, 3).join(' • ')}
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-6 dark:border-slate-800 dark:bg-slate-950">
            <div
              className="mx-auto min-h-[297mm] w-full max-w-[210mm] rounded-lg bg-white p-10 text-slate-900 shadow-md [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mb-1.5 [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-2.5 [&_p]:text-sm [&_p]:leading-relaxed [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2 [&_td]:text-xs [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:p-2 [&_th]:text-left [&_th]:text-xs"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
