import { useEffect, useState } from 'react';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import { Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { useShop } from '../../context/ShopContext';
import { embedImageForPdf, triggerDownload } from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

interface InvoiceItem {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
}

type CurrencyCode = 'BDT' | 'USD' | 'EUR';

const CURRENCIES: Record<CurrencyCode, { symbol: string; pdfSymbol: string; label: string }> = {
  BDT: { symbol: '৳', pdfSymbol: 'BDT ', label: 'BDT (৳)' },
  USD: { symbol: '$', pdfSymbol: '$', label: 'USD ($)' },
  EUR: { symbol: '€', pdfSymbol: 'EUR ', label: 'EUR (€)' },
};

function sanitizeWinAnsi(text: string): string {
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

export default function InvoiceGeneratorTool() {
  const { branding, hydrated } = useShop();

  const [sellerName, setSellerName] = useState(branding.shopName);
  const [sellerAddress, setSellerAddress] = useState(branding.address);
  const [sellerPhone, setSellerPhone] = useState(branding.phone);
  const [sellerEmail, setSellerEmail] = useState(branding.email || '');
  const [sellerLogo, setSellerLogo] = useState(branding.logoDataUrl || '');
  const [paymentInfo, setPaymentInfo] = useState('');

  const [invoiceNumber, setInvoiceNumber] = useState(
    () => `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-01`,
  );
  const [issueDate, setIssueDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  );
  const [currency, setCurrency] = useState<CurrencyCode>('BDT');

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [notes, setNotes] = useState(
    branding.footerNote || 'Thank you for your business!',
  );
  const [taxPercent, setTaxPercent] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);

  const [items, setItems] = useState<InvoiceItem[]>([
    {
      id: 'item-1',
      description: 'Document Printing & Design Service',
      qty: 1,
      unitPrice: 500,
    },
  ]);
  const [exporting, setExporting] = useState(false);

  const syncFromBranding = () => {
    setSellerName(branding.shopName);
    setSellerAddress(branding.address);
    setSellerPhone(branding.phone);
    setSellerEmail(branding.email || '');
    setSellerLogo(branding.logoDataUrl || '');
    const walletParts = [
      branding.bkashNumber ? `bKash: ${branding.bkashNumber}` : null,
      branding.nagadNumber ? `Nagad: ${branding.nagadNumber}` : null,
    ].filter(Boolean);
    setPaymentInfo(walletParts.join(' | '));
    if (branding.footerNote) setNotes(branding.footerNote);
  };

  useEffect(() => {
    if (hydrated) {
      syncFromBranding();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, branding]);

  usePrivacyWipe(() => {
    setClientName('');
    setClientPhone('');
    setClientAddress('');
    setDiscountAmount(0);
    setTaxPercent(0);
    setItems([{ id: 'item-1', description: '', qty: 1, unitPrice: 0 }]);
  });

  const subtotal = items.reduce(
    (sum, i) => sum + Math.max(0, i.qty) * Math.max(0, i.unitPrice),
    0,
  );
  const taxValue = Math.max(0, (subtotal * taxPercent) / 100);
  const grandTotal = Math.max(0, subtotal + taxValue - Math.max(0, discountAmount));
  const cur = CURRENCIES[currency];

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const doc = await PDFDocument.create();
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const [pageW, pageH] = PageSizes.A4;
      const page = doc.addPage([pageW, pageH]);
      const margin = 44;
      const contentW = pageW - margin * 2;
      const accent = rgb(0.24, 0.25, 0.72);
      const dark = rgb(0.08, 0.1, 0.16);
      const muted = rgb(0.4, 0.45, 0.54);

      let topY = pageH - 46;

      if (sellerLogo) {
        try {
          const res = await fetch(sellerLogo);
          const blob = await res.blob();
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const img = await embedImageForPdf(doc, bytes, blob.type || 'image/png');
          page.drawImage(img, {
            x: margin,
            y: topY - 34,
            width: 44,
            height: 44,
          });
        } catch {
          // ignore logo embed issue
        }
      }

      const titleX = sellerLogo ? margin + 56 : margin;
      page.drawText(sanitizeWinAnsi(sellerName || 'Business Name'), {
        x: titleX,
        y: topY,
        size: 18,
        font: bold,
        color: accent,
      });
      page.drawText(sanitizeWinAnsi(sellerAddress), {
        x: titleX,
        y: topY - 16,
        size: 9.5,
        font: regular,
        color: muted,
      });
      page.drawText(
        sanitizeWinAnsi([sellerPhone, sellerEmail].filter(Boolean).join(' • ')),
        {
          x: titleX,
          y: topY - 29,
          size: 9.5,
          font: regular,
          color: muted,
        },
      );

      page.drawText('INVOICE', {
        x: pageW - margin - 92,
        y: topY,
        size: 22,
        font: bold,
        color: dark,
      });
      page.drawText(sanitizeWinAnsi(`No: ${invoiceNumber}`), {
        x: pageW - margin - 140,
        y: topY - 18,
        size: 9.5,
        font: regular,
        color: muted,
      });
      page.drawText(`Issued: ${issueDate}  |  Due: ${dueDate}`, {
        x: pageW - margin - 175,
        y: topY - 31,
        size: 9,
        font: regular,
        color: muted,
      });

      topY -= 62;
      page.drawLine({
        start: { x: margin, y: topY },
        end: { x: pageW - margin, y: topY },
        thickness: 1.5,
        color: accent,
      });

      topY -= 24;
      page.drawText('BILL TO:', {
        x: margin,
        y: topY,
        size: 9,
        font: bold,
        color: accent,
      });
      page.drawText(sanitizeWinAnsi(clientName || 'Walk-in Customer'), {
        x: margin,
        y: topY - 15,
        size: 11.5,
        font: bold,
        color: dark,
      });
      page.drawText(
        sanitizeWinAnsi([clientPhone, clientAddress].filter(Boolean).join(' • ')),
        {
          x: margin,
          y: topY - 30,
          size: 9.5,
          font: regular,
          color: muted,
        },
      );

      topY -= 60;
      // Table Header
      page.drawRectangle({
        x: margin,
        y: topY - 6,
        width: contentW,
        height: 24,
        color: rgb(0.95, 0.96, 0.98),
      });
      page.drawText('DESCRIPTION', { x: margin + 8, y: topY + 2, size: 9, font: bold, color: dark });
      page.drawText('QTY', { x: margin + 305, y: topY + 2, size: 9, font: bold, color: dark });
      page.drawText('RATE', { x: margin + 365, y: topY + 2, size: 9, font: bold, color: dark });
      page.drawText('AMOUNT', { x: margin + 435, y: topY + 2, size: 9, font: bold, color: dark });

      topY -= 26;
      for (const item of items) {
        const lineTotal = Math.max(0, item.qty) * Math.max(0, item.unitPrice);
        page.drawText(sanitizeWinAnsi(item.description || 'Service Item').slice(0, 56), {
          x: margin + 8,
          y: topY,
          size: 10,
          font: regular,
          color: dark,
        });
        page.drawText(String(item.qty), {
          x: margin + 305,
          y: topY,
          size: 10,
          font: regular,
          color: dark,
        });
        page.drawText(`${cur.pdfSymbol}${item.unitPrice.toFixed(2)}`, {
          x: margin + 365,
          y: topY,
          size: 10,
          font: regular,
          color: dark,
        });
        page.drawText(`${cur.pdfSymbol}${lineTotal.toFixed(2)}`, {
          x: margin + 435,
          y: topY,
          size: 10,
          font: bold,
          color: dark,
        });
        topY -= 22;
      }

      topY -= 12;
      page.drawLine({
        start: { x: margin + 300, y: topY },
        end: { x: pageW - margin, y: topY },
        thickness: 0.7,
        color: rgb(0.8, 0.84, 0.9),
      });
      topY -= 18;

      const drawSummaryLine = (label: string, val: string, isBold = false) => {
        page.drawText(label, {
          x: margin + 315,
          y: topY,
          size: isBold ? 11.5 : 10,
          font: isBold ? bold : regular,
          color: isBold ? accent : muted,
        });
        page.drawText(val, {
          x: margin + 435,
          y: topY,
          size: isBold ? 11.5 : 10,
          font: isBold ? bold : regular,
          color: isBold ? accent : dark,
        });
        topY -= 18;
      };

      drawSummaryLine('Subtotal:', `${cur.pdfSymbol}${subtotal.toFixed(2)}`);
      if (taxPercent > 0) {
        drawSummaryLine(`Tax (${taxPercent}%):`, `${cur.pdfSymbol}${taxValue.toFixed(2)}`);
      }
      if (discountAmount > 0) {
        drawSummaryLine('Discount:', `-${cur.pdfSymbol}${discountAmount.toFixed(2)}`);
      }
      drawSummaryLine('TOTAL:', `${cur.pdfSymbol}${grandTotal.toFixed(2)}`, true);

      if (paymentInfo || notes) {
        page.drawText(sanitizeWinAnsi(paymentInfo ? `Payment: ${paymentInfo}` : ''), {
          x: margin,
          y: 95,
          size: 9.5,
          font: bold,
          color: dark,
        });
        page.drawText(sanitizeWinAnsi(notes), {
          x: margin,
          y: 76,
          size: 9,
          font: regular,
          color: muted,
        });
      }

      const bytes = await doc.save();
      triggerDownload(bytes, `${invoiceNumber || 'invoice'}.pdf`);
    } finally {
      setExporting(false);
    }
  };

  const renderInvoiceSheet = (forPrint = false) => (
    <div
      className={`bg-white text-slate-900 ${
        forPrint
          ? 'mx-auto min-h-[297mm] w-[210mm] p-[16mm]'
          : 'mx-auto min-h-[260mm] w-full max-w-[210mm] rounded-xl border border-slate-200 p-8 shadow-md'
      }`}
    >
      <div className="flex items-start justify-between gap-6 border-b-2 border-indigo-600 pb-6">
        <div className="flex items-start gap-3.5">
          {sellerLogo ? (
            <img
              src={sellerLogo}
              alt="Shop Logo"
              className="h-14 w-14 rounded-xl border border-slate-200 object-contain p-1"
            />
          ) : null}
          <div>
            <h1 className="text-xl font-extrabold text-indigo-700">
              {sellerName || 'Business Name'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">{sellerAddress}</p>
            <p className="text-xs text-slate-600">
              {[sellerPhone, sellerEmail].filter(Boolean).join(' • ')}
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-2xl font-black tracking-tight text-slate-900">
            INVOICE
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-700">
            #{invoiceNumber}
          </p>
          <p className="text-xs text-slate-500">Issued: {issueDate}</p>
          <p className="text-xs text-slate-500">Due: {dueDate}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
            Bill To
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {clientName || 'Walk-in Customer'}
          </p>
          {clientPhone ? (
            <p className="text-xs text-slate-600">{clientPhone}</p>
          ) : null}
          {clientAddress ? (
            <p className="text-xs text-slate-600">{clientAddress}</p>
          ) : null}
        </div>
        {paymentInfo ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
            <p className="font-bold text-slate-900">Payment Details</p>
            <p className="mt-0.5">{paymentInfo}</p>
          </div>
        ) : null}
      </div>

      <table className="mt-6 w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-y border-slate-300 bg-slate-100 text-slate-700">
            <th className="px-3 py-2.5 font-bold">Description</th>
            <th className="px-3 py-2.5 text-right font-bold">Qty</th>
            <th className="px-3 py-2.5 text-right font-bold">Unit Price</th>
            <th className="px-3 py-2.5 text-right font-bold">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {items.map((item) => (
            <tr key={item.id}>
              <td className="px-3 py-2.5 font-medium text-slate-900">
                {item.description || 'Service Item'}
              </td>
              <td className="px-3 py-2.5 text-right text-slate-700">
                {item.qty}
              </td>
              <td className="px-3 py-2.5 text-right text-slate-700">
                {cur.symbol}
                {item.unitPrice.toFixed(2)}
              </td>
              <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                {cur.symbol}
                {(Math.max(0, item.qty) * Math.max(0, item.unitPrice)).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex justify-end">
        <div className="w-64 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>
              {cur.symbol}
              {subtotal.toFixed(2)}
            </span>
          </div>
          {taxPercent > 0 ? (
            <div className="flex justify-between text-slate-600">
              <span>Tax ({taxPercent}%)</span>
              <span>
                {cur.symbol}
                {taxValue.toFixed(2)}
              </span>
            </div>
          ) : null}
          {discountAmount > 0 ? (
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span>
                -{cur.symbol}
                {discountAmount.toFixed(2)}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between border-t-2 border-indigo-600 pt-2 text-sm font-extrabold text-indigo-700">
            <span>Grand Total</span>
            <span>
              {cur.symbol}
              {grandTotal.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {notes ? (
        <div className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-500">
          {notes}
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
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Sync from Shop Branding</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <PrintPortal paperSize="A4" triggerLabel="Print A4 Invoice">
            {renderInvoiceSheet(true)}
          </PrintPortal>

          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Form */}
        <div className="space-y-4 xl:col-span-5">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Seller &amp; Invoice Details
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                placeholder="Shop / Business Name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={sellerPhone}
                onChange={(e) => setSellerPhone(e.target.value)}
                placeholder="Phone"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={sellerAddress}
                onChange={(e) => setSellerAddress(e.target.value)}
                placeholder="Address"
                className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="Invoice #"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {Object.entries(CURRENCIES).map(([code, meta]) => (
                  <option key={code} value={code}>
                    {meta.label}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Customer Details
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Customer Name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="Customer Phone"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
                placeholder="Customer Address"
                className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Line Items
              </h2>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    {
                      id: `item-${Date.now()}`,
                      description: '',
                      qty: 1,
                      unitPrice: 0,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3 w-3" />
                <span>Add Item</span>
              </button>
            </div>

            {items.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id === item.id
                          ? { ...x, description: e.target.value }
                          : x,
                      ),
                    )
                  }
                  placeholder="Item description"
                  className="col-span-6 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  min={1}
                  value={item.qty}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id === item.id
                          ? { ...x, qty: Number(e.target.value) }
                          : x,
                      ),
                    )
                  }
                  className="col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  min={0}
                  value={item.unitPrice}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id === item.id
                          ? { ...x, unitPrice: Number(e.target.value) }
                          : x,
                      ),
                    )
                  }
                  className="col-span-3 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  disabled={items.length <= 1}
                  onClick={() =>
                    setItems((prev) => prev.filter((x) => x.id !== item.id))
                  }
                  aria-label="Delete item"
                  className="col-span-1 flex justify-center text-rose-600 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tax (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Discount ({cur.symbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <input
              type="text"
              value={paymentInfo}
              onChange={(e) => setPaymentInfo(e.target.value)}
              placeholder="Payment info (bKash / Nagad / Bank)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Footer note"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        {/* Live Preview */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-4 xl:col-span-7 dark:border-slate-800 dark:bg-slate-950">
          {renderInvoiceSheet(false)}
        </div>
      </div>
    </div>
  );
}
