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

interface TikTokTheme {
  id: string;
  name: string;
  bgTop: string;
  bgBottom: string;
  primaryAccent: string;
  secondaryAccent: string;
  hookColor: string;
}

const TIKTOK_THEMES: TikTokTheme[] = [
  {
    id: 'tt-cyber',
    name: 'TikTok Cyan & Pink',
    bgTop: '#09090b',
    bgBottom: '#18181b',
    primaryAccent: '#25f4ee',
    secondaryAccent: '#fe2c55',
    hookColor: '#ffffff',
  },
  {
    id: 'tt-gold-viral',
    name: 'Viral Gold Alert',
    bgTop: '#111827',
    bgBottom: '#1f2937',
    primaryAccent: '#facc15',
    secondaryAccent: '#ef4444',
    hookColor: '#ffffff',
  },
  {
    id: 'tt-emerald',
    name: 'Tech Mint Neon',
    bgTop: '#022c22',
    bgBottom: '#0f172a',
    primaryAccent: '#34d399',
    secondaryAccent: '#38bdf8',
    hookColor: '#f8fafc',
  },
  {
    id: 'tt-purple',
    name: 'Electric Violet',
    bgTop: '#2e1065',
    bgBottom: '#0f172a',
    primaryAccent: '#c084fc',
    secondaryAccent: '#f472b6',
    hookColor: '#ffffff',
  },
];

const DEFAULT_BADGE = 'MUST TRY TOOL';
const DEFAULT_HOOK = '3 FREE OFFLINE TOOLS THAT SAVE HOURS EVERY DAY';
const DEFAULT_SUBTITLE = 'No sign-up · Works without internet · Part 01';
const DEFAULT_HANDLE = '@techwithibrahim';

export default function TikTokCardTool() {
  const [themeId, setThemeId] = useState<string>(TIKTOK_THEMES[0].id);
  const [fontId, setFontId] = useState<string>('impact');
  const [badge, setBadge] = useState<string>(DEFAULT_BADGE);
  const [hook, setHook] = useState<string>(DEFAULT_HOOK);
  const [subtitle, setSubtitle] = useState<string>(DEFAULT_SUBTITLE);
  const [handle, setHandle] = useState<string>(DEFAULT_HANDLE);
  const [showSafeZones, setShowSafeZones] = useState<boolean>(true);
  const [bgDim, setBgDim] = useState<number>(0.52);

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
    setHook(DEFAULT_HOOK);
    setSubtitle(DEFAULT_SUBTITLE);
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

  const theme = TIKTOK_THEMES.find((t) => t.id === themeId) ?? TIKTOK_THEMES[0];
  const font = CARD_FONTS.find((f) => f.id === fontId) ?? CARD_FONTS[0];

  const drawCard = useCallback(
    (canvas: HTMLCanvasElement, includeGuides: boolean) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

    const width = 1080;
    const height = 1920;
    canvas.width = width;
    canvas.height = height;

    // Background
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    if (photoImg) {
      drawImageCover(ctx, photoImg, 0, 0, width, height, 1);
      ctx.fillStyle = `rgba(0, 0, 0, ${bgDim})`;
      ctx.fillRect(0, 0, width, height);
    } else {
      // Stylish radial glow circles
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = theme.primaryAccent;
      ctx.beginPath();
      ctx.arc(220, 420, 320, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.secondaryAccent;
      ctx.beginPath();
      ctx.arc(880, 1450, 360, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Center focus block (positioned inside TikTok safe area)
    const boxX = 88;
    const boxW = width - 220; // leave right margin for TikTok like/comment icons
    let cursorY = 480;

    // Dual-layer TikTok-style badge pill
    if (badge.trim()) {
      ctx.save();
      ctx.font = `800 34px ${CARD_FONTS[0].family}`;
      const text = badge.toUpperCase();
      const textW = ctx.measureText(text).width;
      const pillW = Math.min(boxW, textW + 64);
      const pillH = 68;

      // Offset cyan/pink shadow
      drawRoundedRectPath(ctx, boxX + 8, cursorY + 8, pillW, pillH, 16);
      ctx.fillStyle = theme.primaryAccent;
      ctx.fill();

      drawRoundedRectPath(ctx, boxX, cursorY, pillW, pillH, 16);
      ctx.fillStyle = theme.secondaryAccent;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, boxX + 32, cursorY + pillH / 2 + 2);
      ctx.restore();

      cursorY += 120;
    }

    // Bold Hook Headline with punchy shadow
    ctx.save();
    ctx.font = `900 92px ${font.family}`;
    ctx.textBaseline = 'top';
    const hookLines = wrapCanvasText(ctx, hook || 'YOUR VIRAL HOOK HERE', boxW);
    const lineHeight = 108;
    const limit = Math.min(hookLines.length, 6);

    for (let i = 0; i < limit; i++) {
      const lineY = cursorY + i * lineHeight;
      // Chromatic offset shadow
      ctx.fillStyle = theme.primaryAccent;
      ctx.fillText(hookLines[i], boxX - 4, lineY + 4);
      ctx.fillStyle = theme.secondaryAccent;
      ctx.fillText(hookLines[i], boxX + 4, lineY - 2);
      // Main crisp text
      ctx.fillStyle = theme.hookColor;
      ctx.fillText(hookLines[i], boxX, lineY);
    }
    cursorY += limit * lineHeight + 36;
    ctx.restore();

    // Subtitle card bar
    if (subtitle.trim()) {
      ctx.save();
      ctx.font = `700 36px ${CARD_FONTS[0].family}`;
      const subLines = wrapCanvasText(ctx, subtitle, boxW - 48);
      const subH = Math.min(subLines.length, 3) * 48 + 40;
      drawRoundedRectPath(ctx, boxX, cursorY, boxW, subH, 24);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = theme.primaryAccent;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textBaseline = 'top';
      drawWrappedLines(ctx, subLines, boxX + 24, cursorY + 22, 48, 3);
      ctx.restore();
    }

    // Creator handle above bottom safe bar
    if (handle.trim()) {
      ctx.save();
      ctx.fillStyle = theme.primaryAccent;
      ctx.font = `800 36px ${CARD_FONTS[0].family}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(handle, boxX, height - 380);
      ctx.restore();
    }

    // Optional safe-zone overlay (preview guide only — excluded during PNG export)
    if (includeGuides) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.setLineDash([12, 10]);
      ctx.lineWidth = 2;
      ctx.strokeRect(70, 220, width - 220, height - 560);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.font = `600 22px ${CARD_FONTS[0].family}`;
      ctx.fillText('TikTok Safe Zone Guide', 84, 254);
      ctx.restore();
    }
  }, [theme, font, photoImg, bgDim, badge, hook, subtitle, handle]);

  useEffect(() => {
    if (canvasRef.current) {
      drawCard(canvasRef.current, showSafeZones);
    }
  }, [drawCard, showSafeZones]);

  const handleDownloadPng = () => {
    const exportCanvas = document.createElement('canvas');
    drawCard(exportCanvas, false);
    downloadCanvasAsPng(exportCanvas, 'tiktok-cover-1080x1920.png');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            TikTok Color Style
          </span>
          <div className="grid grid-cols-2 gap-2">
            {TIKTOK_THEMES.map((t) => (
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
                  className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                  style={{
                    background: `linear-gradient(135deg, ${t.primaryAccent}, ${t.secondaryAccent})`,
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
              htmlFor="tt-font"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Hook Font
            </label>
            <select
              id="tt-font"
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
                checked={showSafeZones}
                onChange={(e) => setShowSafeZones(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Show Safe Zone Guide</span>
            </label>
          </div>
        </div>

        <div>
          <label
            htmlFor="tt-badge"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Badge Tag
          </label>
          <input
            id="tt-badge"
            type="text"
            value={badge}
            onChange={(e) => setBadge(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="tt-hook"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Bold Cover Hook
          </label>
          <textarea
            id="tt-hook"
            rows={3}
            value={hook}
            onChange={(e) => setHook(e.target.value)}
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="tt-subtitle"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Callout Subtitle
            </label>
            <input
              id="tt-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="tt-handle"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Creator Handle
            </label>
            <input
              id="tt-handle"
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
            label="Upload or paste vertical background"
            hint="1080×1920 9:16 TikTok / Shorts cover"
            onFiles={handlePhotoUpload}
          />
          {photoImg ? (
            <div>
              <label
                htmlFor="tt-bg-dim"
                className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Background Dark Overlay ({Math.round(bgDim * 100)}%)
              </label>
              <input
                id="tt-bg-dim"
                type="range"
                min={0.1}
                max={0.85}
                step={0.05}
                value={bgDim}
                onChange={(e) => setBgDim(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Vertical 9:16 (1080 × 1920 px)
          </span>
          <button
            type="button"
            onClick={handleDownloadPng}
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
