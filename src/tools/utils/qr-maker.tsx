import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, ImagePlus, QrCode, RotateCcw, Trash2 } from 'lucide-react';
import { usePrivacyWipe } from '../../lib/storage';

type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export default function QrMakerTool() {
  const [text, setText] = useState('https://techwithibrahim.tools');
  const [fgColor, setFgColor] = useState('#0f172a');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [ecl, setEcl] = useState<ErrorCorrectionLevel>('H');
  const [size, setSize] = useState(320);
  const [margin, setMargin] = useState(2);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoScale, setLogoScale] = useState(22);
  const [svgMarkup, setSvgMarkup] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const clearCustomerState = useCallback(() => {
    setText('https://techwithibrahim.tools');
    setLogoDataUrl(null);
    if (logoInputRef.current) logoInputRef.current.value = '';
  }, []);

  usePrivacyWipe(clearCustomerState);

  useEffect(() => {
    let active = true;
    const payload = text.trim() || ' ';

    (async () => {
      try {
        setError(null);
        const canvas = canvasRef.current;
        if (canvas) {
          await QRCode.toCanvas(canvas, payload, {
            width: size,
            margin,
            errorCorrectionLevel: logoDataUrl ? 'H' : ecl,
            color: { dark: fgColor, light: bgColor },
          });

          if (logoDataUrl) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              const img = new Image();
              img.onload = () => {
                if (!active) return;
                const boxSize = Math.round((size * logoScale) / 100);
                const pad = Math.max(4, Math.round(boxSize * 0.12));
                const x = Math.round((size - boxSize) / 2);
                const y = Math.round((size - boxSize) / 2);

                ctx.fillStyle = bgColor;
                ctx.beginPath();
                ctx.roundRect(x - pad, y - pad, boxSize + pad * 2, boxSize + pad * 2, 10);
                ctx.fill();

                ctx.drawImage(img, x, y, boxSize, boxSize);
              };
              img.src = logoDataUrl;
            }
          }
        }

        const svg = await QRCode.toString(payload, {
          type: 'svg',
          width: size,
          margin,
          errorCorrectionLevel: logoDataUrl ? 'H' : ecl,
          color: { dark: fgColor, light: bgColor },
        });
        if (active) setSvgMarkup(svg);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to generate QR code.');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [text, fgColor, bgColor, ecl, size, margin, logoDataUrl, logoScale]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setEcl('H');
      }
    };
    reader.readAsDataURL(file);
  };

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-code-${size}px.png`;
    a.click();
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    let finalSvg = svgMarkup;
    if (logoDataUrl) {
      const box = Math.round((size * logoScale) / 100);
      const pad = Math.max(4, Math.round(box * 0.12));
      const x = Math.round((size - box) / 2);
      const y = Math.round((size - box) / 2);
      const safeHref = logoDataUrl.replace(/"/g, '&quot;');
      const overlay = `<rect x="${x - pad}" y="${y - pad}" width="${box + pad * 2}" height="${box + pad * 2}" rx="8" fill="${bgColor}"/><image href="${safeHref}" x="${x}" y="${y}" width="${box}" height="${box}" preserveAspectRatio="xMidYMid slice"/></svg>`;
      finalSvg = svgMarkup.replace('</svg>', overlay);
    }

    const blob = new Blob([finalSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-code-${size}px.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label htmlFor="qr-text" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            QR Content (URL, Text, Wi-Fi string, Phone, or Payment Info)
          </label>
          <textarea
            id="qr-text"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="https://example.com or any text..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="qr-fg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Foreground Color
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="qr-fg"
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
              />
              <input
                type="text"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                aria-label="Foreground Hex"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="qr-bg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Background Color
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="qr-bg"
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
              />
              <input
                type="text"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                aria-label="Background Hex"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="qr-ecl" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Error Correction Level
            </label>
            <select
              id="qr-ecl"
              value={logoDataUrl ? 'H' : ecl}
              disabled={Boolean(logoDataUrl)}
              onChange={(e) => setEcl(e.target.value as ErrorCorrectionLevel)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="L">L — Low (7% recovery)</option>
              <option value="M">M — Medium (15% recovery)</option>
              <option value="Q">Q — Quartile (25% recovery)</option>
              <option value="H">H — High (30% recovery, best for logos)</option>
            </select>
          </div>

          <div>
            <label htmlFor="qr-margin" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Quiet Zone Margin: {margin} modules
            </label>
            <input
              id="qr-margin"
              type="range"
              min={0}
              max={6}
              value={margin}
              onChange={(e) => setMargin(Number(e.target.value))}
              className="mt-3 w-full accent-indigo-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="qr-size" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Export Resolution: {size} x {size} px
          </label>
          <input
            id="qr-size"
            type="range"
            min={160}
            max={1024}
            step={16}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="mt-2 w-full accent-indigo-600"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Optional Center Logo
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Automatically switches error correction to High (30%) for reliable scanning.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="sr-only"
                id="qr-logo-upload"
              />
              <label
                htmlFor="qr-logo-upload"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{logoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
              </label>
              {logoDataUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    setLogoDataUrl(null);
                    if (logoInputRef.current) logoInputRef.current.value = '';
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              ) : null}
            </div>
          </div>

          {logoDataUrl ? (
            <div className="mt-3">
              <label htmlFor="qr-logo-scale" className="block text-xs text-slate-600 dark:text-slate-400">
                Logo Size: {logoScale}%
              </label>
              <input
                id="qr-logo-scale"
                type="range"
                min={12}
                max={30}
                value={logoScale}
                onChange={(e) => setLogoScale(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex w-full items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <QrCode className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Live QR Preview</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setFgColor('#0f172a');
              setBgColor('#ffffff');
              setEcl('H');
              setSize(320);
              setMargin(2);
              setLogoDataUrl(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset Style</span>
          </button>
        </div>

        <div className="my-6 flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          {error ? (
            <p className="text-center text-xs text-rose-600">{error}</p>
          ) : (
            <canvas
              ref={canvasRef}
              className="max-h-[280px] max-w-full rounded-lg shadow-xs"
            />
          )}
        </div>

        <div className="grid w-full grid-cols-2 gap-3">
          <button
            type="button"
            onClick={downloadPng}
            disabled={Boolean(error)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            disabled={!svgMarkup || Boolean(error)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-4 w-4" />
            <span>Download SVG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
