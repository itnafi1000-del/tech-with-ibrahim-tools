import { useMemo, useState } from 'react';
import { Download, Shapes } from 'lucide-react';
import { canvasToBlob, downloadBlob } from './image-utils';

type LayoutKind = 'top' | 'left' | 'badge';

interface VectorIconDef {
  id: string;
  label: string;
  paths: string[];
}

const VECTOR_ICONS: VectorIconDef[] = [
  { id: 'bolt', label: 'Bolt', paths: ['M13 2L4 14h7l-1 8 9-12h-7l1-8z'] },
  { id: 'shield', label: 'Shield', paths: ['M12 2l8 4v6c0 5.5-3.4 9.7-8 11-4.6-1.3-8-5.5-8-11V6l8-4z'] },
  { id: 'star', label: 'Star', paths: ['M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2z'] },
  { id: 'hexagon', label: 'Hexagon', paths: ['M12 2l8.5 5v10L12 22l-8.5-5V7L12 2z'] },
  { id: 'diamond', label: 'Diamond', paths: ['M12 2l9 10-9 10-9-10 9-10z'] },
  { id: 'crown', label: 'Crown', paths: ['M3 18h18v2H3v-2zm0-2l2-10 5 5 2-7 2 7 5-5 2 10H3z'] },
  { id: 'rocket', label: 'Rocket', paths: ['M12 2c4 2 6 6 6 10l3 3-4 1-1 4-4-3-4 3-1-4-4-1 3-3c0-4 2-8 6-10zm0 5a2 2 0 100 4 2 2 0 000-4z'] },
  { id: 'camera', label: 'Camera', paths: ['M4 7h3l2-2h6l2 2h3a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2zm8 3a4 4 0 100 8 4 4 0 000-8z'] },
  { id: 'layers', label: 'Layers', paths: ['M12 2L2 7l10 5 10-5-10-5zm0 8L2 12l10 5 10-5-10-2zm0 5L2 17l10 5 10-5-10-2z'] },
  { id: 'compass', label: 'Compass', paths: ['M12 2a10 10 0 100 20 10 10 0 000-20zm4.2 5.8l-2.6 6.4-6.4 2.6 2.6-6.4 6.4-2.6z'] },
  { id: 'flame', label: 'Flame', paths: ['M12 2c2 3 6 6 6 11a6 6 0 11-12 0c0-3 2-6 4-8 0 2 1 3 2 3 0-2 0-4 0-6z'] },
  { id: 'leaf', label: 'Leaf', paths: ['M20 4C11 4 4 11 4 20c9 0 16-7 16-16zm-12 12l8-8'] },
  { id: 'globe', label: 'Globe', paths: ['M12 2a10 10 0 100 20 10 10 0 000-20zm-9 10h18M12 2a14 14 0 010 20M12 2a14 14 0 000 20'] },
  { id: 'cube', label: 'Cube', paths: ['M12 2l9 5v10l-9 5-9-5V7l9-5zm0 10l9-5M12 12v10M12 12L3 7'] },
  { id: 'code', label: 'Code', paths: ['M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16'] },
  { id: 'heart', label: 'Heart', paths: ['M12 21s-7.5-4.8-9.5-9.2C1 8.4 3.5 4.5 7.3 4.5c2.2 0 3.7 1.2 4.7 2.6 1-1.4 2.5-2.6 4.7-2.6 3.8 0 6.3 3.9 4.8 7.3C19.5 16.2 12 21 12 21z'] },
  { id: 'book', label: 'Book', paths: ['M4 4h7a2 2 0 012 2v14a2 2 0 00-2-2H4V4zm16 0h-7a2 2 0 00-2 2v14a2 2 0 012-2h7V4z'] },
  { id: 'store', label: 'Store', paths: ['M3 9l2-5h14l2 5v2a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0V9zm2 5v6h14v-6'] },
  { id: 'pen', label: 'Nib', paths: ['M12 2l7 7-4 11H9L5 9l7-7zm0 7a2 2 0 100 4 2 2 0 000-4z'] },
  { id: 'aperture', label: 'Aperture', paths: ['M12 2a10 10 0 100 20 10 10 0 000-20zm2.3 6l4.7 8M9.7 8l9.3 0M7.3 12l4.7-8M9.7 16L5 8M14.3 16H5M16.7 12L12 20'] },
  { id: 'cpu', label: 'Chip', paths: ['M7 7h10v10H7V7zm2-5v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3'] },
  { id: 'award', label: 'Award', paths: ['M12 3a6 6 0 100 12 6 6 0 000-12zm-3 11l-1 8 4-2 4 2-1-8'] },
];

const PALETTES = [
  { name: 'Indigo Studio', bg: '#0f172a', accent: '#6366f1', text: '#ffffff' },
  { name: 'Emerald Mint', bg: '#ecfdf5', accent: '#059669', text: '#064e3b' },
  { name: 'Royal Crimson', bg: '#ffffff', accent: '#e11d48', text: '#0f172a' },
  { name: 'Amber Gold', bg: '#18181b', accent: '#f59e0b', text: '#fafafa' },
  { name: 'Ocean Cyan', bg: '#0c4a6e', accent: '#38bdf8', text: '#f0f9ff' },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default function LogoMaker() {
  const [brandName, setBrandName] = useState<string>('Ibrahim Studio');
  const [tagline, setTagline] = useState<string>('DIGITAL & PRINT LAB');
  const [iconId, setIconId] = useState<string>('bolt');
  const [layout, setLayout] = useState<LayoutKind>('top');
  const [fontFamily, setFontFamily] = useState<string>('Inter, system-ui, sans-serif');
  const [bgColor, setBgColor] = useState<string>('#0f172a');
  const [accentColor, setAccentColor] = useState<string>('#6366f1');
  const [textColor, setTextColor] = useState<string>('#ffffff');
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [borderRadius, setBorderRadius] = useState<number>(36);

  const iconDef = useMemo(
    () => VECTOR_ICONS.find((i) => i.id === iconId) ?? VECTOR_ICONS[0],
    [iconId],
  );

  const svgMarkup = useMemo(() => {
    const W = 800;
    const H = layout === 'left' ? 420 : 600;
    const bgRect = transparentBg
      ? ''
      : `<rect x="0" y="0" width="${W}" height="${H}" rx="${borderRadius}" fill="${bgColor}"/>`;

    const iconPaths = iconDef.paths
      .map(
        (d) =>
          `<path d="${d}" fill="none" stroke="${layout === 'badge' ? '#ffffff' : accentColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
      )
      .join('');

    const safeBrand = escapeXml(brandName || 'Brand');
    const safeTag = escapeXml(tagline);

    if (layout === 'left') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        ${bgRect}
        <g transform="translate(80, 126) scale(7)">${iconPaths}</g>
        <text x="290" y="210" font-family="${escapeXml(fontFamily)}" font-size="56" font-weight="800" fill="${textColor}">${safeBrand}</text>
        ${safeTag ? `<text x="294" y="262" font-family="${escapeXml(fontFamily)}" font-size="22" font-weight="600" letter-spacing="4" fill="${accentColor}">${safeTag}</text>` : ''}
      </svg>`;
    }

    if (layout === 'badge') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        ${bgRect}
        <circle cx="${W / 2}" cy="210" r="112" fill="${accentColor}"/>
        <g transform="translate(${W / 2 - 72}, 138) scale(6)">${iconPaths}</g>
        <text x="${W / 2}" y="405" text-anchor="middle" font-family="${escapeXml(fontFamily)}" font-size="60" font-weight="800" fill="${textColor}">${safeBrand}</text>
        ${safeTag ? `<text x="${W / 2}" y="458" text-anchor="middle" font-family="${escapeXml(fontFamily)}" font-size="22" font-weight="600" letter-spacing="5" fill="${accentColor}">${safeTag}</text>` : ''}
      </svg>`;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${bgRect}
      <g transform="translate(${W / 2 - 84}, 105) scale(7)">${iconPaths}</g>
      <text x="${W / 2}" y="370" text-anchor="middle" font-family="${escapeXml(fontFamily)}" font-size="64" font-weight="800" fill="${textColor}">${safeBrand}</text>
      ${safeTag ? `<text x="${W / 2}" y="428" text-anchor="middle" font-family="${escapeXml(fontFamily)}" font-size="24" font-weight="600" letter-spacing="5" fill="${accentColor}">${safeTag}</text>` : ''}
    </svg>`;
  }, [brandName, tagline, iconDef, layout, fontFamily, bgColor, accentColor, textColor, transparentBg, borderRadius]);

  const handleDownloadSvg = () => {
    downloadBlob(
      new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }),
      `${(brandName || 'logo').toLowerCase().replace(/\s+/g, '-')}.svg`,
    );
  };

  const handleDownloadPng = async () => {
    const W = 1600;
    const H = layout === 'left' ? 840 : 1200;
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, W, H);
      URL.revokeObjectURL(url);
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      downloadBlob(pngBlob, `${(brandName || 'logo').toLowerCase().replace(/\s+/g, '-')}.png`);
    };
    img.src = url;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Shapes className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>1. Brand Text & Layout</span>
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Brand Name
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Tagline
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'top', label: 'Stacked Top' },
                { id: 'left', label: 'Horizontal' },
                { id: 'badge', label: 'Circle Badge' },
              ] as const
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLayout(l.id)}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  layout === l.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Typography
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="Inter, system-ui, sans-serif">Modern Geometric Sans</option>
              <option value="Georgia, serif">Classic Editorial Serif</option>
              <option value="'Courier New', monospace">Tech Monospace</option>
              <option value="Trebuchet MS, sans-serif">Rounded Studio Sans</option>
            </select>
          </label>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            2. Vector Icon Library ({VECTOR_ICONS.length} Icons)
          </h2>
          <div className="grid grid-cols-6 gap-2 max-h-44 overflow-y-auto p-1">
            {VECTOR_ICONS.map((ic) => (
              <button
                key={ic.id}
                type="button"
                title={ic.label}
                onClick={() => setIconId(ic.id)}
                className={`flex h-10 items-center justify-center rounded-xl border transition ${
                  iconId === ic.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  {ic.paths.map((d, idx) => (
                    <path key={idx} d={d} />
                  ))}
                </svg>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            3. Color Palette
          </h2>
          <div className="flex flex-wrap gap-2">
            {PALETTES.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  setBgColor(p.bg);
                  setAccentColor(p.accent);
                  setTextColor(p.text);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="h-3.5 w-3.5 rounded-full border" style={{ backgroundColor: p.accent }} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
            <label className="flex flex-col gap-1">
              <span>Background</span>
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-8 w-full rounded" />
            </label>
            <label className="flex flex-col gap-1">
              <span>Accent</span>
              <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="h-8 w-full rounded" />
            </label>
            <label className="flex flex-col gap-1">
              <span>Text</span>
              <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="h-8 w-full rounded" />
            </label>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={transparentBg}
                onChange={(e) => setTransparentBg(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <span>Transparent Background</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <span>Corner: {borderRadius}px</span>
              <input
                type="range"
                min={0}
                max={120}
                value={borderRadius}
                onChange={(e) => setBorderRadius(Number(e.target.value))}
                className="w-20 accent-indigo-600"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Vector Logo Live Preview
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-4 w-4" /> Export .SVG
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" /> Export High-Res .PNG
              </button>
            </div>
          </div>

          <div
            className="flex min-h-[420px] items-center justify-center rounded-xl border border-slate-200 p-6 dark:border-slate-800"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            }}
          >
            <img
              src={`data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`}
              alt="Logo preview"
              className="max-h-[420px] w-full max-w-lg object-contain drop-shadow-md"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
