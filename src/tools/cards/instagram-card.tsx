import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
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

type InstagramFormat = 'square' | 'portrait' | 'story';

const IG_FORMATS: Record<InstagramFormat, { width: number; height: number; label: string }> = {
  square: { width: 1080, height: 1080, label: 'Square Post (1080×1080)' },
  portrait: { width: 1080, height: 1350, label: 'Portrait Feed (1080×1350)' },
  story: { width: 1080, height: 1920, label: 'Story / Reel Cover (1080×1920)' },
};

interface IgGradientTheme {
  id: string;
  name: string;
  stops: [string, string, string];
  cardSurface: string;
  accent: string;
  textColor: string;
  mutedColor: string;
}

const IG_THEMES: IgGradientTheme[] = [
  {
    id: 'ig-sunset',
    name: 'Creator Sunset',
    stops: ['#f59e0b', '#ec4899', '#7c3aed'],
    cardSurface: 'rgba(15, 23, 42, 0.86)',
    accent: '#fbbf24',
    textColor: '#f8fafc',
    mutedColor: '#cbd5e1',
  },
  {
    id: 'ig-minimal-cream',
    name: 'Aesthetic Cream',
    stops: ['#fef3c7', '#fde68a', '#fbcfe8'],
    cardSurface: 'rgba(255, 255, 255, 0.94)',
    accent: '#db2777',
    textColor: '#1e293b',
    mutedColor: '#475569',
  },
  {
    id: 'ig-aurora',
    name: 'Neon Aurora',
    stops: ['#06b6d4', '#3b82f6', '#8b5cf6'],
    cardSurface: 'rgba(9, 9, 11, 0.84)',
    accent: '#22d3ee',
    textColor: '#f8fafc',
    mutedColor: '#a5f3fc',
  },
  {
    id: 'ig-noir',
    name: 'Midnight Noir',
    stops: ['#0f172a', '#1e293b', '#334155'],
    cardSurface: 'rgba(2, 6, 23, 0.9)',
    accent: '#38bdf8',
    textColor: '#f8fafc',
    mutedColor: '#94a3b8',
  },
];

const DEFAULT_EYEBROW = 'DAILY CREATOR TIP';
const DEFAULT_TITLE = 'Design Clean Visuals Directly From Your Browser';
const DEFAULT_CAPTION = 'Swipe or save for later · Zero subscriptions, 100% offline workflow.';
const DEFAULT_HANDLE = '@techwithibrahim';

export default function InstagramCardTool() {
  const [format, setFormat] = useState<InstagramFormat>('square');
  const [themeId, setThemeId] = useState<string>(IG_THEMES[0].id);
  const [fontId, setFontId] = useState<string>('modern');
  const [eyebrow, setEyebrow] = useState<string>(DEFAULT_EYEBROW);
  const [title, setTitle] = useState<string>(DEFAULT_TITLE);
  const [caption, setCaption] = useState<string>(DEFAULT_CAPTION);
  const [handle, setHandle] = useState<string>(DEFAULT_HANDLE);
  const [accentOverride, setAccentOverride] = useState<string>('#fbbf24');
  const [useCustomAccent, setUseCustomAccent] = useState<boolean>(false);
  const [photoZoom, setPhotoZoom] = useState<number>(1);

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
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    };
  }, []);

  usePrivacyWipe(() => {
    clearPhoto();
    setEyebrow(DEFAULT_EYEBROW);
    setTitle(DEFAULT_TITLE);
    setCaption(DEFAULT_CAPTION);
    setHandle(DEFAULT_HANDLE);
  });

  const handlePhotoUpload = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      const { img, objectUrl } = await loadImageFile(files[0]);
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = objectUrl;
      setPhotoImg(img);
    } catch {
      // Ignore error
    }
  };

  const dims = IG_FORMATS[format];
  const theme = IG_THEMES.find((t) => t.id === themeId) ?? IG_THEMES[0];
  const font = CARD_FONTS.find((f) => f.id === fontId) ?? CARD_FONTS[0];
  const accent = useCustomAccent ? accentOverride : theme.accent;

  const drawCard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = dims;
    canvas.width = width;
    canvas.height = height;

    // Aesthetic 3-stop mesh gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, theme.stops[0]);
    grad.addColorStop(0.5, theme.stops[1]);
    grad.addColorStop(1, theme.stops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Floating glass card
    const padX = 76;
    const padY = format === 'story' ? 190 : format === 'portrait' ? 110 : 84;
    const cardW = width - padX * 2;
    const cardH = height - padY * 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 45;
    ctx.shadowOffsetY = 20;
    drawRoundedRectPath(ctx, padX, padY, cardW, cardH, 42);
    ctx.fillStyle = theme.cardSurface;
    ctx.fill();
    ctx.restore();

    // Subtle card border
    ctx.save();
    drawRoundedRectPath(ctx, padX, padY, cardW, cardH, 42);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.restore();

    const innerPad = 56;
    const contentX = padX + innerPad;
    const contentW = cardW - innerPad * 2;
    let y = padY + innerPad;

    // Optional Aesthetic Photo Frame at top of card
    if (photoImg) {
      const frameH = format === 'story' ? 580 : format === 'portrait' ? 440 : 340;
      ctx.save();
      drawRoundedRectPath(ctx, contentX, y, contentW, frameH, 28);
      ctx.clip();
      drawImageCover(ctx, photoImg, contentX, y, contentW, frameH, photoZoom);
      ctx.restore();

      ctx.save();
      drawRoundedRectPath(ctx, contentX, y, contentW, frameH, 28);
      ctx.lineWidth = 3;
      ctx.strokeStyle = accent;
      ctx.stroke();
      ctx.restore();

      y += frameH + 44;
    } else {
      y += format === 'story' ? 80 : 28;
    }

    // Eyebrow tag
    if (eyebrow.trim()) {
      ctx.save();
      ctx.fillStyle = accent;
      ctx.font = `800 24px ${CARD_FONTS[0].family}`;
      ctx.textBaseline = 'top';
      ctx.fillText(eyebrow.toUpperCase(), contentX, y);
      ctx.restore();
      y += 48;
    }

    // Main Title
    ctx.save();
    ctx.fillStyle = theme.textColor;
    ctx.textBaseline = 'top';
    const titleSize = photoImg
      ? format === 'story'
        ? 56
        : 44
      : format === 'story'
        ? 72
        : 58;
    const titleLineH = Math.round(titleSize * 1.2);
    ctx.font = `800 ${titleSize}px ${font.family}`;
    const titleLines = wrapCanvasText(ctx, title || 'Your Headline Here', contentW);
    y = drawWrappedLines(
      ctx,
      titleLines,
      contentX,
      y,
      titleLineH,
      photoImg ? 4 : 6,
    );
    ctx.restore();

    y += 22;

    // Caption text
    if (caption.trim()) {
      ctx.save();
      ctx.fillStyle = theme.mutedColor;
      ctx.textBaseline = 'top';
      ctx.font = `500 ${format === 'story' ? 30 : 26}px ${CARD_FONTS[0].family}`;
      const capLines = wrapCanvasText(ctx, caption, contentW);
      drawWrappedLines(ctx, capLines, contentX, y, format === 'story' ? 42 : 36, 4);
      ctx.restore();
    }

    // Bottom handle & decorative dots
    const footerY = padY + cardH - innerPad;
    ctx.save();
    ctx.fillStyle = accent;
    ctx.textBaseline = 'bottom';
    ctx.font = `700 26px ${CARD_FONTS[0].family}`;
    ctx.fillText(handle, contentX, footerY);

    // Three aesthetic dots on bottom right
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(padX + cardW - innerPad - i * 24, footerY - 12, 6, 0, Math.PI * 2);
      ctx.globalAlpha = i === 0 ? 1 : 0.45;
      ctx.fill();
    }
    ctx.restore();
  }, [dims, format, theme, accent, font, photoImg, photoZoom, eyebrow, title, caption, handle]);

  useEffect(() => {
    drawCard();
  }, [drawCard]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label
            htmlFor="ig-format"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Instagram Format
          </label>
          <select
            id="ig-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as InstagramFormat)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {Object.entries(IG_FORMATS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Gradient Aesthetic
          </span>
          <div className="grid grid-cols-2 gap-2">
            {IG_THEMES.map((t) => (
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
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                  style={{
                    background: `linear-gradient(135deg, ${t.stops[0]}, ${t.stops[1]}, ${t.stops[2]})`,
                  }}
                />
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ig-font"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Typography
            </label>
            <select
              id="ig-font"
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
          <div>
            <label
              htmlFor="ig-accent"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Accent Color
            </label>
            <input
              id="ig-accent"
              type="color"
              value={accent}
              onChange={(e) => {
                setAccentOverride(e.target.value);
                setUseCustomAccent(true);
              }}
              className="h-9 w-full cursor-pointer rounded-xl border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="ig-eyebrow"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Category Tag
          </label>
          <input
            id="ig-eyebrow"
            type="text"
            value={eyebrow}
            onChange={(e) => setEyebrow(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="ig-title"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Main Headline
          </label>
          <textarea
            id="ig-title"
            rows={2}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ig-caption"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Sub-Caption
            </label>
            <input
              id="ig-caption"
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="ig-handle"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Creator Handle
            </label>
            <input
              id="ig-handle"
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Featured Photo Frame (Optional)
            </span>
            {photoImg ? (
              <button
                type="button"
                onClick={clearPhoto}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Remove</span>
              </button>
            ) : null}
          </div>
          <UniversalUploader
            accept="image/*"
            label="Upload or paste featured image"
            hint="Placed inside the rounded card frame"
            onFiles={handlePhotoUpload}
          />
          {photoImg ? (
            <div>
              <label
                htmlFor="ig-photo-zoom"
                className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Photo Zoom ({photoZoom.toFixed(2)}x)
              </label>
              <input
                id="ig-photo-zoom"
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

      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Canvas: {dims.width} × {dims.height} px
          </span>
          <button
            type="button"
            onClick={() =>
              canvasRef.current &&
              downloadCanvasAsPng(canvasRef.current, `instagram-${format}-${dims.width}x${dims.height}.png`)
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download PNG</span>
          </button>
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
