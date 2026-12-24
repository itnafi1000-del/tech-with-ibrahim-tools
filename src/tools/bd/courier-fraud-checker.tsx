import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Phone,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Truck,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrintPortal } from '../../components/PrintPortal';
import { useNetwork } from '../../context/NetworkContext';
import { useShop } from '../../context/ShopContext';
import type { ApiErrorResponse, CourierCheckResponse } from '../../types/api';

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizeLocalPhone(raw: string): string {
  const digits = raw.replace(/[\s\-().+]/g, '');
  if (digits.startsWith('880') && digits.length === 13) return '0' + digits.slice(3);
  if (digits.startsWith('88') && digits.length === 13) return digits.slice(2);
  if (!digits.startsWith('0') && digits.length === 10 && digits.startsWith('1')) return '0' + digits;
  return digits;
}

function detectLocalOperator(phone: string): string {
  if (!BD_PHONE_REGEX.test(phone)) return 'Invalid / Incomplete';
  const prefix = phone.slice(0, 3);
  if (prefix === '017' || prefix === '013') return 'Grameenphone';
  if (prefix === '019' || prefix === '014') return 'Banglalink';
  if (prefix === '018') return 'Robi';
  if (prefix === '016') return 'Airtel';
  if (prefix === '015') return 'Teletalk';
  return 'Unknown';
}

export default function CourierFraudCheckerTool() {
  const { isOnline } = useNetwork();
  const { courierTokens, branding } = useShop();

  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CourierCheckResponse | null>(null);

  const normalized = useMemo(() => normalizeLocalPhone(phone), [phone]);
  const liveOperator = useMemo(() => detectLocalOperator(normalized), [normalized]);
  const isValidPhone = BD_PHONE_REGEX.test(normalized);

  const configuredTokenCount = [
    courierTokens.pathaoToken,
    courierTokens.steadfastApiKey && courierTokens.steadfastSecretKey,
    courierTokens.redxToken,
  ].filter(Boolean).length;

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) return;
    setError(null);

    if (!isValidPhone) {
      setError('Enter a valid 11-digit Bangladesh mobile number (e.g., 017XXXXXXXX).');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/courier-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalized,
          tokens: courierTokens,
        }),
      });
      const data = (await res.json()) as CourierCheckResponse | ApiErrorResponse;
      if (!res.ok || !data.ok) {
        setError(!data.ok ? data.error : `Request failed with HTTP ${res.status}`);
        setResult(null);
      } else {
        setResult(data);
      }
    } catch {
      setError('Network error reaching /api/courier-check. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const verdictLabel = (verdict: CourierCheckResponse['summary']['riskVerdict']) => {
    switch (verdict) {
      case 'low':
        return { text: 'Low Risk', style: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' };
      case 'medium':
        return { text: 'Medium Risk', style: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300' };
      case 'high':
        return { text: 'High Risk', style: 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300' };
      default:
        return { text: 'Unknown / Unverified', style: 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300' };
    }
  };

  return (
    <div className="space-y-5">
      {!isOnline ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Internet Required for Courier Check</p>
            <p className="text-xs opacity-90">
              Live Pathao, Steadfast, and RedX checks require an active internet connection.
            </p>
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <form onSubmit={(e) => void handleCheck(e)} className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1 space-y-1.5">
              <label
                htmlFor="bd-courier-phone"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Bangladesh Customer Mobile Number (11 Digits)
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="bd-courier-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX or +88017XXXXXXXX"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!isOnline || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>{loading ? 'Checking Couriers...' : 'Check Fraud Risk'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Detected Operator:{' '}
                <strong className={isValidPhone ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}>
                  {liveOperator}
                </strong>
              </span>
              <span>
                Configured Merchant Tokens:{' '}
                <strong className="text-slate-700 dark:text-slate-200">{configuredTokenCount}/3</strong>
              </span>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Configure Courier Tokens in Shop Settings</span>
            </Link>
          </div>
        </form>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : null}
      </div>

      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono text-base font-bold text-slate-900 dark:text-white">
                      {result.normalizedPhone}
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {result.operator}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                        result.mode === 'live'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : result.mode === 'partial'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      Mode: {result.mode}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {result.notice}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(() => {
                  const badge = verdictLabel(result.summary.riskVerdict);
                  return (
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${badge.style}`}>
                      {result.summary.riskVerdict === 'low' ? (
                        <ShieldCheck className="h-4 w-4" />
                      ) : result.summary.riskVerdict === 'high' ? (
                        <ShieldAlert className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                      <span>Verdict: {badge.text}</span>
                    </span>
                  );
                })()}

                <PrintPortal paperSize="A4" triggerLabel="Print Report">
                  <div className="p-8 font-sans text-slate-900">
                    <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
                      <div>
                        <h1 className="text-xl font-bold">{branding.shopName}</h1>
                        <p className="text-xs text-slate-600">{branding.address} • {branding.phone}</p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-bold uppercase">Courier Fraud Verification Report</p>
                        <p>Generated: {new Date().toLocaleString()}</p>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-slate-300 p-4 text-sm">
                      <div><span className="font-semibold">Phone:</span> {result.normalizedPhone}</div>
                      <div><span className="font-semibold">Operator:</span> {result.operator}</div>
                      <div><span className="font-semibold">Check Mode:</span> {result.mode.toUpperCase()}</div>
                      <div><span className="font-semibold">Risk Verdict:</span> {verdictLabel(result.summary.riskVerdict).text}</div>
                      <div><span className="font-semibold">Total Parcels:</span> {result.summary.totalParcels}</div>
                      <div><span className="font-semibold">Success Rate:</span> {result.summary.successRate}%</div>
                    </div>

                    <table className="mt-6 w-full border-collapse border border-slate-300 text-sm">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-300 px-3 py-2 text-left">Courier</th>
                          <th className="border border-slate-300 px-3 py-2 text-left">Source</th>
                          <th className="border border-slate-300 px-3 py-2 text-right">Total</th>
                          <th className="border border-slate-300 px-3 py-2 text-right">Delivered</th>
                          <th className="border border-slate-300 px-3 py-2 text-right">Cancelled</th>
                          <th className="border border-slate-300 px-3 py-2 text-left">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.couriers.map((c) => (
                          <tr key={c.name}>
                            <td className="border border-slate-300 px-3 py-2 font-semibold">{c.name}</td>
                            <td className="border border-slate-300 px-3 py-2 uppercase">{c.source}</td>
                            <td className="border border-slate-300 px-3 py-2 text-right">{c.total}</td>
                            <td className="border border-slate-300 px-3 py-2 text-right">{c.delivered}</td>
                            <td className="border border-slate-300 px-3 py-2 text-right">{c.cancelled}</td>
                            <td className="border border-slate-300 px-3 py-2">{c.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-6 text-xs text-slate-500">{branding.footerNote}</p>
                  </div>
                </PrintPortal>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Total Parcels</p>
                <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{result.summary.totalParcels}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Delivered</p>
                <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">{result.summary.delivered}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Cancelled / Returned</p>
                <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">{result.summary.cancelled}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Success Rate</p>
                <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">{result.summary.successRate}%</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {result.couriers.map((courier) => (
              <div
                key={courier.name}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{courier.name}</h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      courier.source === 'live'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : courier.source === 'error'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {courier.source === 'live' ? <CheckCircle2 className="h-3 w-3" /> : null}
                    {courier.source}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
                    <p className="text-[11px] text-slate-500">Total</p>
                    <p className="font-bold text-slate-900 dark:text-white">{courier.total}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
                    <p className="text-[11px] text-slate-500">Delivered</p>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">{courier.delivered}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
                    <p className="text-[11px] text-slate-500">Cancelled</p>
                    <p className="font-bold text-rose-600 dark:text-rose-400">{courier.cancelled}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{courier.status}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
