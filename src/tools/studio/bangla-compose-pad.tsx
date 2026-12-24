import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Keyboard,
  Mic,
  MicOff,
  Trash2,
} from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import {
  avroToBangla,
  bijoyToUnicode,
  unicodeToBijoy,
} from '../../engines/bangla';
import { usePrivacyWipe } from '../../lib/storage';
import { downloadBlob } from '../image/image-utils';

type InputMode = 'avro' | 'bijoy' | 'direct';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const BIJOY_QUICK_KEYS = [
  'অ', 'আ', 'ই', 'ঈ', 'উ', 'ঊ', 'এ', 'ঐ', 'ও', 'ঔ',
  'া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ', '্', 'ং', 'ঃ', 'ঁ',
  'ক', 'খ', 'গ', 'ঘ', 'চ', 'ছ', 'জ', 'ঝ', 'ট', 'ঠ', 'ড', 'ঢ', 'ত', 'থ', 'দ', 'ধ', 'ন',
  'প', 'ফ', 'ব', 'ভ', 'ম', 'য', 'র', 'ল', 'শ', 'ষ', 'স', 'হ', 'ড়', 'ঢ়', 'য়', 'ৎ',
];

export default function BanglaComposePad() {
  const [mode, setMode] = useState<InputMode>('avro');
  const [unicodeText, setUnicodeText] = useState<string>('');
  const [phoneticDraft, setPhoneticDraft] = useState<string>('');
  const [bijoyDraft, setBijoyDraft] = useState<string>('');

  const [speechLang, setSpeechLang] = useState<'bn-BD' | 'en-US'>('bn-BD');
  const [listening, setListening] = useState<boolean>(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'unicode' | 'bijoy' | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const win = window as unknown as Record<string, unknown>;
    return (
      typeof win.SpeechRecognition === 'function' ||
      typeof win.webkitSpeechRecognition === 'function'
    );
  }, []);

  const stopVoice = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);

  const handleClear = useCallback(() => {
    stopVoice();
    setUnicodeText('');
    setPhoneticDraft('');
    setBijoyDraft('');
    setVoiceNote(null);
  }, [stopVoice]);

  usePrivacyWipe(handleClear);

  useEffect(() => {
    return () => {
      stopVoice();
    };
  }, [stopVoice]);

  const avroPreview = useMemo(() => avroToBangla(phoneticDraft), [phoneticDraft]);
  const bijoyPreview = useMemo(() => bijoyToUnicode(bijoyDraft), [bijoyDraft]);
  const exportedBijoy = useMemo(() => unicodeToBijoy(unicodeText), [unicodeText]);

  const appendToPad = (chunk: string) => {
    if (!chunk) return;
    setUnicodeText((prev) => {
      if (!prev) return chunk;
      const needsSpace = !/\s$/.test(prev) && !/^\s/.test(chunk);
      return needsSpace ? `${prev} ${chunk}` : `${prev}${chunk}`;
    });
  };

  const handleCommitPhonetic = () => {
    if (!avroPreview.trim()) return;
    appendToPad(avroPreview);
    setPhoneticDraft('');
  };

  const handleCommitBijoy = () => {
    if (!bijoyPreview.trim()) return;
    appendToPad(bijoyPreview);
    setBijoyDraft('');
  };

  const handleToggleVoice = () => {
    if (listening) {
      stopVoice();
      return;
    }
    if (!speechSupported) {
      setVoiceNote(
        'Web Speech API is unavailable in this browser. Try Chrome or Edge on HTTPS/localhost, or use Avro / Bijoy typing.',
      );
      return;
    }

    const win = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    const rec = new Ctor();
    rec.lang = speechLang;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (e) => {
      let finalChunk = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          finalChunk += e.results[i][0]?.transcript ?? '';
        }
      }
      if (finalChunk.trim()) {
        appendToPad(finalChunk.trim());
      }
    };

    rec.onerror = (e) => {
      setVoiceNote(`Voice recognition error: ${e.error || 'microphone permission denied'}.`);
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    setVoiceNote(`Listening in ${speechLang === 'bn-BD' ? 'Bangla (bn-BD)' : 'English (en-US)'}...`);
    setListening(true);
    rec.start();
  };

  const handleCopy = async (kind: 'unicode' | 'bijoy') => {
    const val = kind === 'unicode' ? unicodeText : exportedBijoy;
    if (!val) return;
    await navigator.clipboard.writeText(val);
    setCopiedType(kind);
    window.setTimeout(() => setCopiedType(null), 1600);
  };

  return (
    <div className="space-y-6">
      {/* English Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Keyboard className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Input Mode:
          </span>
          {(
            [
              { id: 'avro', label: 'Avro Phonetic (Banglish)' },
              { id: 'bijoy', label: 'Bijoy ANSI Mapper' },
              { id: 'direct', label: 'Direct Unicode Pad' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                mode === item.id
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Voice language"
            value={speechLang}
            onChange={(e) => setSpeechLang(e.target.value as 'bn-BD' | 'en-US')}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="bn-BD">Voice: Bangla (bn-BD)</option>
            <option value="en-US">Voice: English (en-US)</option>
          </select>

          <button
            type="button"
            onClick={handleToggleVoice}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              listening
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            <span>{listening ? 'Stop Voice' : 'Voice Type'}</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {voiceNote ? (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
          {voiceNote}
        </div>
      ) : null}

      {/* Active Keyboard Input Strip */}
      {mode === 'avro' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Avro Phonetic Composer
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Type Banglish (e.g. "ami banglay gan gai") and press Enter or click Insert
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <input
                type="text"
                value={phoneticDraft}
                onChange={(e) => setPhoneticDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCommitPhonetic();
                  }
                }}
                placeholder="Type Banglish phonetically here..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="md:col-span-4 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-base font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100">
              {avroPreview || <span className="text-xs text-slate-400">Live Bangla output</span>}
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleCommitPhonetic}
                className="w-full rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Insert to Pad
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {mode === 'bijoy' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Bijoy ANSI Input Mapper
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Paste or type Bijoy ANSI codes (e.g. "Avgvi †mvbvi evsjv") to convert & append
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <input
                type="text"
                value={bijoyDraft}
                onChange={(e) => setBijoyDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCommitBijoy();
                  }
                }}
                placeholder="Type or paste Bijoy ANSI text..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="md:col-span-4 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-base font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100">
              {bijoyPreview || <span className="text-xs text-slate-400">Live Unicode output</span>}
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleCommitBijoy}
                className="w-full rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Insert to Pad
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 pt-1">
            {BIJOY_QUICK_KEYS.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setUnicodeText((prev) => prev + ch)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {ch}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Main Editor + Bijoy Live Export */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Unicode Bangla Document Pad
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('unicode')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                {copiedType === 'unicode' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedType === 'unicode' ? 'Copied' : 'Copy Unicode'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([unicodeText], { type: 'text/plain;charset=utf-8' }),
                    'bangla-compose.txt',
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.txt</span>
              </button>

              <PrintPortal paperSize="A4" triggerLabel="Print A4">
                <div
                  style={{
                    width: '210mm',
                    minHeight: '297mm',
                    padding: '20mm',
                    background: '#fff',
                    color: '#000',
                    fontSize: '13pt',
                    lineHeight: 1.75,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {unicodeText}
                </div>
              </PrintPortal>
            </div>
          </div>

          <textarea
            value={unicodeText}
            onChange={(e) => setUnicodeText(e.target.value)}
            rows={15}
            placeholder="Composed Bangla text appears here. You can also type or edit directly..."
            className="w-full rounded-xl border border-slate-300 bg-white p-4 text-base leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Characters: {unicodeText.length} • Words:{' '}
            {unicodeText.trim() ? unicodeText.trim().split(/\s+/).length : 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Instant Bijoy ANSI Export (SutonnyMJ)
            </h2>
            <button
              type="button"
              onClick={() => handleCopy('bijoy')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {copiedType === 'bijoy' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedType === 'bijoy' ? 'Copied' : 'Copy Bijoy'}</span>
            </button>
          </div>

          <textarea
            readOnly
            value={exportedBijoy}
            rows={15}
            placeholder="Bijoy ANSI output for Illustrator / Photoshop / MS Word SutonnyMJ..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
          />
        </div>
      </div>
    </div>
  );
}
