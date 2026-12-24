import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  FileText,
  Loader2,
  RotateCcw,
  ScanText,
  Sparkles,
} from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { runOcr } from '../../engines/ocr';
import { usePrivacyWipe } from '../../lib/storage';

export interface ParsedNidResult {
  nidNumber: string | null;
  nidType:
    | 'Smart Card (10-digit)'
    | 'Old NID (13-digit)'
    | 'Old NID (17-digit)'
    | 'Unknown';
  nameEnglish: string | null;
  nameBangla: string | null;
  fatherName: string | null;
  motherName: string | null;
  dateOfBirth: string | null;
  rawText: string;
}

const BANGLA_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function normalizeDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BANGLA_DIGITS[ch] ?? ch);
}

function cleanValue(val: string | undefined | null): string | null {
  if (!val) return null;
  const cleaned = val
    .replace(/^[:\-\s.]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

function hasBanglaChars(str: string): boolean {
  return /[\u0980-\u09FF]/.test(str);
}

function detectNidType(digits: string | null): ParsedNidResult['nidType'] {
  if (!digits) return 'Unknown';
  if (digits.length === 10) return 'Smart Card (10-digit)';
  if (digits.length === 13) return 'Old NID (13-digit)';
  if (digits.length === 17) return 'Old NID (17-digit)';
  return 'Unknown';
}

export function parseBdNidText(rawText: string): ParsedNidResult {
  const normalized = normalizeDigits(rawText || '').replace(/\r\n/g, '\n');
  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let nameEnglish: string | null = null;
  let nameBangla: string | null = null;
  let fatherName: string | null = null;
  let motherName: string | null = null;
  let dateOfBirth: string | null = null;
  let nidNumber: string | null = null;

  const isHeaderNoise = (line: string) =>
    /government|people.?s republic|bangladesh|national id|জাতীয় পরিচয়|গণপ্রজাতন্ত্রী|বাংলাদেশ|smart card/i.test(
      line,
    );

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const nextLine = lines[i + 1] ?? '';

    // Bangla Name
    if (!nameBangla) {
      const bnNameMatch = line.match(/^(?:নাম|Name\s*\(Bangla\)|Bangla\s*Name)\s*[:\-]?\s*(.*)$/i);
      if (bnNameMatch) {
        const inline = cleanValue(bnNameMatch[1]);
        if (inline && hasBanglaChars(inline)) {
          nameBangla = inline;
        } else if (nextLine && hasBanglaChars(nextLine) && !/^(?:পিতা|মাতা|জন্ম)/i.test(nextLine)) {
          nameBangla = cleanValue(nextLine);
        }
      }
    }

    // English Name
    if (!nameEnglish) {
      const enNameMatch = line.match(/^(?:Name\s*(?:\(English\))?|English\s*Name)\s*[:\-]?\s*(.*)$/i);
      if (enNameMatch) {
        const inline = cleanValue(enNameMatch[1]);
        if (inline && !hasBanglaChars(inline)) {
          nameEnglish = inline;
        } else if (nextLine && /^[A-Z][A-Za-z.\s'-]{2,}$/.test(nextLine)) {
          nameEnglish = cleanValue(nextLine);
        }
      }
    }

    // Father's Name
    if (!fatherName) {
      const fatherMatch = line.match(
        /^(?:Father(?:'s)?\s*Name|Father|পিতা(?:র\s*নাম)?)\s*[:\-]?\s*(.*)$/i,
      );
      if (fatherMatch) {
        const inline = cleanValue(fatherMatch[1]);
        if (inline) {
          fatherName = inline;
        } else if (nextLine && !/^(?:Mother|মাতা|Date|জন্ম|ID|NID)/i.test(nextLine)) {
          fatherName = cleanValue(nextLine);
        }
      }
    }

    // Mother's Name
    if (!motherName) {
      const motherMatch = line.match(
        /^(?:Mother(?:'s)?\s*Name|Mother|মাতা(?:র\s*নাম)?)\s*[:\-]?\s*(.*)$/i,
      );
      if (motherMatch) {
        const inline = cleanValue(motherMatch[1]);
        if (inline) {
          motherName = inline;
        } else if (nextLine && !/^(?:Date|DOB|জন্ম|ID|NID)/i.test(nextLine)) {
          motherName = cleanValue(nextLine);
        }
      }
    }

    // Date of Birth
    if (!dateOfBirth) {
      const dobMatch = line.match(
        /(?:Date\s*of\s*Birth|DOB|জন্ম\s*তারিখ)\s*[:\-]?\s*(.+)$/i,
      );
      if (dobMatch) {
        dateOfBirth = cleanValue(dobMatch[1]);
      }
    }

    // NID Number (labeled)
    if (!nidNumber) {
      const nidLabelMatch = line.match(
        /(?:NID\s*(?:No|Number)?|ID\s*(?:NO|No|Number)?|National\s*ID|জাতীয়\s*পরিচয়(?:পত্র)?\s*(?:নং|নম্বর)?)\s*[:\-.]?\s*([\d\s-]{10,24})/i,
      );
      if (nidLabelMatch) {
        const digits = nidLabelMatch[1].replace(/\D/g, '');
        if (digits.length === 10 || digits.length === 13 || digits.length === 17) {
          nidNumber = digits;
        }
      }
    }
  }

  // Fallback heuristics for unlabeled OCR output
  if (!nidNumber) {
    const spacedDigitCandidates = normalized.match(/\b(?:\d[\s-]?){10,17}\b/g) ?? [];
    for (const candidate of spacedDigitCandidates) {
      const digits = candidate.replace(/\D/g, '');
      if (digits.length === 17 || digits.length === 13 || digits.length === 10) {
        nidNumber = digits;
        break;
      }
    }
  }

  if (!dateOfBirth) {
    const dobRegex =
      /\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})\b/i;
    const match = normalized.match(dobRegex);
    if (match) {
      dateOfBirth = cleanValue(match[1]);
    }
  }

  if (!nameEnglish) {
    for (const line of lines) {
      if (isHeaderNoise(line)) continue;
      if (/^(?:Father|Mother|Date|DOB|ID|NID)/i.test(line)) continue;
      if (/^[A-Z][A-Z\s.'-]{3,}$/.test(line) && line.split(/\s+/).length >= 2) {
        nameEnglish = cleanValue(line);
        break;
      }
    }
  }

  return {
    nidNumber,
    nidType: detectNidType(nidNumber),
    nameEnglish,
    nameBangla,
    fatherName,
    motherName,
    dateOfBirth,
    rawText,
  };
}

const SAMPLE_NID_TEXT = `Government of the People's Republic of Bangladesh
National ID Card / জাতীয় পরিচয়পত্র
নাম: মোঃ ইব্রাহিম খলিল
Name: MD IBRAHIM KHALIL
পিতা: মোঃ আব্দুল করিম
মাতা: রহিমা বেগম
Date of Birth: 15 Aug 1996
ID NO: 552 341 9087`;

export default function BdNidReaderTool() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [parsed, setParsed] = useState<ParsedNidResult>(() => parseBdNidText(''));
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const resetAll = useCallback(() => {
    setImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRawText('');
    setParsed(parseBdNidText(''));
    setIsScanning(false);
    setProgress(0);
    setConfidence(null);
    setError(null);
    setCopiedKey(null);
  }, []);

  usePrivacyWipe(resetAll);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    setError(null);
    setConfidence(null);
    setProgress(0);
    setImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });

    setIsScanning(true);
    try {
      const result = await runOcr(file, 'eng+ben', setProgress);
      setRawText(result.text);
      setConfidence(result.confidence);
      setParsed(parseBdNidText(result.text));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'OCR failed. Try a sharper, well-lit NID photo or paste text manually.',
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleManualParse = (text: string) => {
    setRawText(text);
    setParsed(parseBdNidText(text));
  };

  const copyField = async (key: string, value: string | null) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const updateField = (key: keyof ParsedNidResult, value: string) => {
    setParsed((prev) => {
      const next = { ...prev, [key]: value || null };
      if (key === 'nidNumber') {
        const digits = value.replace(/\D/g, '');
        next.nidNumber = digits || null;
        next.nidType = detectNidType(next.nidNumber);
      }
      return next;
    });
  };

  const fields: Array<{ key: keyof ParsedNidResult; label: string; placeholder: string }> = [
    { key: 'nidNumber', label: 'NID Number', placeholder: '10, 13, or 17 digits' },
    { key: 'nameEnglish', label: 'Name (English)', placeholder: 'Full name in English' },
    { key: 'nameBangla', label: 'Name (Bangla)', placeholder: 'নাম (বাংলায়)' },
    { key: 'fatherName', label: "Father's Name", placeholder: "Father's full name" },
    { key: 'motherName', label: "Mother's Name", placeholder: "Mother's full name" },
    { key: 'dateOfBirth', label: 'Date of Birth', placeholder: 'e.g., 15 Aug 1996' },
  ];

  const copyJsonSummary = () => {
    const json = JSON.stringify(
      {
        nidNumber: parsed.nidNumber,
        nidType: parsed.nidType,
        nameEnglish: parsed.nameEnglish,
        nameBangla: parsed.nameBangla,
        fatherName: parsed.fatherName,
        motherName: parsed.motherName,
        dateOfBirth: parsed.dateOfBirth,
      },
      null,
      2,
    );
    void copyField('json', json);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <UniversalUploader
            accept="image/*"
            multiple={false}
            label="Upload, drop, or paste Bangladesh NID front photo"
            hint="Runs 100% in your browser via English + Bangla OCR"
            onFiles={(files) => void handleFiles(files)}
          />

          {imageUrl ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <img
                src={imageUrl}
                alt="Uploaded NID preview"
                className="max-h-60 w-full rounded-xl object-contain"
              />
            </div>
          ) : null}

          {isScanning ? (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/40">
              <div className="flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Scanning NID (English + Bangla OCR)...
                </span>
                <span>{progress}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-indigo-200 dark:bg-indigo-900">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          ) : null}

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="nid-raw-ocr"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                <ScanText className="h-3.5 w-3.5" />
                <span>Raw OCR / Manual Paste Fallback</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleManualParse(SAMPLE_NID_TEXT)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Load Sample</span>
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
            <textarea
              id="nid-raw-ocr"
              rows={7}
              value={rawText}
              onChange={(e) => handleManualParse(e.target.value)}
              placeholder="Paste raw NID text here to extract fields immediately without running OCR..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
            {confidence !== null ? (
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                OCR Confidence: <span className="font-semibold">{confidence}%</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Extracted NID Fields
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Detected Format:{' '}
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {parsed.nidType}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={copyJsonSummary}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {copiedKey === 'json' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === 'json' ? 'Copied JSON' : 'Copy JSON'}</span>
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {fields.map((field) => {
                const value = (parsed[field.key] as string | null) ?? '';
                const isCopied = copiedKey === field.key;
                return (
                  <div key={field.key} className="space-y-1.5">
                    <label
                      htmlFor={`nid-field-${field.key}`}
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                    >
                      {field.label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`nid-field-${field.key}`}
                        type="text"
                        value={value}
                        onChange={(e) => updateField(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={!value}
                        onClick={() => void copyField(field.key, value)}
                        aria-label={`Copy ${field.label}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              Tip: Press <kbd className="rounded border px-1 py-0.5 font-mono text-[10px]">Alt+W</kbd> at any time for a 1-Click Customer Privacy Wipe to clear uploaded NID photos and extracted fields before the next customer.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
