import { useEffect, useState } from 'react';
import { Award, Download, RefreshCw } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { useShop } from '../../context/ShopContext';
import { canvasToBlob, canvasesToA4Pdf, triggerDownload } from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

type CertTemplate = 'achievement' | 'completion' | 'appreciation';
type BorderStyle = 'classic-gold' | 'royal-navy' | 'modern-emerald';

const TEMPLATE_PRESETS: Record<
  CertTemplate,
  { heading: string; subtitle: string; bodyPrefix: string }
> = {
  achievement: {
    heading: 'CERTIFICATE OF ACHIEVEMENT',
    subtitle: 'THIS CERTIFICATE IS PROUDLY PRESENTED TO',
    bodyPrefix:
      'In recognition of outstanding performance, dedication, and excellence in',
  },
  completion: {
    heading: 'CERTIFICATE OF COMPLETION',
    subtitle: 'THIS CERTIFIES THAT',
    bodyPrefix: 'Has successfully completed all required coursework and training in',
  },
  appreciation: {
    heading: 'CERTIFICATE OF APPRECIATION',
    subtitle: 'PRESENTED WITH GRATITUDE TO',
    bodyPrefix:
      'In sincere appreciation of valuable contributions, leadership, and support in',
  },
};

const BORDER_THEMES: Record<
  BorderStyle,
  { primary: string; secondary: string; bg: string; label: string }
> = {
  'classic-gold': {
    primary: '#b45309',
    secondary: '#fde68a',
    bg: '#fffdf7',
    label: 'Classic Gold',
  },
  'royal-navy': {
    primary: '#1e3a8a',
    secondary: '#bfdbfe',
    bg: '#ffffff',
    label: 'Royal Navy',
  },
  'modern-emerald': {
    primary: '#065f46',
    secondary: '#a7f3d0',
    bg: '#f8fffc',
    label: 'Modern Emerald',
  },
};

export default function CertificateMakerTool() {
  const { branding, hydrated } = useShop();

  const [template, setTemplate] = useState<CertTemplate>('completion');
  const [borderStyle, setBorderStyle] = useState<BorderStyle>('classic-gold');
  const [orgName, setOrgName] = useState(branding.shopName);
  const [recipientName, setRecipientName] = useState('Md. Rakibul Islam');
  const [courseOrReason, setCourseOrReason] = useState(
    'Full-Stack Web Development & Digital Studio Operations',
  );
  const [issueDate, setIssueDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [sealText, setSealText] = useState('OFFICIAL SEAL');
  const [sig1Name, setSig1Name] = useState(branding.ownerName || 'Director');
  const [sig1Title, setSig1Title] = useState('Program Director');
  const [sig2Name, setSig2Name] = useState('Lead Instructor');
  const [sig2Title, setSig2Title] = useState('Academic Coordinator');
  const [exporting, setExporting] = useState(false);

  const syncFromBranding = () => {
    setOrgName(branding.shopName);
    if (branding.ownerName) setSig1Name(branding.ownerName);
  };

  useEffect(() => {
    if (hydrated) syncFromBranding();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, branding]);

  usePrivacyWipe(() => {
    setRecipientName('');
    setCourseOrReason('');
  });

  const preset = TEMPLATE_PRESETS[template];
  const theme = BORDER_THEMES[borderStyle];

  const renderCertificateToCanvas = (): HTMLCanvasElement => {
    const W = 1754;
    const H = 1240;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    // Outer & inner decorative borders
    ctx.strokeStyle = theme.primary;
    ctx.lineWidth = 18;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    ctx.strokeStyle = theme.secondary;
    ctx.lineWidth = 6;
    ctx.strokeRect(68, 68, W - 136, H - 136);

    ctx.strokeStyle = theme.primary;
    ctx.lineWidth = 2;
    ctx.strokeRect(82, 82, W - 164, H - 164);

    ctx.textAlign = 'center';

    // Org name
    ctx.fillStyle = theme.primary;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText((orgName || 'Organization Name').toUpperCase(), W / 2, 165);

    // Heading
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 62px Georgia, serif';
    ctx.fillText(preset.heading, W / 2, 275);

    // Subtitle
    ctx.fillStyle = '#475569';
    ctx.font = '600 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText(preset.subtitle, W / 2, 365);

    // Recipient
    ctx.fillStyle = theme.primary;
    ctx.font = 'italic bold 76px Georgia, serif';
    ctx.fillText(recipientName || 'Recipient Name', W / 2, 485);

    // Divider under name
    ctx.strokeStyle = theme.secondary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 360, 520);
    ctx.lineTo(W / 2 + 360, 520);
    ctx.stroke();

    // Body text
    ctx.fillStyle = '#334155';
    ctx.font = '28px "Segoe UI", Arial, sans-serif';
    ctx.fillText(preset.bodyPrefix, W / 2, 595);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText(courseOrReason || 'Program / Achievement Title', W / 2, 660);

    ctx.fillStyle = '#475569';
    ctx.font = '24px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Awarded on ${issueDate}`, W / 2, 740);

    // Gold/Theme Seal Badge
    const sealX = W / 2;
    const sealY = 960;
    ctx.beginPath();
    ctx.arc(sealX, sealY, 82, 0, Math.PI * 2);
    ctx.fillStyle = theme.secondary;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = theme.primary;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sealX, sealY, 68, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = theme.primary;
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText(sealText.slice(0, 16).toUpperCase(), sealX, sealY + 6);

    // Dual Signatures
    const drawSig = (cx: number, name: string, title: string) => {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 180, 960);
      ctx.lineTo(cx + 180, 960);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText(name || 'Signature', cx, 1005);

      ctx.fillStyle = '#64748b';
      ctx.font = '20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(title, cx, 1040);
    };

    drawSig(370, sig1Name, sig1Title);
    drawSig(W - 370, sig2Name, sig2Title);

    return canvas;
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const canvas = renderCertificateToCanvas();
      const blob = await canvasToBlob(canvas, 'image/png');
      triggerDownload(blob, `certificate-${recipientName || 'award'}.png`, 'image/png');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const canvas = renderCertificateToCanvas();
      const pdfBytes = await canvasesToA4Pdf([canvas], { landscape: true });
      triggerDownload(pdfBytes, `certificate-${recipientName || 'award'}.pdf`);
    } finally {
      setExporting(false);
    }
  };

  const renderPreviewCard = (forPrint = false) => (
    <div
      style={{
        backgroundColor: theme.bg,
        borderColor: theme.primary,
      }}
      className={`relative flex flex-col items-center justify-between border-[10px] p-8 text-center text-slate-900 ${
        forPrint
          ? 'h-[210mm] w-[297mm]'
          : 'mx-auto aspect-[297/210] w-full max-w-4xl rounded-lg shadow-lg'
      }`}
    >
      <div
        className="flex h-full w-full flex-col items-center justify-between border-2 p-6"
        style={{ borderColor: theme.primary }}
      >
        <div>
          <p
            className="text-xs font-bold uppercase tracking-[0.25em]"
            style={{ color: theme.primary }}
          >
            {orgName || 'Organization Name'}
          </p>
          <h1 className="mt-3 font-serif text-2xl font-extrabold tracking-wide text-slate-900 sm:text-3xl">
            {preset.heading}
          </h1>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            {preset.subtitle}
          </p>
          <p
            className="mt-2 font-serif text-3xl font-bold italic sm:text-4xl"
            style={{ color: theme.primary }}
          >
            {recipientName || 'Recipient Name'}
          </p>
          <div
            className="mx-auto mt-2 h-0.5 w-64"
            style={{ backgroundColor: theme.secondary }}
          />
          <p className="mt-4 text-xs text-slate-600 sm:text-sm">
            {preset.bodyPrefix}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">
            {courseOrReason || 'Program / Achievement Title'}
          </p>
          <p className="mt-2 text-xs text-slate-500">Awarded on {issueDate}</p>
        </div>

        <div className="mt-6 grid w-full grid-cols-3 items-end gap-4 px-4">
          <div>
            <div className="mx-auto w-40 border-b border-slate-400 pb-1 font-serif text-sm font-bold text-slate-900">
              {sig1Name}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{sig1Title}</p>
          </div>

          <div className="flex justify-center">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full border-4 p-2 text-center text-[10px] font-extrabold uppercase leading-tight"
              style={{
                backgroundColor: theme.secondary,
                borderColor: theme.primary,
                color: theme.primary,
              }}
            >
              {sealText}
            </div>
          </div>

          <div>
            <div className="mx-auto w-40 border-b border-slate-400 pb-1 font-serif text-sm font-bold text-slate-900">
              {sig2Name}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{sig2Title}</p>
          </div>
        </div>
      </div>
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
          <span>Sync Organization from Shop Profile</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <PrintPortal paperSize="A4-landscape" triggerLabel="Print A4 Landscape">
            {renderPreviewCard(true)}
          </PrintPortal>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <Download className="h-4 w-4" />
            <span>PNG</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Award className="h-4 w-4" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Certificate Settings
          </h2>

          <div className="grid grid-cols-3 gap-2">
            {(['achievement', 'completion', 'appreciation'] as const).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTemplate(t)}
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold capitalize ${
                    template === t
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {t}
                </button>
              ),
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(BORDER_THEMES) as BorderStyle[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBorderStyle(b)}
                className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold ${
                  borderStyle === b
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {BORDER_THEMES[b].label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Issuing Organization / Academy"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Recipient Full Name"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <textarea
              rows={2}
              value={courseOrReason}
              onChange={(e) => setCourseOrReason(e.target.value)}
              placeholder="Course / Event / Achievement"
              className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={sealText}
                onChange={(e) => setSealText(e.target.value)}
                placeholder="Seal Label"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <input
                type="text"
                value={sig1Name}
                onChange={(e) => setSig1Name(e.target.value)}
                placeholder="Left Signer Name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={sig1Title}
                onChange={(e) => setSig1Title(e.target.value)}
                placeholder="Left Signer Title"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={sig2Name}
                onChange={(e) => setSig2Name(e.target.value)}
                placeholder="Right Signer Name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={sig2Title}
                onChange={(e) => setSig2Title(e.target.value)}
                placeholder="Right Signer Title"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-4 xl:col-span-8 dark:border-slate-800 dark:bg-slate-950">
          {renderPreviewCard(false)}
        </div>
      </div>
    </div>
  );
}
