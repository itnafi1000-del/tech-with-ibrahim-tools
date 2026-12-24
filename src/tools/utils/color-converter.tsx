import { useMemo, useState } from 'react';
import { Check, Copy, Palette } from 'lucide-react';

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface HSL {
  h: number;
  s: number;
  l: number;
}

interface CMYK {
  c: number;
  m: number;
  y: number;
  k: number;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (v: number) => clamp(v, 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToRgb(hex: string): RGB | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return null;
}

function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToRgb({ h, s, l }: HSL): RGB {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  if (sn === 0) {
    const gray = Math.round(ln * 255);
    return { r: gray, g: gray, b: gray };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;

  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

function rgbToCmyk({ r, g, b }: RGB): CMYK {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: Math.round(((1 - rn - k) / (1 - k)) * 100),
    m: Math.round(((1 - gn - k) / (1 - k)) * 100),
    y: Math.round(((1 - bn - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  };
}

function cmykToRgb({ c, m, y, k }: CMYK): RGB {
  const cn = clamp(c, 0, 100) / 100;
  const mn = clamp(m, 0, 100) / 100;
  const yn = clamp(y, 0, 100) / 100;
  const kn = clamp(k, 0, 100) / 100;
  return {
    r: Math.round(255 * (1 - cn) * (1 - kn)),
    g: Math.round(255 * (1 - mn) * (1 - kn)),
    b: Math.round(255 * (1 - yn) * (1 - kn)),
  };
}

function relativeLuminance({ r, g, b }: RGB): number {
  const linear = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(c1: RGB, c2: RGB): number {
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export default function ColorConverterTool() {
  const [rgb, setRgb] = useState<RGB>({ r: 79, g: 70, b: 229 });
  const [hexInput, setHexInput] = useState('#4F46E5');
  const [customCompareHex, setCustomCompareHex] = useState('#FFFFFF');
  const [copied, setCopied] = useState<string | null>(null);

  const hex = useMemo(() => rgbToHex(rgb), [rgb]);
  const hsl = useMemo(() => rgbToHsl(rgb), [rgb]);
  const cmyk = useMemo(() => rgbToCmyk(rgb), [rgb]);

  const updateFromRgb = (next: RGB) => {
    const clamped = {
      r: clamp(next.r, 0, 255),
      g: clamp(next.g, 0, 255),
      b: clamp(next.b, 0, 255),
    };
    setRgb(clamped);
    setHexInput(rgbToHex(clamped));
  };

  const handleHexChange = (val: string) => {
    setHexInput(val);
    const parsed = hexToRgb(val);
    if (parsed) setRgb(parsed);
  };

  const copyValue = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const harmonies = useMemo(() => {
    const makeHex = (deltaH: number) =>
      rgbToHex(hslToRgb({ h: (hsl.h + deltaH + 360) % 360, s: hsl.s, l: hsl.l }));
    return [
      { label: 'Complementary', colors: [hex, makeHex(180)] },
      { label: 'Analogous', colors: [makeHex(-30), hex, makeHex(30)] },
      { label: 'Triadic', colors: [hex, makeHex(120), makeHex(240)] },
      { label: 'Split Complementary', colors: [hex, makeHex(150), makeHex(210)] },
    ];
  }, [hex, hsl]);

  const whiteContrast = contrastRatio(rgb, { r: 255, g: 255, b: 255 });
  const blackContrast = contrastRatio(rgb, { r: 0, g: 0, b: 0 });
  const customCompareRgb = hexToRgb(customCompareHex) ?? { r: 255, g: 255, b: 255 };
  const customContrast = contrastRatio(rgb, customCompareRgb);

  const formats = [
    { key: 'hex', label: 'HEX', value: hex },
    { key: 'rgb', label: 'RGB', value: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` },
    { key: 'hsl', label: 'HSL', value: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` },
    { key: 'cmyk', label: 'CMYK', value: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div
            className="flex h-36 items-end justify-between rounded-2xl border border-slate-200 p-4 shadow-inner dark:border-slate-700"
            style={{ backgroundColor: hex }}
          >
            <span
              className="rounded-lg px-2.5 py-1 font-mono text-sm font-bold"
              style={{
                color: whiteContrast >= blackContrast ? '#ffffff' : '#000000',
                backgroundColor:
                  whiteContrast >= blackContrast ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.45)',
              }}
            >
              {hex}
            </span>
            <input
              type="color"
              value={hex}
              onChange={(e) => handleHexChange(e.target.value)}
              aria-label="Pick color"
              className="h-10 w-14 cursor-pointer rounded-lg border border-white/60 bg-transparent"
            />
          </div>

          <div className="space-y-2">
            {formats.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950"
              >
                <div>
                  <span className="text-[11px] font-semibold uppercase text-slate-400">
                    {item.label}
                  </span>
                  <p className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {item.value}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyValue(item.key, item.value)}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  aria-label={`Copy ${item.label}`}
                >
                  {copied === item.key ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Palette className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Bidirectional Color Inputs</span>
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cc-hex" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                HEX
              </label>
              <input
                id="cc-hex"
                type="text"
                value={hexInput}
                onChange={(e) => handleHexChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                RGB (0–255)
              </span>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {(['r', 'g', 'b'] as const).map((ch) => (
                  <input
                    key={ch}
                    type="number"
                    min={0}
                    max={255}
                    value={rgb[ch]}
                    aria-label={`RGB ${ch.toUpperCase()}`}
                    onChange={(e) => updateFromRgb({ ...rgb, [ch]: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                HSL (H°, S%, L%)
              </span>
              <div className="mt-1 grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={hsl.h}
                  aria-label="HSL Hue"
                  onChange={(e) => updateFromRgb(hslToRgb({ ...hsl, h: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.s}
                  aria-label="HSL Saturation"
                  onChange={(e) => updateFromRgb(hslToRgb({ ...hsl, s: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.l}
                  aria-label="HSL Lightness"
                  onChange={(e) => updateFromRgb(hslToRgb({ ...hsl, l: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                CMYK (C%, M%, Y%, K%)
              </span>
              <div className="mt-1 grid grid-cols-4 gap-1.5">
                {(['c', 'm', 'y', 'k'] as const).map((ch) => (
                  <input
                    key={ch}
                    type="number"
                    min={0}
                    max={100}
                    value={cmyk[ch]}
                    aria-label={`CMYK ${ch.toUpperCase()}`}
                    onChange={(e) =>
                      updateFromRgb(cmykToRgb({ ...cmyk, [ch]: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              WCAG Contrast Checker
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                { label: 'On White (#FFFFFF)', ratio: whiteContrast, bg: '#FFFFFF', fg: hex },
                { label: 'On Black (#000000)', ratio: blackContrast, bg: '#000000', fg: hex },
                { label: 'Vs Custom Text', ratio: customContrast, bg: hex, fg: customCompareHex },
              ].map((row) => (
                <div
                  key={row.label}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div
                    className="rounded-lg px-2.5 py-2 text-center text-xs font-bold"
                    style={{ backgroundColor: row.bg, color: row.fg }}
                  >
                    Sample Text Aa
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {row.label}: <span className="font-mono">{row.ratio}:1</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    AA: {row.ratio >= 4.5 ? 'Pass' : 'Fail'} • AAA: {row.ratio >= 7 ? 'Pass' : 'Fail'}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Custom Text Color:</span>
              <input
                type="color"
                value={rgbToHex(customCompareRgb)}
                onChange={(e) => setCustomCompareHex(e.target.value.toUpperCase())}
                aria-label="Custom comparison color"
                className="h-7 w-10 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
              />
              <span className="font-mono">{customCompareHex}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Color Harmonies</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {harmonies.map((group) => (
            <div key={group.label} className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{group.label}</p>
              <div className="flex overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                {group.colors.map((c, idx) => (
                  <button
                    key={`${group.label}-${idx}`}
                    type="button"
                    onClick={() => handleHexChange(c)}
                    className="flex h-16 flex-1 items-end justify-center p-1.5 font-mono text-[10px] font-bold transition hover:opacity-90"
                    style={{
                      backgroundColor: c,
                      color:
                        contrastRatio(hexToRgb(c) ?? rgb, { r: 255, g: 255, b: 255 }) >= 4.5
                          ? '#ffffff'
                          : '#000000',
                    }}
                    title={`Select ${c}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
