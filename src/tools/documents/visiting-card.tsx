import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, RefreshCw } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { useShop } from '../../context/ShopContext';
import { canvasToBlob, triggerDownload } from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

type CardTheme = 'midnight' | 'corporate' | 'emerald' | 'minimal';

const CARD_THEMES: Record<
  CardTheme,
  {
    label: string;
    frontBg: string;
    frontText: string;
    accent: string;
    backBg: string;
    backText: string;
  }
> = {
  midnight: {
    label: 'Midnight Pro',
    frontBg: '#0f172a',
    frontText: '#f8fafc',
    accent: '#38bdf8',
    backBg: '#1e293b',
    backText: '#f8fafc',
  },
  corporate: {
    label: 'Royal Indigo',
    frontBg: '#ffffff',
    frontText: '#0f172a',
    accent: '#4338ca',
    backBg: '#312e81',
    backText: '#ffffff',
  },
  emerald: {
    label: 'Emerald Studio',
    frontBg: '#064e3b',
    frontText: '#ecfdf5',
    accent: '#34d399',
    backBg: '#ffffff',
    backText: '#064e3b',
  },
  minimal: {
    label: 'Minimal White',
    frontBg: '#ffffff',
    frontText: '#111827',
    accent: '#111827',
    backBg: '#f8fafc',
    backText: '#111827',
  },
};

export default function VisitingCardTool() {
  const { branding, hydrated } = useShop();

  const [themeId, setThemeId] = useState<CardTheme>('corporate');
  const [companyName, setCompanyName] = useState(branding.shopName);
  const [personName, setPersonName] = useState(branding.ownerName);
  const [roleTitle, setRoleTitle] = useState('Founder & Print Specialist');
  const [phone, setPhone] = useState(branding.phone);
  const [email, setEmail] = useState(branding.email || 'contact@example.com');
  const [address, setAddress] = useState(branding.address);
  const [website, setWebsite] = useState('https://techwithibrahim.com');
  const [tagline, setTagline] = useState('Digital Printing • Online Services • Studio');
  const [qrMode, setQrMode] = useState<'vcard' | 'url'>('vcard');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [sheetSide, setSheetSide] = useState<'front' | 'back'>('front');

  const syncFromBranding = () => {
    setCompanyName(branding.shopName);
    setPersonName(branding.ownerName);
    setPhone(branding.phone);
    if (branding.email) setEmail(branding.email);
    setAddress(branding.address);
  };

  useEffect(() => {
    if (hydrated) syncFromBranding();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, branding]);

  usePrivacyWipe(() => {
    setPersonName('');
    setRoleTitle('');
    setPhone('');
    setEmail('');
    setAddress('');
  });

  useEffect(() => {
    const payload =
      qrMode === 'url'
        ? website || 'https://techwithibrahim.com'
        : [
            'BEGIN:VCARD',
            'VERSION:3.0',
            `FN:${personName}`,
            `ORG:${companyName}`,
            `TITLE:${roleTitle}`,
            `TEL:${phone}`,
            `EMAIL:${email}`,
            `URL:${website}`,
            `ADR:;;${address}`,
            'END:VCARD',
          ].join('\n');

    QRCode.toDataURL(payload, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [qrMode, personName, companyName, roleTitle, phone, email, website, address]);

  const theme = CARD_THEMES[themeId];

  const exportCardPng = async (side: 'front' | 'back') => {
    const W = 1050; // 3.5" @ 300 DPI
    const H = 600; // 2.0" @ 300 DPI
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (side === 'front') {
      ctx.fillStyle = theme.frontBg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, 0, 26, H);

      ctx.fillStyle = theme.accent;
      ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
      ctx.fillText(companyName.toUpperCase(), 72, 110);

      ctx.fillStyle = theme.frontText;
      ctx.font = 'bold 52px "Segoe UI", Arial, sans-serif';
      ctx.fillText(personName || 'Your Name', 72, 235);

      ctx.font = '600 26px "Segoe UI", Arial, sans-serif';
      ctx.fillText(roleTitle, 72, 282);

      ctx.font = '24px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`Tel: ${phone}`, 72, 390);
      ctx.fillText(`Email: ${email}`, 72, 432);
      ctx.fillText(address, 72, 474);
      ctx.fillText(website, 72, 516);
    } else {
      ctx.fillStyle = theme.backBg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = theme.backText;
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px "Segoe UI", Arial, sans-serif';
      ctx.fillText(companyName, W / 2, 175);

      ctx.font = '24px "Segoe UI", Arial, sans-serif';
      ctx.fillText(tagline, W / 2, 225);

      if (qrDataUrl) {
        const img = await new Promise<HTMLImageElement>((res, rej) => {
          const el = new Image();
          el.onload = () => res(el);
          el.onerror = rej;
          el.src = qrDataUrl;
        });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(W / 2 - 110, 275, 220, 220);
        ctx.drawImage(img, W / 2 - 100, 285, 200, 200);
      }
    }

    const blob = await canvasToBlob(canvas, 'image/png');
    triggerDownload(blob, `visiting-card-${side}.png`, 'image/png');
  };

  const renderFrontCard = (compact = false) => (
    <div
      style={{
        backgroundColor: theme.frontBg,
        color: theme.frontText,
        borderColor: theme.accent,
      }}
      className={`relative flex flex-col justify-between overflow-hidden border ${
        compact
          ? 'h-[50.8mm] w-[88.9mm] p-3.5'
          : 'aspect-[3.5/2] w-full max-w-md rounded-xl p-6 shadow-md'
      }`}
    >
      <div
        className="absolute inset-y-0 left-0 w-2.5"
        style={{ backgroundColor: theme.accent }}
      />
      <div className="pl-2">
        <p
          className="text-[11px] font-extrabold uppercase tracking-wider"
          style={{ color: theme.accent }}
        >
          {companyName}
        </p>
        <p className={`${compact ? 'mt-1.5 text-sm' : 'mt-3 text-xl'} font-extrabold`}>
          {personName || 'Your Name'}
        </p>
        <p className={`${compact ? 'text-[10px]' : 'text-xs'} opacity-80`}>
          {roleTitle}
        </p>
      </div>
      <div className={`space-y-0.5 pl-2 ${compact ? 'text-[9px]' : 'text-xs'} opacity-90`}>
        <p>{phone}</p>
        <p>{email}</p>
        <p>{address}</p>
        {website ? <p>{website}</p> : null}
      </div>
    </div>
  );

  const renderBackCard = (compact = false) => (
    <div
      style={{
        backgroundColor: theme.backBg,
        color: theme.backText,
      }}
      className={`flex flex-col items-center justify-center border border-slate-300 text-center ${
        compact
          ? 'h-[50.8mm] w-[88.9mm] p-3'
          : 'aspect-[3.5/2] w-full max-w-md rounded-xl p-6 shadow-md'
      }`}
    >
      <p className={`${compact ? 'text-xs' : 'text-lg'} font-extrabold`}>
        {companyName}
      </p>
      <p className={`mt-0.5 ${compact ? 'text-[9px]' : 'text-xs'} opacity-80`}>
        {tagline}
      </p>
      {qrDataUrl ? (
        <div className="mt-2.5 rounded-lg bg-white p-1.5 shadow-xs">
          <img
            src={qrDataUrl}
            alt="Contact QR"
            className={compact ? 'h-14 w-14' : 'h-24 w-24'}
          />
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={syncFromBranding}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Sync from Shop Branding</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sheetSide}
            onChange={(e) => setSheetSide(e.target.value as 'front' | 'back')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="front">10-Up Sheet: Front</option>
            <option value="back">10-Up Sheet: Back</option>
          </select>

          <PrintPortal paperSize="A4" triggerLabel="Print A4 10-Up Sheet">
            <div
              style={{
                width: '210mm',
                height: '297mm',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 88.9mm)',
                gap: '4mm',
                alignContent: 'center',
                justifyContent: 'center',
                background: '#ffffff',
              }}
            >
              {Array.from({ length: 10 }, (_, idx) => (
                <div key={idx}>
                  {sheetSide === 'front'
                    ? renderFrontCard(true)
                    : renderBackCard(true)}
                </div>
              ))}
            </div>
          </PrintPortal>

          <button
            type="button"
            onClick={() => exportCardPng('front')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Front PNG</span>
          </button>

          <button
            type="button"
            onClick={() => exportCardPng('back')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Back PNG</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Card Details (3.5" × 2")
          </h2>

          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(CARD_THEMES) as CardTheme[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setThemeId(id)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  themeId === id
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {CARD_THEMES[id].label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Company / Shop Name"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Full Name"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Job Title"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="text"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="Website URL"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Back Tagline"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />

          <div className="flex items-center gap-3 pt-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Back QR Code:
            </span>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={qrMode === 'vcard'}
                onChange={() => setQrMode('vcard')}
              />
              <span>vCard Contact</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={qrMode === 'url'}
                onChange={() => setQrMode('url')}
              />
              <span>Website URL</span>
            </label>
          </div>
        </div>

        <div className="space-y-5 rounded-2xl border border-slate-200 bg-slate-100 p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Front Side Preview (3.5" × 2")
            </p>
            {renderFrontCard(false)}
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Back Side Preview (with Live QR)
            </p>
            {renderBackCard(false)}
          </div>
        </div>
      </div>
    </div>
  );
}
