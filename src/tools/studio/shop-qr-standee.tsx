import { useEffect, useMemo, useState } from 'react';
import { Download, QrCode, Wifi } from 'lucide-react';
import QRCode from 'qrcode';
import { PrintPortal } from '../../components/PrintPortal';
import { useShop } from '../../context/ShopContext';
import { canvasToBlob, downloadBlob } from '../image/image-utils';

type StandeeMode = 'payment' | 'wifi';
type PaymentWallet = 'bKash' | 'Nagad' | 'Rocket';

const WALLET_STYLES: Record<PaymentWallet, { primary: string; light: string; accent: string }> = {
  bKash: { primary: '#e2136e', light: '#fdf2f8', accent: '#9d174d' },
  Nagad: { primary: '#f66213', light: '#fff7ed', accent: '#9a3412' },
  Rocket: { primary: '#8c3494', light: '#faf5ff', accent: '#581c87' },
};

export default function ShopQrStandee() {
  const { branding } = useShop();

  const [mode, setMode] = useState<StandeeMode>('payment');
  const [paperSize, setPaperSize] = useState<'A4' | '5R'>('5R');

  // Payment fields
  const [wallet, setWallet] = useState<PaymentWallet>('bKash');
  const [accountType, setAccountType] = useState<'Personal' | 'Merchant' | 'Agent'>('Personal');
  const [walletNumber, setWalletNumber] = useState<string>('');
  const [payHeadline, setPayHeadline] = useState<string>('Scan to Pay');

  // Wi-Fi fields
  const [wifiSsid, setWifiSsid] = useState<string>('Shop_Guest_WiFi');
  const [wifiPassword, setWifiPassword] = useState<string>('');
  const [wifiSecurity, setWifiSecurity] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState<boolean>(false);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Auto-fill from Shop Branding when wallet changes
  useEffect(() => {
    if (wallet === 'bKash') {
      setWalletNumber(branding.bkashNumber || branding.phone || '01700000000');
    } else if (wallet === 'Nagad') {
      setWalletNumber(branding.nagadNumber || branding.phone || '01700000000');
    } else {
      setWalletNumber(branding.rocketNumber || branding.phone || '01700000000');
    }
  }, [wallet, branding.bkashNumber, branding.nagadNumber, branding.rocketNumber, branding.phone]);

  const qrPayload = useMemo(() => {
    if (mode === 'wifi') {
      const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
      return `WIFI:T:${wifiSecurity};S:${esc(wifiSsid)};P:${wifiSecurity === 'nopass' ? '' : esc(wifiPassword)};H:${wifiHidden};;`;
    }
    return `${wallet.toUpperCase()} ${accountType.toUpperCase()}: ${walletNumber} | ${branding.shopName}`;
  }, [mode, wifiSecurity, wifiSsid, wifiPassword, wifiHidden, wallet, accountType, walletNumber, branding.shopName]);

  const activeTheme =
    mode === 'payment'
      ? WALLET_STYLES[wallet]
      : { primary: '#2563eb', light: '#eff6ff', accent: '#1e40af' };

  useEffect(() => {
    QRCode.toDataURL(qrPayload, {
      width: 420,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [qrPayload]);

  const handleDownloadPng = async () => {
    const w = 1200;
    const h = 1680;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background & top banner
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = activeTheme.primary;
    ctx.fillRect(0, 0, w, 310);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(branding.shopName || 'Tech With Ibrahim Studio', w / 2, 120);

    ctx.font = '600 34px sans-serif';
    ctx.fillText(
      mode === 'payment'
        ? `${wallet} (${accountType}) Counter Payment`
        : 'Customer Free Wi-Fi Auto-Connect',
      w / 2,
      195,
    );

    ctx.font = '26px sans-serif';
    ctx.globalAlpha = 0.9;
    ctx.fillText(branding.address || '', w / 2, 255);
    ctx.globalAlpha = 1;

    // QR frame
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, qrPayload, { width: 640, margin: 2 });

    ctx.fillStyle = activeTheme.light;
    ctx.fillRect(190, 390, 820, 820);
    ctx.strokeStyle = activeTheme.primary;
    ctx.lineWidth = 8;
    ctx.strokeRect(190, 390, 820, 820);
    ctx.drawImage(qrCanvas, 280, 480, 640, 640);

    // Bottom info
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(
      mode === 'payment' ? payHeadline : `Network: ${wifiSsid}`,
      w / 2,
      1310,
    );

    ctx.fillStyle = activeTheme.accent;
    ctx.font = 'bold 56px monospace';
    ctx.fillText(
      mode === 'payment'
        ? walletNumber
        : wifiSecurity === 'nopass'
          ? 'Open Wi-Fi (No Password)'
          : `Pass: ${wifiPassword || '••••••••'}`,
      w / 2,
      1400,
    );

    ctx.fillStyle = '#475569';
    ctx.font = '28px sans-serif';
    ctx.fillText(
      mode === 'payment'
        ? 'Point your mobile wallet app or camera to verify number'
        : 'Open phone camera and scan QR to join Wi-Fi automatically',
      w / 2,
      1490,
    );

    ctx.fillStyle = activeTheme.primary;
    ctx.fillRect(0, h - 70, w, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 26px sans-serif';
    ctx.fillText(`Helpline: ${branding.phone || ''}`, w / 2, h - 25);

    const blob = await canvasToBlob(canvas, 'image/png');
    downloadBlob(blob, `shop-standee-${mode}-${paperSize.toLowerCase()}.png`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Configuration */}
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            1. Standee Type & Paper Size
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('payment')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                mode === 'payment'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <QrCode className="h-4 w-4" />
              <span>Payment QR</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('wifi')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                mode === 'wifi'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Wifi className="h-4 w-4" />
              <span>Customer Wi-Fi QR</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['5R', 'A4'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setPaperSize(sz)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  paperSize === sz
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {sz === '5R' ? '5R Counter Stand (5×7")' : 'A4 Poster (210×297mm)'}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            2. {mode === 'payment' ? 'Mobile Wallet Details' : 'Wi-Fi Network Details'}
          </h2>

          {mode === 'payment' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {(['bKash', 'Nagad', 'Rocket'] as PaymentWallet[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWallet(w)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      wallet === w
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Account Type
                <select
                  value={accountType}
                  onChange={(e) =>
                    setAccountType(e.target.value as 'Personal' | 'Merchant' | 'Agent')
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="Personal">Personal (Send Money)</option>
                  <option value="Merchant">Merchant (Payment)</option>
                  <option value="Agent">Agent (Cash Out)</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Account Number (auto-filled from Shop Profile)
                <input
                  type="text"
                  value={walletNumber}
                  onChange={(e) => setWalletNumber(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Poster Headline
                <input
                  type="text"
                  value={payHeadline}
                  onChange={(e) => setPayHeadline(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Wi-Fi Network Name (SSID)
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Security Type
                <select
                  value={wifiSecurity}
                  onChange={(e) => setWifiSecurity(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">Open (No Password)</option>
                </select>
              </label>

              {wifiSecurity !== 'nopass' ? (
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Wi-Fi Password
                  <input
                    type="text"
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                    placeholder="Enter Wi-Fi password..."
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              ) : null}

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={wifiHidden}
                  onChange={(e) => setWifiHidden(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span>Hidden SSID network</span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Right Standee Preview & Print */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Counter Standee Preview ({paperSize})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-4 w-4" />
                <span>Download PNG</span>
              </button>

              <PrintPortal paperSize={paperSize} triggerLabel={`Print ${paperSize} Standee`}>
                <div
                  style={{
                    width: paperSize === '5R' ? '127mm' : '210mm',
                    height: paperSize === '5R' ? '177.8mm' : '297mm',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontFamily: 'sans-serif',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      background: activeTheme.primary,
                      color: '#ffffff',
                      padding: paperSize === '5R' ? '10mm' : '16mm',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: paperSize === '5R' ? '18pt' : '26pt', fontWeight: 800 }}>
                      {branding.shopName}
                    </div>
                    <div style={{ fontSize: paperSize === '5R' ? '11pt' : '15pt', marginTop: '4px' }}>
                      {mode === 'payment'
                        ? `${wallet} (${accountType}) Payment`
                        : 'Free Customer Wi-Fi Auto-Connect'}
                    </div>
                    <div style={{ fontSize: '9pt', opacity: 0.9, marginTop: '4px' }}>
                      {branding.address}
                    </div>
                  </div>

                  <div style={{ textAlign: 'center', padding: '10mm' }}>
                    <div
                      style={{
                        display: 'inline-block',
                        padding: '6mm',
                        background: activeTheme.light,
                        border: `3px solid ${activeTheme.primary}`,
                        borderRadius: '14px',
                      }}
                    >
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt="Standee QR"
                          style={{
                            width: paperSize === '5R' ? '64mm' : '98mm',
                            height: paperSize === '5R' ? '64mm' : '98mm',
                            display: 'block',
                          }}
                        />
                      ) : null}
                    </div>

                    <div style={{ fontSize: paperSize === '5R' ? '15pt' : '22pt', fontWeight: 700, marginTop: '6mm' }}>
                      {mode === 'payment' ? payHeadline : `Wi-Fi: ${wifiSsid}`}
                    </div>
                    <div
                      style={{
                        fontSize: paperSize === '5R' ? '17pt' : '24pt',
                        fontWeight: 800,
                        fontFamily: 'monospace',
                        color: activeTheme.accent,
                        marginTop: '2mm',
                      }}
                    >
                      {mode === 'payment'
                        ? walletNumber
                        : wifiSecurity === 'nopass'
                          ? 'No Password Required'
                          : `Password: ${wifiPassword || '••••••••'}`}
                    </div>
                  </div>

                  <div
                    style={{
                      background: activeTheme.primary,
                      color: '#ffffff',
                      padding: '4mm',
                      textAlign: 'center',
                      fontSize: '10pt',
                      fontWeight: 600,
                    }}
                  >
                    Helpline: {branding.phone}
                  </div>
                </div>
              </PrintPortal>
            </div>
          </div>

          {/* Interactive On-Screen Standee Card */}
          <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 dark:border-slate-800 dark:bg-slate-950">
            <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-lg">
              <div
                className="px-5 py-5 text-center text-white"
                style={{ backgroundColor: activeTheme.primary }}
              >
                <p className="text-lg font-extrabold">{branding.shopName}</p>
                <p className="mt-1 text-xs font-semibold opacity-95">
                  {mode === 'payment'
                    ? `${wallet} (${accountType}) Counter Payment`
                    : 'Customer Wi-Fi Auto-Connect'}
                </p>
                <p className="mt-0.5 text-[11px] opacity-85">{branding.address}</p>
              </div>

              <div className="flex flex-col items-center px-6 py-6 text-center">
                <div
                  className="rounded-2xl border-4 p-3"
                  style={{
                    borderColor: activeTheme.primary,
                    backgroundColor: activeTheme.light,
                  }}
                >
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="QR Standee" className="h-48 w-48 rounded-lg" />
                  ) : null}
                </div>

                <p className="mt-4 text-base font-bold text-slate-900">
                  {mode === 'payment' ? payHeadline : `Network: ${wifiSsid}`}
                </p>
                <p
                  className="mt-1 font-mono text-lg font-extrabold"
                  style={{ color: activeTheme.accent }}
                >
                  {mode === 'payment'
                    ? walletNumber
                    : wifiSecurity === 'nopass'
                      ? 'Open Wi-Fi'
                      : `Pass: ${wifiPassword || '••••••••'}`}
                </p>
                <p className="mt-2 text-[11px] text-slate-500">
                  {mode === 'payment'
                    ? 'Scan QR or confirm account number before sending'
                    : 'Open phone camera & scan to connect automatically'}
                </p>
              </div>

              <div
                className="px-4 py-2.5 text-center text-xs font-semibold text-white"
                style={{ backgroundColor: activeTheme.primary }}
              >
                Helpline: {branding.phone}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
