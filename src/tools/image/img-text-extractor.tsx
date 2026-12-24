import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Download, Loader2, ScanText, Trash2, WifiOff } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { useNetwork } from '../../context/NetworkContext';
import { runOcr, type OcrLanguage } from '../../engines/ocr';
import { getOfflinePackStatus } from '../../lib/offline-pack';
import { usePrivacyWipe } from '../../lib/storage';
import { downloadBlob } from './image-utils';

export default function ImgTextExtractor() {
  const { isOnline } = useNetwork();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [lang, setLang] = useState<OcrLanguage>('eng+ben');

  const [progress, setProgress] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [extractedText, setExtractedText] = useState<string>('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [packMissingOffline, setPackMissingOffline] = useState<boolean>(false);
  const previewUrlRef = useRef<string>('');

  const handleReset = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = '';
    }
    setPreviewUrl('');
    setImageFile(null);
    setExtractedText('');
    setConfidence(null);
    setProgress(0);
    setErrorMsg(null);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = '';
      }
    };
  }, []);

  usePrivacyWipe(handleReset);

  useEffect(() => {
    getOfflinePackStatus().then((status) => {
      const ready =
        status.tesseractCoreReady &&
        (lang === 'eng'
          ? status.tesseractEngReady
          : lang === 'ben'
            ? status.tesseractBenReady
            : status.tesseractEngReady && status.tesseractBenReady);
      setPackMissingOffline(!isOnline && !ready);
    });
  }, [isOnline, lang]);

  const handleFiles = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setImageFile(file);
    setErrorMsg(null);
    setExtractedText('');
    setConfidence(null);
    const url = URL.createObjectURL(file);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = url;
    setPreviewUrl(url);
  };

  const handleRunOcr = async () => {
    if (!imageFile) return;
    setRunning(true);
    setErrorMsg(null);
    setProgress(5);
    try {
      const res = await runOcr(imageFile, lang, setProgress);
      setExtractedText(res.text);
      setConfidence(res.confidence);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OCR extraction failed.';
      setErrorMsg(
        !isOnline
          ? `${msg} Download the Offline Studio Pack in Shop Settings while online to cache English & Bangla OCR data permanently.`
          : msg,
      );
    } finally {
      setRunning(false);
    }
  };

  const handleCopy = async () => {
    if (!extractedText) return;
    await navigator.clipboard.writeText(extractedText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-6">
      {packMissingOffline ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              You are offline and the OCR language traineddata is not cached yet. Connect once and install the Offline Studio Pack for 100% offline OCR.
            </span>
          </div>
          <Link
            to="/settings"
            className="rounded-xl bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            Open Offline Studio Pack
          </Link>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                1. Image & Language
              </h2>
              {imageFile ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              ) : null}
            </div>

            <UniversalUploader
              accept="image/*"
              multiple={false}
              enableCamera
              label="Upload Document, Screenshot, or NID"
              hint="Tesseract OCR runs locally inside your browser"
              onFiles={handleFiles}
            />

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              OCR Language Model
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as OcrLanguage)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="eng+ben">English + Bangla (eng+ben)</option>
                <option value="eng">English Only (eng)</option>
                <option value="ben">Bangla Only (ben)</option>
              </select>
            </label>

            <button
              type="button"
              disabled={!imageFile || running}
              onClick={handleRunOcr}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40"
            >
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4" />}
              <span>{running ? `Extracting Text (${progress}%)...` : 'Extract Text (OCR)'}</span>
            </button>

            {running ? (
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-indigo-600 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            ) : null}

            {previewUrl ? (
              <img
                src={previewUrl}
                alt="OCR input preview"
                className="max-h-56 w-full rounded-xl border border-slate-200 object-contain dark:border-slate-800"
              />
            ) : null}
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Extracted Text
                </h2>
                {confidence !== null ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Confidence: {confidence}%
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!extractedText}
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Text'}</span>
                </button>
                <button
                  type="button"
                  disabled={!extractedText}
                  onClick={() =>
                    downloadBlob(
                      new Blob([extractedText], { type: 'text/plain;charset=utf-8' }),
                      `${imageFile?.name.replace(/\.[^.]+$/, '') || 'ocr'}-text.txt`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.txt</span>
                </button>
              </div>
            </div>

            {errorMsg ? (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                {errorMsg}
              </div>
            ) : null}

            <textarea
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              rows={16}
              placeholder="Extracted English or Bangla text will appear here..."
              className="w-full rounded-xl border border-slate-300 bg-white p-4 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
