import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import { PrintPortal, type PaperSize } from '../../components/PrintPortal';
import { UniversalUploader } from '../../components/UniversalUploader';
import { usePrivacyWipe } from '../../lib/storage';
import {
  CARD_FONTS,
  downloadCanvasAsPng,
  drawImageCover,
  drawRoundedRectPath,
  drawWrappedLines,
  loadImageFile,
  wrapCanvasText,
} from './cardCanvasUtils';

type BirthdaySize = '1080x1080' | '1200x1600';

interface BirthdayTheme {
  id: string;
  name: string;
  bgStart: string;
  bgEnd: string;
  cardBg: string;
  accent: string;
  textPrimary: string;
  textMuted: string;
  confettiColors: string[];
}

const BIRTHDAY_THEMES: BirthdayTheme[] = [
  {
    id: 'royal-gold',
    name: 'Royal Gold & Navy',
    bgStart: '#0f172a',
    bgEnd: '#1e1b4b',
    cardBg: 'rgba(15, 23, 42, 0.72)',
    accent: '#fbbf24',
    textPrimary: '#f8fafc',
    textMuted: '#cbd5e1',
    confettiColors: ['#fbbf24', '#f59e0b', '#38bdf8', '#f472b6', '#ffffff'],
  },
  {
    id: 'blush-party',
    name: 'Blush Rose Party',
    bgStart: '#fff1f2',
    bgEnd: '#ffe4e6',
    cardBg: 'rgba(255, 255, 255, 0.85)',
    accent: '#e11d48',
    textPrimary: '#1e293b',
    textMuted: '#475569',
    confettiColors: ['#e11d48', '#fb7185', '#f59e0b', '#8b5cf6', '#10b981'],
  },
  {
    id: 'mint-festive',
    name: 'Emerald Celebration',
    bgStart: '#ecfdf5',
    bgEnd: '#cffafe',
    cardBg: 'rgba(255, 255, 255, 0.88)',
    accent: '#059669',
    textPrimary: '#0f172a',
    textMuted: '#334155',
    confettiColors: ['#059669', '#0ea5e9', '#f59e0b', '#ec4899', '#6366f1'],
  },
  {
    id: 'sunset-bash',
    name: 'Sunset Confetti',
    bgStart: '#7c2d12',
    bgEnd: '#9d174d',
    cardBg: 'rgba(24, 24, 27, 0.68)',
    accent: '#fdba74',
    textPrimary: '#fffbeb',
    textMuted: '#fde68a',
    confettiColors: ['#fdba74', '#f472b6', '#fde047', '#38bdf8', '#ffffff'],
  },
];

const DEFAULT_RECIPIENT = 'Aayan Rahman';
const DEFAULT_HEADLINE = 'Happy Birthday!';
const DEFAULT_MESSAGE =
  'Wishing you a year filled with good health, joyful moments, and endless success ahead. Have an unforgettable celebration!';
const DEFAULT_SENDER = 'With warm wishes, Ibrahim & Family';

export default function BirthdayCardTool() {
  const [size, setSize] = useState<BirthdaySize>('1080x1080');
  const [themeId, setThemeId] = useState<string>(BIRTHDAY_THEMES[0].id);
  const [fontId, setFontId] = useState<string>('editorial');
  const [headline, setHeadline] = useState<string>(DEFAULT_HEADLINE);
  const [recipient, setRecipient] = useState<string>(DEFAULT_RECIPIENT);
  const [message, setMessage] = useState<string>(DEFAULT_MESSAGE);
  const [sender, setSender] = useState<string>(DEFAULT_SENDER);
  const [accentOverride, setAccentOverride] = useState<string>('#fbbf24');
  const [useCustomAccent, setUseCustomAccent] = useState<boolean>(false);
  const [photoZoom, setPhotoZoom] = useState<number>(1);
  const [paperSize, setPaperSize] = useState<PaperSize>('4R');
  const [printPreviewUrl, setPrintPreviewUrl] = useState<string>('');

  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const photoUrlRef = useRef<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const clearPhoto = useCallback(() => {
    if (photoUrlRef.current) {
      URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = null;
    }
    setPhotoImg(null);
    setPhotoZoom(1);
  }, []);

  useEffect(() => {
    return () => {
      if (photoUrlRef.current) {
        URL.revokeObjectURL(photoUrlRef.current);
      }
    };
  }, []);

  usePrivacyWipe(() => {
    clearPhoto();
    setHeadline(DEFAULT_HEADLINE);
    setRecipient(DEFAULT_RECIPIENT);
    setMessage(DEFAULT_MESSAGE);
    setSender(DEFAULT_SENDER);
    setPrintPreviewUrl('');
  });

  const handlePhotoUpload = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      const { img, objectUrl } = await loadImageFile(files[0]);
      if (photoUrlRef.current) {
        URL.revokeObjectURL(photoUrlRef.current);
      }
      photoUrlRef.current = objectUrl;
      setPhotoImg(img);
    } catch {
      // Ignore corrupt image
    }
  };

  const theme = BIRTHDAY_THEMES.find((t) => t.id === themeId) ?? BIRTHDAY_THEMES[0];
  const font = CARD_FONTS.find((f) => f.id === fontId) ?? CARD_FONTS[0];
  const accent = useCustomAccent ? accentOverride : theme.accent;

  const [width, height] = size === '1080x1080' ? [1080, 1080] : [1200, 1600];

  const drawCard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = width;
    canvas.height = height;

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, theme.bgStart);
    bgGrad.addColorStop(1, theme.bgEnd);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Deterministic decorative confetti & sparkles
    for (let i = 0; i < 42; i++) {
      const cx = ((i * 197 + 53) % (width - 80)) + 40;
      const cy = ((i * 313 + 71) % (height - 80)) + 40;
      const radius = 6 + (i % 4) * 4;
      ctx.save();
      ctx.globalAlpha = 0.25 + (i % 3) * 0.12;
      ctx.fillStyle = theme.confettiColors[i % theme.confettiColors.length];
      if (i % 3 === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.translate(cx, cy);
        ctx.rotate((i * 25 * Math.PI) / 180);
        ctx.fillRect(-radius, -radius * 0.45, radius * 2, radius * 0.9);
      }
      ctx.restore();
    }

    // Outer decorative frame
    const pad = Math.round(width * 0.065);
    const frameW = width - pad * 2;
    const frameH = height - pad * 2;

    ctx.save();
    drawRoundedRectPath(ctx, pad, pad, frameW, frameH, 40);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.restore();

    // Inner hairline border
    ctx.save();
    drawRoundedRectPath(ctx, pad + 18, pad + 18, frameW - 36, frameH - 36, 28);
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.restore();

    const centerX = width / 2;
    let cursorY = pad + (size === '1200x1600' ? 115 : 85);

    // Top Tag Pill
    ctx.save();
    ctx.font = `700 24px ${CARD_FONTS[0].family}`;
    const tagText = 'CELEBRATION EDITION';
    const tagW = ctx.measureText(tagText).width + 52;
    drawRoundedRectPath(ctx, centerX - tagW / 2, cursorY, tagW, 46, 23);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, centerX, cursorY + 24);
    ctx.restore();

    cursorY += size === '1200x1600' ? 90 : 72;

    // Photo frame circle / portrait
    const photoRadius = size === '1200x1600' ? 175 : 132;
    const photoCenterY = cursorY + photoRadius;

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, photoCenterY, photoRadius + 8, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, photoCenterY, photoRadius, 0, Math.PI * 2);
    ctx.clip();

    if (photoImg) {
      drawImageCover(
        ctx,
        photoImg,
        centerX - photoRadius,
        photoCenterY - photoRadius,
        photoRadius * 2,
        photoRadius * 2,
        photoZoom,
      );
    } else {
      const placeholderGrad = ctx.createLinearGradient(
        centerX - photoRadius,
        photoCenterY - photoRadius,
        centerX + photoRadius,
        photoCenterY + photoRadius,
      );
      placeholderGrad.addColorStop(0, accent);
      placeholderGrad.addColorStop(1, theme.bgEnd);
      ctx.fillStyle = placeholderGrad;
      ctx.fillRect(
        centerX - photoRadius,
        photoCenterY - photoRadius,
        photoRadius * 2,
        photoRadius * 2,
      );
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(photoRadius * 0.55)}px ${font.family}`;
      const initials = recipient
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase())
        .join('') || 'HB';
      ctx.fillText(initials, centerX, photoCenterY);
    }
    ctx.restore();

    cursorY = photoCenterY + photoRadius + (size === '1200x1600' ? 68 : 48);

    // Headline
    ctx.save();
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `800 ${size === '1200x1600' ? 76 : 64}px ${font.family}`;
    const headLines = wrapCanvasText(ctx, headline || 'Happy Birthday!', frameW - 110);
    cursorY = drawWrappedLines(
      ctx,
      headLines,
      centerX,
      cursorY,
      size === '1200x1600' ? 86 : 74,
      2,
    );
    ctx.restore();

    cursorY += 12;

    // Recipient Name
    if (recipient.trim()) {
      ctx.save();
      ctx.fillStyle = theme.textPrimary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = `700 ${size === '1200x1600' ? 52 : 44}px ${font.family}`;
      const recLines = wrapCanvasText(ctx, recipient, frameW - 120);
      cursorY = drawWrappedLines(
        ctx,
        recLines,
        centerX,
        cursorY,
        size === '1200x1600' ? 60 : 52,
        2,
      );
      ctx.restore();
    }

    // Divider line
    cursorY += 16;
    ctx.save();
    ctx.fillStyle = accent;
    ctx.fillRect(centerX - 70, cursorY, 140, 4);
    ctx.restore();
    cursorY += 32;

    // Message body
    if (message.trim()) {
      ctx.save();
      ctx.fillStyle = theme.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = `500 ${size === '1200x1600' ? 32 : 27}px ${CARD_FONTS[0].family}`;
      const msgLines = wrapCanvasText(ctx, message, frameW - 150);
      drawWrappedLines(
        ctx,
        msgLines,
        centerX,
        cursorY,
        size === '1200x1600' ? 46 : 38,
        5,
      );
      ctx.restore();
    }

    // Sender footer
    if (sender.trim()) {
      ctx.save();
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.font = `700 ${size === '1200x1600' ? 30 : 25}px ${font.family}`;
      ctx.fillText(sender, centerX, height - pad - 44);
      ctx.restore();
    }

    setPrintPreviewUrl(canvas.toDataURL('image/png'));
  }, [
    width,
    height,
    size,
    theme,
    accent,
    font,
    photoImg,
    photoZoom,
    headline,
    recipient,
    message,
    sender,
  ]);

  useEffect(() => {
    drawCard();
  }, [drawCard]);

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    downloadCanvasAsPng(canvasRef.current, `birthday-card-${size}.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="bday-size"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Card Dimensions
            </label>
            <select
              id="bday-size"
              value={size}
              onChange={(e) => setSize(e.target.value as BirthdaySize)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="1080x1080">Square (1080×1080)</option>
              <option value="1200x1600">Portrait (1200×1600)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="bday-font"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Typography Style
            </label>
            <select
              id="bday-font"
              value={fontId}
              onChange={(e) => setFontId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {CARD_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Celebration Template
          </span>
          <div className="grid grid-cols-2 gap-2">
            {BIRTHDAY_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setThemeId(t.id);
                  setUseCustomAccent(false);
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                  themeId === t.id
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-white/40 shadow-xs"
                  style={{
                    background: `linear-gradient(135deg, ${t.bgStart}, ${t.accent})`,
                  }}
                />
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="bday-headline"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Greeting Headline
            </label>
            <input
              id="bday-headline"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="bday-recipient"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Recipient Name
            </label>
            <input
              id="bday-recipient"
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="bday-message"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Birthday Message
            </label>
            <textarea
              id="bday-message"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="bday-sender"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Sender Signature
              </label>
              <input
                id="bday-sender"
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="bday-accent"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Accent Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="bday-accent"
                  type="color"
                  value={accent}
                  onChange={(e) => {
                    setAccentOverride(e.target.value);
                    setUseCustomAccent(true);
                  }}
                  className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
                />
                {useCustomAccent ? (
                  <button
                    type="button"
                    onClick={() => setUseCustomAccent(false)}
                    className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Reset
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">Theme default</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Portrait Photo (Optional)
            </span>
            {photoImg ? (
              <button
                type="button"
                onClick={clearPhoto}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Remove Photo</span>
              </button>
            ) : null}
          </div>
          <UniversalUploader
            accept="image/*"
            label="Upload or paste birthday photo"
            hint="Rendered inside the circular frame"
            onFiles={handlePhotoUpload}
          />
          {photoImg ? (
            <div>
              <label
                htmlFor="bday-photo-zoom"
                className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Photo Zoom ({photoZoom.toFixed(2)}x)
              </label>
              <input
                id="bday-photo-zoom"
                type="range"
                min={1}
                max={2.2}
                step={0.05}
                value={photoZoom}
                onChange={(e) => setPhotoZoom(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          ) : null}
        </div>
      </div>

      {/* Live Preview & Export */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <label htmlFor="bday-print-paper" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Print Sheet:
            </label>
            <select
              id="bday-print-paper"
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as PaperSize)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="4R">4R Photo (4&quot;×6&quot;)</option>
              <option value="5R">5R Photo (5&quot;×7&quot;)</option>
              <option value="A4">A4 Full Page</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                clearPhoto();
                setHeadline(DEFAULT_HEADLINE);
                setRecipient(DEFAULT_RECIPIENT);
                setMessage(DEFAULT_MESSAGE);
                setSender(DEFAULT_SENDER);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>

            <PrintPortal
              paperSize={paperSize}
              triggerLabel="Print Card"
            >
              <div className="flex h-full w-full items-center justify-center bg-white p-4">
                {printPreviewUrl ? (
                  <img
                    src={printPreviewUrl}
                    alt="Printable Birthday Card"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : null}
              </div>
            </PrintPortal>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PNG ({size})</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
          <canvas
            ref={canvasRef}
            className="max-h-[600px] w-auto max-w-full rounded-xl shadow-xl"
          />
        </div>
      </div>
    </div>
  );
}
