import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { usePrivacyWipe } from '../../lib/storage';
import {
  CARD_FONTS,
  downloadCanvasAsPng,
  drawImageCover,
  drawRoundedRectPath,
  loadImageFile,
  wrapCanvasText,
} from './cardCanvasUtils';

type YouTubeFormat = 'thumbnail' | 'banner';

const YT_FORMATS: Record<YouTubeFormat, { width: number; height: number; label: string }> = {
  thumbnail: { width: 1280, height: 720, label: 'Video Thumbnail (1280×720)' },
  banner: { width: 2560, height: 1440, label: 'Channel Banner Art (2560×1440)' },
};

interface YouTubeTheme {
  id: string;
  name: string;
  bgStart: string;
  bgEnd: string;
  badgeBg: string;
  badgeText: string;
  headlineColor: string;
  accentColor: string;
}

const YT_THEMES: YouTubeTheme[] = [
  {
    id: 'yt-red-impact',
    name: 'Creator Red & Yellow',
    bgStart: '#0f172a',
    bgEnd: '#1e1b4b',
    badgeBg: '#ef4444',
    badgeText: '#ffffff',
    headlineColor: '#facc15',
    accentColor: '#ef4444',
  },
  {
    id: 'yt-cyber-blue',
    name: 'Tech Blue Neon',
    bgStart: '#020617',
    bgEnd: '#0c4a6e',
    badgeBg: '#38bdf8',
    badgeText: '#0f172a',
    headlineColor: '#ffffff',
    accentColor: '#38bdf8',
  },
  {
    id: 'yt-emerald',
    name: 'Growth Emerald',
    bgStart: '#064e3b',
    bgEnd: '#09090b',
    badgeBg: '#10b981',
    badgeText: '#022c22',
    headlineColor: '#fef08a',
    accentColor: '#34d399',
  },
  {
    id: 'yt-high-contrast',
    name: 'Clean Light Contrast',
    bgStart: '#f8fafc',
    bgEnd: '#e2e8f0',
    badgeBg: '#dc2626',
    badgeText: '#ffffff',
    headlineColor: '#0f172a',
    accentColor: '#dc2626',
  },
];

const DEFAULT_BADGE = 'FREE & OFFLINE';
const DEFAULT_HEADLINE = 'BUILD FASTER IN 2026';
const DEFAULT_SUBLINE = '71 Browser Tools · Zero Limits';

export default function YouTubeCardTool() {
  const [format, setFormat] = useState<YouTubeFormat>('thumbnail');
  const [themeId, setThemeId] = useState<string>(YT_THEMES[0].id);
  const [fontId, setFontId] = useState<string>('impact');
  const [badge, setBadge] = useState<string>(DEFAULT_BADGE);
  const [headline, setHeadline] = useState<string>(DEFAULT_HEADLINE);
  const [subline, setSubline] = useState<string>(DEFAULT_SUBLINE);
  const [showSafeGuide, setShowSafeGuide] = useState<boolean>(true);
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
    setBadge(DEFAULT_BADGE);
    setHeadline(DEFAULT_HEADLINE);
    setSubline(DEFAULT_SUBLINE);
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

  const dims = YT_FORMATS[format];
  const theme = YT_THEMES.find((t) => t.id === themeId) ?? YT_THEMES[0];
  const font = CARD_FONTS.find((f) => f.id === fontId) ?? CARD_FONTS[0];

  const drawCard = useCallback(
    (canvas: HTMLCanvasElement, includeGuides: boolean) => {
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

    if (format === 'thumbnail') {
      // Diagonal accent stripe
      ctx.save();
      ctx.fillStyle = theme.accentColor;
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.moveTo(width * 0.52, 0);
      ctx.lineTo(width, 0);
      ctx.lineTo(width, height);
      ctx.lineTo(width * 0.36, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Right-side cutout / photo frame
      if (photoImg) {
        const imgX = 700;
        const imgY = 64;
        const imgW = 516;
        const imgH = 592;

        ctx.save();
        drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 32);
        ctx.clip();
        drawImageCover(ctx, photoImg, imgX, imgY, imgW, imgH, photoZoom);
        ctx.restore();

        ctx.save();
        drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 32);
        ctx.lineWidth = 8;
        ctx.strokeStyle = theme.accentColor;
        ctx.stroke();
        ctx.restore();
      }

      const textMaxW = photoImg ? 590 : 1080;
      const startX = 72;
      let y = 128;

      // High-contrast badge pill
      if (badge.trim()) {
        ctx.save();
        ctx.font = `900 32px ${CARD_FONTS[0].family}`;
        const pillText = badge.toUpperCase();
        const pillW = ctx.measureText(pillText).width + 52;
        drawRoundedRectPath(ctx, startX, y, pillW, 60, 14);
        ctx.fillStyle = theme.badgeBg;
        ctx.fill();
        ctx.fillStyle = theme.badgeText;
        ctx.textBaseline = 'middle';
        ctx.fillText(pillText, startX + 26, y + 32);
        ctx.restore();
        y += 96;
      }

      // Big high-CTR headline
      ctx.save();
      ctx.font = `900 104px ${font.family}`;
      ctx.textBaseline = 'top';
      const lines = wrapCanvasText(ctx, headline || 'HIGH CTR TITLE', textMaxW);
      const limit = Math.min(lines.length, 3);
      for (let i = 0; i < limit; i++) {
        const lineY = y + i * 116;
        ctx.lineWidth = 12;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.strokeText(lines[i], startX, lineY);
        ctx.fillStyle = theme.headlineColor;
        ctx.fillText(lines[i], startX, lineY);
      }
      y += limit * 116 + 24;
      ctx.restore();

      // Subline
      if (subline.trim()) {
        ctx.save();
        ctx.font = `700 36px ${CARD_FONTS[0].family}`;
        ctx.fillStyle = theme.id === 'yt-high-contrast' ? '#334155' : '#e2e8f0';
        ctx.textBaseline = 'top';
        ctx.fillText(subline, startX, y);
        ctx.restore();
      }

      // Bottom-right duration safe-zone guide (1280x720 preview only)
      if (includeGuides) {
        ctx.save();
        drawRoundedRectPath(ctx, width - 210, height - 86, 174, 54, 12);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 24px ${CARD_FONTS[0].family}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('12:34 SAFE', width - 123, height - 59);
        ctx.restore();
      }
    } else {
      // YouTube Channel Banner (2560 x 1440)
      // Safe TV/Desktop/Mobile center zone: 1546 x 423 centered at (507, 508.5)
      if (photoImg) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        drawImageCover(ctx, photoImg, 0, 0, width, height, photoZoom);
        ctx.restore();
      }

      const safeW = 1546;
      const safeH = 423;
      const safeX = (width - safeW) / 2;
      const safeY = (height - safeH) / 2;

      // Center safe-zone card strip
      ctx.save();
      drawRoundedRectPath(ctx, safeX, safeY, safeW, safeH, 32);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = theme.accentColor;
      ctx.stroke();
      ctx.restore();

      const centerX = width / 2;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (badge.trim()) {
        ctx.font = `800 34px ${CARD_FONTS[0].family}`;
        ctx.fillStyle = theme.badgeBg;
        ctx.fillText(badge.toUpperCase(), centerX, safeY + 92);
      }

      ctx.font = `900 116px ${font.family}`;
      ctx.fillStyle = theme.headlineColor;
      ctx.fillText(headline || 'CHANNEL NAME', centerX, safeY + 215);

      if (subline.trim()) {
        ctx.font = `600 40px ${CARD_FONTS[0].family}`;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(subline, centerX, safeY + 332);
      }
      ctx.restore();

      if (includeGuides) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.setLineDash([16, 12]);
        ctx.lineWidth = 3;
        ctx.strokeRect(safeX, safeY, safeW, safeH);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = `600 28px ${CARD_FONTS[0].family}`;
        ctx.fillText('Mobile & Desktop Safe Zone (1546×423)', safeX + 24, safeY - 22);
        ctx.restore();
      }
    }
  }, [dims, format, theme, font, photoImg, photoZoom, badge, headline, subline]);

  useEffect(() => {
    if (canvasRef.current) {
      drawCard(canvasRef.current, showSafeGuide);
    }
  }, [drawCard, showSafeGuide]);

  const handleDownloadPng = () => {
    const exportCanvas = document.createElement('canvas');
    drawCard(exportCanvas, false);
    downloadCanvasAsPng(exportCanvas, `youtube-${format}-${dims.width}x${dims.height}.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label
            htmlFor="yt-format"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            YouTube Asset Format
          </label>
          <select
            id="yt-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as YouTubeFormat)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {Object.entries(YT_FORMATS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            High-Contrast Palette
          </span>
          <div className="grid grid-cols-2 gap-2">
            {YT_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                  themeId === t.id
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-slate-300"
                  style={{
                    background: `linear-gradient(135deg, ${t.badgeBg}, ${t.headlineColor})`,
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
              htmlFor="yt-font"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Headline Font
            </label>
            <select
              id="yt-font"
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

          <div className="flex items-end pb-1.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showSafeGuide}
                onChange={(e) => setShowSafeGuide(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Safe-Zone Guide</span>
            </label>
          </div>
        </div>

        <div>
          <label
            htmlFor="yt-badge"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Badge Pill Text
          </label>
          <input
            id="yt-badge"
            type="text"
            value={badge}
            onChange={(e) => setBadge(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="yt-headline"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Main Title / Channel Name
          </label>
          <textarea
            id="yt-headline"
            rows={2}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="yt-subline"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Subtitle / Schedule Line
          </label>
          <input
            id="yt-subline"
            type="text"
            value={subline}
            onChange={(e) => setSubline(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {format === 'thumbnail' ? 'Right-Side Portrait / Screenshot' : 'Banner Backdrop Image'}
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
            label="Upload or paste thumbnail photo"
            hint="High-resolution PNG/JPG overlay"
            onFiles={handlePhotoUpload}
          />
          {photoImg ? (
            <div>
              <label
                htmlFor="yt-photo-zoom"
                className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Photo Zoom ({photoZoom.toFixed(2)}x)
              </label>
              <input
                id="yt-photo-zoom"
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
            Output: {dims.width} × {dims.height} px
          </span>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download PNG</span>
          </button>
        </div>

        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
          <canvas
            ref={canvasRef}
            className="max-h-[580px] w-full rounded-xl object-contain shadow-xl"
          />
        </div>
      </div>
    </div>
  );
}
