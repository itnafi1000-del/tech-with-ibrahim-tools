import { useCallback, useMemo, useState } from 'react';
import { Document, HeadingLevel, Packer, PageBreak, Paragraph, TextRun } from 'docx';
import { Download, FileType2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import {
  bijoyToUnicode,
  hasUnicodeBangla,
  looksLikeBijoyText,
  splitMixedBanglaEnglishRuns,
  unicodeToBijoy,
} from '../../engines/bangla';
import {
  extractPdfTextPages,
  triggerDownload,
  type ExtractedPdfPageText,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

type DocxOutputMode = 'auto' | 'unicode' | 'bijoy';

export default function PdfToWordTool() {
  const [fileName, setFileName] = useState('');
  const [pages, setPages] = useState<ExtractedPdfPageText[]>([]);
  const [includePageBreaks, setIncludePageBreaks] = useState(true);
  const [outputMode, setOutputMode] = useState<DocxOutputMode>('auto');
  const [editedText, setEditedText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setPages([]);
    setEditedText('');
    setError(null);
  });

  const detection = useMemo(() => {
    const hasUnicode = hasUnicodeBangla(editedText);
    const hasBijoy = looksLikeBijoyText(editedText);
    return { hasUnicode, hasBijoy };
  }, [editedText]);

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setExtracting(true);
    setPages([]);
    setEditedText('');

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extracted = await extractPdfTextPages(bytes);
      setFileName(file.name.replace(/\.pdf$/i, ''));
      setPages(extracted);
      setEditedText(
        extracted
          .map((p) =>
            p.lines.length > 0
              ? p.lines.join('\n')
              : `[Page ${p.pageNumber}: No selectable text detected]`,
          )
          .join('\n\n--- Page Break ---\n\n'),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to extract text from PDF.',
      );
    } finally {
      setExtracting(false);
    }
  }, []);

  const buildRunsForLine = (line: string, boldHeading: boolean): TextRun[] => {
    if (outputMode === 'auto') {
      const font = hasUnicodeBangla(line)
        ? 'Nirmala UI'
        : looksLikeBijoyText(line)
          ? 'SutonnyMJ'
          : 'Calibri';
      return [new TextRun({ text: line, bold: boldHeading, size: boldHeading ? 26 : 22, font })];
    }

    if (outputMode === 'unicode') {
      const normalized = looksLikeBijoyText(line) ? bijoyToUnicode(line) : line;
      return splitMixedBanglaEnglishRuns(normalized).map(
        (seg) =>
          new TextRun({
            text: seg.text,
            bold: boldHeading,
            size: boldHeading ? 26 : 22,
            font: seg.script === 'bangla' ? 'Nirmala UI' : 'Calibri',
          }),
      );
    }

    // Bijoy ANSI output (.docx with SutonnyMJ for Bangla runs, Calibri for English)
    const unicodeLine = hasUnicodeBangla(line) ? line : line;
    if (hasUnicodeBangla(unicodeLine)) {
      return splitMixedBanglaEnglishRuns(unicodeLine).map(
        (seg) =>
          new TextRun({
            text: seg.script === 'bangla' ? unicodeToBijoy(seg.text) : seg.text,
            bold: boldHeading,
            size: boldHeading ? 26 : 22,
            font: seg.script === 'bangla' ? 'SutonnyMJ' : 'Calibri',
          }),
      );
    }
    return [
      new TextRun({
        text: line,
        bold: boldHeading,
        size: boldHeading ? 26 : 22,
        font: looksLikeBijoyText(line) ? 'SutonnyMJ' : 'Calibri',
      }),
    ];
  };

  const handleExportDocx = async () => {
    if (!editedText.trim()) return;
    setError(null);
    setBuilding(true);
    try {
      const sectionsByBreak = editedText.split(/\n*--- Page Break ---\n*/g);
      const children: Paragraph[] = [];

      sectionsByBreak.forEach((block, sIdx) => {
        if (sIdx > 0 && includePageBreaks) {
          children.push(
            new Paragraph({
              children: [new PageBreak()],
            }),
          );
        }

        const lines = block.split(/\r?\n/);
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) {
            children.push(new Paragraph({ text: '' }));
            continue;
          }

          const looksLikeHeading =
            line.length <= 72 &&
            !line.endsWith('.') &&
            (line === line.toUpperCase() || /^[A-Z0-9\s:&/-]+$/.test(line));

          if (looksLikeHeading && line.length > 2) {
            children.push(
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 160, after: 80 },
                children: buildRunsForLine(line, true),
              }),
            );
          } else {
            children.push(
              new Paragraph({
                spacing: { after: 100 },
                children: buildRunsForLine(line, false),
              }),
            );
          }
        }
      });

      const doc = new Document({
        creator: 'Tech With Ibrahim Tools',
        title: fileName || 'Converted Document',
        sections: [{ children }],
      });

      const blob = await Packer.toBlob(doc);
      const suffix =
        outputMode === 'bijoy' ? '_bijoy_sutonny' : outputMode === 'unicode' ? '_unicode' : '';
      triggerDownload(
        blob,
        `${fileName || 'converted'}${suffix}.docx`,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate .docx file.',
      );
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className="space-y-6">
      <UniversalUploader
        accept=".pdf,application/pdf"
        multiple={false}
        enableCamera={false}
        label="Drop a PDF file to convert into an editable Word (.docx) document"
        hint="Supports Avro/Unicode Bangla (Nirmala UI), Bijoy ANSI (SutonnyMJ) & English cleanly"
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

      {extracting ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Extracting text structure from PDF pages...
        </div>
      ) : null}

      {pages.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <FileType2 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {fileName}.pdf ({pages.length} page{pages.length > 1 ? 's' : ''})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Detected:{' '}
                  {detection.hasBijoy
                    ? 'Bijoy ANSI (SutonnyMJ)'
                    : detection.hasUnicode
                      ? 'Avro / Unicode Bangla'
                      : 'English / Latin'}
                  {' '}— choose output encoding below.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={outputMode}
                onChange={(e) => setOutputMode(e.target.value as DocxOutputMode)}
                aria-label="DOCX Output Encoding"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="auto">Keep Original (Auto)</option>
                <option value="unicode">Avro / Unicode Bangla (.docx — Nirmala UI)</option>
                <option value="bijoy">Bijoy ANSI (.docx — SutonnyMJ)</option>
              </select>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includePageBreaks}
                  onChange={(e) => setIncludePageBreaks(e.target.checked)}
                  className="h-4 w-4 rounded accent-indigo-600"
                />
                <span>Preserve page breaks</span>
              </label>

              <button
                type="button"
                disabled={building || !editedText.trim()}
                onClick={() => void handleExportDocx()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>{building ? 'Creating DOCX...' : 'Download .docx'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4">
            <textarea
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              rows={16}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
