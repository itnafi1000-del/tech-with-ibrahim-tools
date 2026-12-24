import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Receipt,
  Save,
  Trash2,
} from 'lucide-react';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import { PrintPortal, type PaperSize } from '../../components/PrintPortal';
import { useShop } from '../../context/ShopContext';
import { loadCashLedger, saveCashLedger, usePrivacyWipe } from '../../lib/storage';
import type { CashMemoEntry } from '../../types/shop';
import { downloadBlob } from '../image/image-utils';

interface LineItem {
  id: string;
  label: string;
  qty: number;
  unitPrice: number;
}

const SERVICE_PRESETS: Array<{ label: string; unitPrice: number }> = [
  { label: 'Photocopy (B&W)', unitPrice: 3 },
  { label: 'Color Print (A4)', unitPrice: 15 },
  { label: 'Passport Photo (4 pcs)', unitPrice: 60 },
  { label: 'Online Job Apply', unitPrice: 150 },
  { label: 'CV / Resume Typing', unitPrice: 100 },
  { label: 'Laminating (A4/ID)', unitPrice: 30 },
  { label: 'Document Scan', unitPrice: 20 },
];

function createMemoNumber(): string {
  const now = new Date();
  const ymd = `${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rnd = Math.floor(100 + Math.random() * 900);
  return `CM-${ymd}-${rnd}`;
}

export default function ShopCashMemo() {
  const { branding } = useShop();

  const [memoNumber, setMemoNumber] = useState<string>(() => createMemoNumber());
  const [customerName, setCustomerName] = useState<string>('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [items, setItems] = useState<LineItem[]>([
    { id: '1', label: 'Photocopy (B&W)', qty: 2, unitPrice: 3 },
  ]);
  const [discount, setDiscount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(6);
  const [paymentMethod, setPaymentMethod] = useState<CashMemoEntry['paymentMethod']>('cash');
  const [paperSize, setPaperSize] = useState<'A4' | '80mm' | '58mm'>('80mm');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const [ledger, setLedger] = useState<CashMemoEntry[]>([]);
  const [ledgerSearch, setLedgerSearch] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadCashLedger().then((entries) => {
      if (active) setLedger(entries);
    });
    return () => {
      active = false;
    };
  }, []);

  // Alt+W clears current customer draft ONLY — NEVER deletes the Shop Cash Ledger
  const resetDraft = useCallback(() => {
    setMemoNumber(createMemoNumber());
    setCustomerName('Walk-in Customer');
    setCustomerPhone('');
    setItems([{ id: String(Date.now()), label: 'Photocopy (B&W)', qty: 1, unitPrice: 3 }]);
    setDiscount(0);
    setPaidAmount(3);
    setStatusMsg(null);
  }, []);

  usePrivacyWipe(resetDraft);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
    [items],
  );
  const totalAmount = Math.max(0, subtotal - discount);
  const dueAmount = Math.max(0, totalAmount - paidAmount);

  useEffect(() => {
    const payNumber = branding.bkashNumber || branding.nagadNumber || branding.phone;
    const qrPayload = payNumber
      ? `PAY:${payNumber}|SHOP:${branding.shopName}|MEMO:${memoNumber}|AMT:${totalAmount}`
      : `MEMO:${memoNumber}|SHOP:${branding.shopName}|AMT:${totalAmount}`;
    QRCode.toDataURL(qrPayload, { width: 160, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [branding.bkashNumber, branding.nagadNumber, branding.phone, branding.shopName, memoNumber, totalAmount]);

  const addPreset = (preset: { label: string; unitPrice: number }) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.label === preset.label);
      const next = existing
        ? prev.map((i) => (i.id === existing.id ? { ...i, qty: i.qty + 1 } : i))
        : [
            ...prev,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              label: preset.label,
              qty: 1,
              unitPrice: preset.unitPrice,
            },
          ];
      const newTotal = Math.max(
        0,
        next.reduce((s, x) => s + x.qty * x.unitPrice, 0) - discount,
      );
      setPaidAmount(newTotal);
      return next;
    });
  };

  const addCustomRow = () => {
    setItems((prev) => [
      ...prev,
      { id: `${Date.now()}`, label: 'Custom Service', qty: 1, unitPrice: 50 },
    ]);
  };

  const updateItem = (id: string, patch: Partial<LineItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSaveToLedger = async () => {
    if (items.length === 0) return;
    const entry: CashMemoEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      memoNumber,
      createdAt: new Date().toISOString(),
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: customerPhone.trim() || undefined,
      items: items.map(({ label, qty, unitPrice }) => ({ label, qty, unitPrice })),
      discount,
      paidAmount,
      totalAmount,
      dueAmount,
      paymentMethod: dueAmount > 0 && paidAmount === 0 ? 'due' : paymentMethod,
    };
    const next = [entry, ...ledger];
    setLedger(next);
    await saveCashLedger(next);
    setStatusMsg(`Saved memo ${memoNumber} (BDT ${totalAmount}) to IndexedDB Cash Ledger.`);
    setMemoNumber(createMemoNumber());
  };

  const handleSettleDue = async (id: string) => {
    const next = ledger.map((e) =>
      e.id === id ? { ...e, paidAmount: e.totalAmount, dueAmount: 0, paymentMethod: 'cash' as const } : e,
    );
    setLedger(next);
    await saveCashLedger(next);
  };

  const handleDeleteEntry = async (id: string) => {
    const next = ledger.filter((e) => e.id !== id);
    setLedger(next);
    await saveCashLedger(next);
  };

  const handleExportJson = () => {
    downloadBlob(
      new Blob([JSON.stringify(ledger, null, 2)], { type: 'application/json' }),
      `shop-cash-ledger-${new Date().toISOString().slice(0, 10)}.json`,
    );
  };

  const handleExportXlsx = () => {
    const rows = ledger.map((e) => ({
      MemoNo: e.memoNumber,
      Date: new Date(e.createdAt).toLocaleString(),
      Customer: e.customerName,
      Phone: e.customerPhone || '',
      Items: e.items.map((i) => `${i.label} (${i.qty}x${i.unitPrice})`).join('; '),
      Discount: e.discount,
      Total: e.totalAmount,
      Paid: e.paidAmount,
      Due: e.dueAmount,
      Method: e.paymentMethod.toUpperCase(),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'CashLedger');
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    downloadBlob(
      new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `shop-cash-ledger-${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
  };

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const stats = useMemo(() => {
    let todayCollected = 0;
    let totalCollected = 0;
    let totalDue = 0;
    for (const e of ledger) {
      totalCollected += e.paidAmount;
      totalDue += e.dueAmount;
      if (e.createdAt.startsWith(todayPrefix)) {
        todayCollected += e.paidAmount;
      }
    }
    return { todayCollected, totalCollected, totalDue };
  }, [ledger, todayPrefix]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return ledger;
    return ledger.filter(
      (e) =>
        e.memoNumber.toLowerCase().includes(q) ||
        e.customerName.toLowerCase().includes(q) ||
        (e.customerPhone ?? '').includes(q),
    );
  }, [ledger, ledgerSearch]);

  const portalSize: PaperSize = paperSize;

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Today's Income</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            ৳{stats.todayCollected.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Collected</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            ৳{stats.totalCollected.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Customer Due (Baki)</p>
          <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            ৳{stats.totalDue.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved Memos</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {ledger.length}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Builder */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Receipt className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>1. One-Click Counter Service Presets</span>
            </h2>

            <div className="flex flex-wrap gap-2">
              {SERVICE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => addPreset(p)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{p.label}</span>
                  <span className="opacity-75">৳{p.unitPrice}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={addCustomRow}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" /> Custom Line
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Memo Number
                <input
                  type="text"
                  value={memoNumber}
                  onChange={(e) => setMemoNumber(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Customer Name
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Customer Phone
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>

            {/* Line Items Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2">Service / Item</th>
                    <th className="w-20 px-2 py-2">Qty</th>
                    <th className="w-24 px-2 py-2">Rate (৳)</th>
                    <th className="w-24 px-3 py-2 text-right">Total</th>
                    <th className="w-10 px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) => updateItem(item.id, { label: e.target.value })}
                          className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 focus:border-slate-300 dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) =>
                            updateItem(item.id, { qty: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-16 rounded border border-slate-300 px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={0}
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateItem(item.id, {
                              unitPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 rounded border border-slate-300 px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900 dark:text-white">
                        ৳{item.qty * item.unitPrice}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Remove item"
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Discount (৳)
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Paid Amount (৳)
                <input
                  type="number"
                  min={0}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Payment Method
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as CashMemoEntry['paymentMethod'])
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="card">Card</option>
                  <option value="due">Customer Due</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Net Total: ৳{totalAmount}
                </span>
                {dueAmount > 0 ? (
                  <span className="ml-3 font-semibold text-rose-600 dark:text-rose-400">
                    Due: ৳{dueAmount}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleSaveToLedger}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save to Daily Ledger</span>
              </button>
            </div>

            {statusMsg ? (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                {statusMsg}
              </p>
            ) : null}
          </div>
        </div>

        {/* Right Receipt Preview & PrintPortal */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['80mm', '58mm', 'A4'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPaperSize(sz)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      paperSize === sz
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              <PrintPortal paperSize={portalSize} triggerLabel={`Print ${paperSize}`}>
                <div
                  style={{
                    width: paperSize === 'A4' ? '210mm' : paperSize,
                    padding: paperSize === 'A4' ? '16mm' : '4mm',
                    background: '#ffffff',
                    color: '#000000',
                    fontFamily: paperSize === 'A4' ? 'sans-serif' : 'monospace',
                    fontSize: paperSize === 'A4' ? '11pt' : paperSize === '58mm' ? '9px' : '11px',
                  }}
                >
                  <div style={{ textAlign: 'center', borderBottom: '1px dashed #333', paddingBottom: '6px' }}>
                    {branding.logoDataUrl ? (
                      <img
                        src={branding.logoDataUrl}
                        alt="Shop Logo"
                        style={{ maxHeight: '36px', margin: '0 auto 4px' }}
                      />
                    ) : null}
                    <div style={{ fontWeight: 700, fontSize: paperSize === 'A4' ? '16pt' : '13px' }}>
                      {branding.shopName}
                    </div>
                    <div>{branding.address}</div>
                    <div>Tel: {branding.phone}</div>
                  </div>

                  <div style={{ margin: '6px 0', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Memo: {memoNumber}</span>
                    <span>{new Date().toLocaleDateString()}</span>
                  </div>
                  <div style={{ marginBottom: '6px' }}>
                    Customer: {customerName} {customerPhone ? `(${customerPhone})` : ''}
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', borderTop: '1px dashed #333', borderBottom: '1px dashed #333' }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left', padding: '4px 0' }}>Item</th>
                        <th style={{ textAlign: 'center', padding: '4px 0' }}>Qty</th>
                        <th style={{ textAlign: 'right', padding: '4px 0' }}>Amt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((i) => (
                        <tr key={i.id}>
                          <td style={{ padding: '2px 0' }}>{i.label}</td>
                          <td style={{ textAlign: 'center', padding: '2px 0' }}>{i.qty}</td>
                          <td style={{ textAlign: 'right', padding: '2px 0' }}>{i.qty * i.unitPrice}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div style={{ marginTop: '6px', textAlign: 'right' }}>
                    {discount > 0 ? <div>Discount: -{discount}</div> : null}
                    <div style={{ fontWeight: 700 }}>Total: BDT {totalAmount}</div>
                    <div>Paid: BDT {paidAmount}</div>
                    {dueAmount > 0 ? <div style={{ fontWeight: 700 }}>Due: BDT {dueAmount}</div> : null}
                  </div>

                  {qrDataUrl ? (
                    <div style={{ textAlign: 'center', marginTop: '8px' }}>
                      <img src={qrDataUrl} alt="Payment QR" style={{ width: '88px', height: '88px', margin: '0 auto' }} />
                      {branding.bkashNumber || branding.nagadNumber ? (
                        <div style={{ fontSize: '9px', marginTop: '2px' }}>
                          {branding.bkashNumber ? `bKash: ${branding.bkashNumber} ` : ''}
                          {branding.nagadNumber ? `Nagad: ${branding.nagadNumber}` : ''}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div style={{ textAlign: 'center', marginTop: '8px', borderTop: '1px dashed #333', paddingTop: '6px', fontSize: '9px' }}>
                    {branding.footerNote || 'Thank you for visiting!'}
                  </div>
                </div>
              </PrintPortal>
            </div>

            {/* Visual On-Screen Receipt Card */}
            <div className="mx-auto max-w-xs rounded-xl border border-slate-300 bg-white p-4 font-mono text-xs text-slate-900 shadow-sm">
              <div className="border-b border-dashed border-slate-400 pb-2 text-center">
                <p className="text-sm font-bold">{branding.shopName}</p>
                <p className="text-[11px] text-slate-600">{branding.address}</p>
                <p className="text-[11px] text-slate-600">Tel: {branding.phone}</p>
              </div>
              <div className="my-2 flex justify-between text-[11px]">
                <span>{memoNumber}</span>
                <span>{new Date().toLocaleDateString()}</span>
              </div>
              <p className="mb-2 text-[11px]">
                Customer: {customerName} {customerPhone ? `(${customerPhone})` : ''}
              </p>
              <div className="border-y border-dashed border-slate-400 py-1.5 space-y-1">
                {items.map((i) => (
                  <div key={i.id} className="flex justify-between">
                    <span className="truncate pr-2">
                      {i.label} × {i.qty}
                    </span>
                    <span className="font-semibold">৳{i.qty * i.unitPrice}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 space-y-0.5 text-right">
                {discount > 0 ? <p>Discount: -৳{discount}</p> : null}
                <p className="text-sm font-bold">Total: ৳{totalAmount}</p>
                <p>Paid ({paymentMethod.toUpperCase()}): ৳{paidAmount}</p>
                {dueAmount > 0 ? <p className="font-bold text-rose-600">Due: ৳{dueAmount}</p> : null}
              </div>
              {qrDataUrl ? (
                <div className="mt-3 flex flex-col items-center">
                  <img src={qrDataUrl} alt="Payment QR" className="h-24 w-24" />
                  <span className="mt-1 text-[10px] text-slate-500">Scan to Pay / Verify</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Persistent IndexedDB Income & Due Ledger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Persistent Income & Customer Due Ledger (Preserved on Alt+W)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Stored locally in IndexedDB (twi:shop:cash-ledger).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={ledgerSearch}
              onChange={(e) => setLedgerSearch(e.target.value)}
              placeholder="Search memo or customer..."
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              disabled={ledger.length === 0}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> JSON
            </button>
            <button
              type="button"
              disabled={ledger.length === 0}
              onClick={handleExportXlsx}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export .xlsx
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <tr>
                <th className="py-2 pr-3">Memo #</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Items</th>
                <th className="py-2 pr-3">Total</th>
                <th className="py-2 pr-3">Paid</th>
                <th className="py-2 pr-3">Due</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLedger.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    No ledger entries yet. Save a memo above to track daily income & customer dues.
                  </td>
                </tr>
              ) : (
                filteredLedger.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-white">
                      {entry.memoNumber}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500 dark:text-slate-400">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800 dark:text-slate-200">
                      {entry.customerName}
                      {entry.customerPhone ? ` (${entry.customerPhone})` : ''}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">
                      {entry.items.map((i) => `${i.label}×${i.qty}`).join(', ')}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">৳{entry.totalAmount}</td>
                    <td className="py-2.5 pr-3 text-emerald-600 dark:text-emerald-400">
                      ৳{entry.paidAmount}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-rose-600 dark:text-rose-400">
                      {entry.dueAmount > 0 ? `৳${entry.dueAmount}` : 'Paid'}
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      {entry.dueAmount > 0 ? (
                        <button
                          type="button"
                          onClick={() => handleSettleDue(entry.id)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Settle
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="text-rose-500 hover:text-rose-700"
                        aria-label="Delete memo"
                      >
                        <Trash2 className="inline h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
