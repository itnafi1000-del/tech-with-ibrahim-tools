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

type FacebookFormat = 'post' | 'cover' | 'story';

const FORMAT_DIMENSIONS: Record<FacebookFormat, { width: number; height: number; label: string }> = {
  post: { width: 1200, height: 630, label: 'Post / Link Card (1200×630)' },
  cover: { width: 820, height: 312, label: 'Page Cover (820×312)' },
  story: { width: 1080, height: 1920, label: 'Facebook Story (1080×1920)' },
};

interface FbTheme {
  id: string;
  name: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  textColor: string;
  mutedColor: string;
}

const FB_THEMES: FbTheme[] = [
  {
    id: 'fb-cobalt',
    name: 'Cobalt Tech',
    bgStart: '#1e3a8a',
    bgEnd: '#0f172a',
    accent: '#38bdf8',
    textColor: '#ffffff',
    mutedColor: '#cbd5e1',
  },
  {
    id: 'fb-clean-light',
    name: 'Editorial Light',
    bgStart: '#f8fafc',
    bgEnd: '#e2e8f0',
    accent: '#2563eb',
    textColor: '#0f172a',
    mutedColor: '#475569',
  },
  {
    id: 'fb-emerald',
    name: 'Emerald Brand',
    bgStart: '#064e3b',
    bgEnd: '#022c22',
    accent: '#34d399',
    textColor: '#ecfdf5',
    mutedColor: '#a7f3d0',
  },
  {
    id: 'fb-sunset',
    name: 'Warm Sunset',
    bgStart: '#9a3412',
    bgEnd: '#4c0519',
    accent: '#fbbf24',
    textColor: '#fffbeb',
    mutedColor: '#fde68a',
  },
];

const DEFAULT_BADGE = 'TECH WITH IBRAHIM';
const DEFAULT_QUOTE = 'Build tools people actually need, keep them fast, and make them work offline.';
const DEFAULT_AUTHOR = '@techwithibrahim · Free Utility Studio';

export default function FacebookCardTool() {
  const [format, setFormat] = useState<FacebookFormat>('post');
  const [themeId, setThemeId] = useState<string>(FB_THEMES[0].id);
  const [fontId, setFontId] = useState<string>('modern');
  const [badge, setBadge] = useState<string>(DEFAULT_BADGE);
  const [headline, setHeadline] = useState<string>(DEFAULT_QUOTE);
  const [author, setAuthor] = useState<string>(DEFAULT_AUTHOR);
  const [accentOverride, setAccentOverride] = useState<string>('#38bdf8');
  const [useCustomAccent, setUseCustomAccent] = useState<boolean>(false);
  const [photoOpacity, setPhotoOpacity] = useState<number>(0.38);

  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const photoUrlRef = useRef<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const clearPhoto = useCallback(() => {
    if (photoUrlRef.current) {
      URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = null;
    }
    setPhotoImg(null);
  }, []);

  useEffect(() => {
    return () => {
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    };
  }, []);

  usePrivacyWipe(() => {
    clearPhoto();
    setBadge(DEFAULT_BADGE);
    setHeadline(DEFAULT_QUOTE);
    setAuthor(DEFAULT_AUTHOR);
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

  const dims = FORMAT_DIMENSIONS[format];
  const theme = FB_THEMES.find((t) => t.id === themeId) ?? FB_THEMES[0];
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

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, theme.bgStart);
    grad.addColorStop(1, theme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Optional photo backdrop or side frame
    if (photoImg) {
      ctx.save();
      ctx.globalAlpha = photoOpacity;
      drawImageCover(ctx, photoImg, 0, 0, width, height, 1);
      ctx.restore();
    }

    // Geometric corner glow
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(width * 0.88, height * 0.15, Math.min(width, height) * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const isCover = format === 'cover';
    const isStory = format === 'story';
    const pad = isCover ? 42 : isStory ? 84 : 76;

    // Accent bar
    ctx.save();
    ctx.fillStyle = accent;
    drawRoundedRectPath(ctx, pad, pad, isCover ? 6 : 8, height - pad * 2, 4);
    ctx.fill();
    ctx.restore();

    const contentX = pad + (isCover ? 28 : 42);
    const maxTextWidth = width - contentX - pad;

    // Badge Pill
    let y = pad + (isStory ? 180 : isCover ? 16 : 30);
    if (badge.trim()) {
      ctx.save();
      const badgeFontSize = isCover ? 15 : isStory ? 28 : 22;
      ctx.font = `700 ${badgeFontSize}px ${CARD_FONTS[0].family}`;
      const textW = ctx.measureText(badge.toUpperCase()).width;
      const pillH = isCover ? 32 : isStory ? 56 : 44;
      drawRoundedRectPath(ctx, contentX, y, textW + 36, pillH, pillH / 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge.toUpperCase(), contentX + 18, y + pillH / 2 + 1);
      ctx.restore();
      y += isCover ? 54 : isStory ? 105 : 78;
    }

    // Quote / Main Headline
    ctx.save();
    ctx.fillStyle = theme.textColor;
    ctx.textBaseline = 'top';
    const headlineSize = isCover ? 32 : isStory ? 68 : 48;
    const lineHeight = isCover ? 40 : isStory ? 84 : 62;
    ctx.font = `800 ${headlineSize}px ${font.family}`;
    const lines = wrapCanvasText(ctx, headline || 'Share your message', maxTextWidth);
    drawWrappedLines(ctx, lines, contentX, y, lineHeight, isCover ? 3 : isStory ? 8 : 5);
    ctx.restore();

    // Footer Author / Handle
    if (author.trim()) {
      ctx.save();
      ctx.fillStyle = theme.mutedColor;
      ctx.textBaseline = 'bottom';
      ctx.font = `600 ${isCover ? 17 : isStory ? 30 : 24}px ${CARD_FONTS[0].family}`;
      ctx.fillText(author, contentX, height - pad - (isStory ? 90 : 12));
      ctx.restore();
    }
  }, [dims, theme, photoImg, photoOpacity, accent, format, badge, headline, author, font]);

  useEffect(() => {
    drawCard();
  }, [drawCard]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label
            htmlFor="fb-format"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Facebook Canvas Preset
          </label>
          <select
            id="fb-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as FacebookFormat)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {Object.entries(FORMAT_DIMENSIONS).map(([key, info]) => (
              <option key={key} value={key}>
                {info.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Color Theme
          </span>
          <div className="grid grid-cols-2 gap-2">
            {FB_THEMES.map((t) => (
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
                  className="h-4 w-4 shrink-0 rounded-full border border-slate-300"
                  style={{ background: `linear-gradient(135deg, ${t.bgStart}, ${t.accent})` }}
                />
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="fb-font"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Font Family
            </label>
            <select
              id="fb-font"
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
              htmlFor="fb-accent"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Accent Color
            </label>
            <input
              id="fb-accent"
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
            htmlFor="fb-badge"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Top Tag Pill
          </label>
          <input
            id="fb-badge"
            type="text"
            value={badge}
            onChange={(e) => setBadge(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="fb-headline"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Headline / Quote
          </label>
          <textarea
            id="fb-headline"
            rows={3}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="fb-author"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Page Handle / Footer
          </label>
          <input
            id="fb-author"
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Background Photo (Optional)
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
            label="Drop or paste background image"
            hint="Blended cleanly behind your text"
            onFiles={handlePhotoUpload}
          />
          {photoImg ? (
            <div>
              <label
                htmlFor="fb-photo-opacity"
                className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Photo Visibility ({Math.round(photoOpacity * 100)}%)
              </label>
              <input
                id="fb-photo-opacity"
                type="range"
                min={0.1}
                max={0.85}
                step={0.05}
                value={photoOpacity}
                onChange={(e) => setPhotoOpacity(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Resolution: {dims.width} × {dims.height} px
          </span>
          <button
            type="button"
            onClick={() =>
              canvasRef.current &&
              downloadCanvasAsPng(canvasRef.current, `facebook-${format}-${dims.width}x${dims.height}.png`)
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
            className="max-h-[580px] w-auto max-w-full rounded-xl shadow-xl"
          />
        </div>
      </div>
    </div>
  );
}
