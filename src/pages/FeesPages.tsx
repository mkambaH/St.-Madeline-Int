import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch, downloadPdf, fetchPdfBlobUrl } from '../lib/api';
import { formatTZS, getStatusColorClass, todayIso } from '../lib/format';
import { ForbiddenView, SchoolCrest } from '../components/Layout';

interface FeesLedgerResponse {
  activeTerm: { id: number; name: string; year: number } | null;
  kpis: { billed: number; collected: number; outstanding: number };
  classBars: Array<{
    classId: number;
    className: string;
    billed: number;
    collected: number;
    outstanding: number;
    pct: number;
  }>;
  invoices: Array<{
    id: number;
    invoice_no: string;
    student_id: number;
    first_name: string;
    last_name: string;
    admission_no: string;
    class_name: string;
    total: number;
    paid: number;
    balance: number;
    payStatus: string;
  }>;
  feeItems: Array<{
    id: number;
    class_id: number;
    class_name: string;
    name: string;
    amount: number;
    optional: number;
  }>;
  classes: Array<{ id: number; name: string }>;
}

export function FeesLedgerPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [data, setData] = useState<FeesLedgerResponse | null>(null);
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState('');
  const [showStructure, setShowStructure] = useState(false);
  const [newItem, setNewItem] = useState({ class_id: '', name: '', amount: '', optional: false });
  const [itemMsg, setItemMsg] = useState('');

  const loadFees = (cls = classFilter, st = statusFilter) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (cls) params.set('class_id', cls);
    if (st !== 'all') params.set('status', st);
    apiFetch<FeesLedgerResponse>(`/api/fees?${params.toString()}`)
      .then((res) => {
        setData(res);
        if (!newItem.class_id && res.classes[0]) {
          setNewItem((prev) => ({ ...prev, class_id: String(res.classes[0].id) }));
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFees('', 'all');
  }, []);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;
  if (loading && !data) return <div className="h-64 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />;
  if (!data) return null;

  const handleAddFeeItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setItemMsg('');
    await apiFetch('/api/fees/items', {
      method: 'POST',
      body: JSON.stringify({
        class_id: Number(newItem.class_id),
        name: newItem.name,
        amount: Number(newItem.amount),
        optional: newItem.optional,
      }),
    });
    setNewItem((prev) => ({ ...prev, name: '', amount: '', optional: false }));
    setItemMsg('Added fee structure item. Existing issued invoices remain unchanged snapshots.');
    loadFees();
  };

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <div className="text-xs text-[#635758]">Total Billed</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#1F1819]">
            {formatTZS(data.kpis.billed, true)}
          </div>
        </div>
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <div className="text-xs text-[#635758]">Collected</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#15803D]">
            {formatTZS(data.kpis.collected, true)}
          </div>
        </div>
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <div className="text-xs text-[#635758]">Outstanding</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#B45309]">
            {formatTZS(data.kpis.outstanding, true)}
          </div>
        </div>
      </div>

      {/* Per-class collection bars */}
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-heading text-base font-semibold text-[#1F1819]">
            Collection by Class ({data.activeTerm?.name} · {data.activeTerm?.year})
          </h2>
          <button
            type="button"
            onClick={() => setShowStructure((s) => !s)}
            className="text-xs font-medium text-[#9B1621] hover:underline"
          >
            {showStructure ? 'Hide Fee Structure' : 'Manage Class Fee Structure'}
          </button>
        </div>
        <div className="space-y-3">
          {data.classBars.map((bar) => (
            <div key={bar.classId} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 text-xs">
              <div className="sm:col-span-3 font-medium text-[#1F1819]">{bar.className}</div>
              <div className="sm:col-span-5 h-2.5 bg-[#F3ECE9] rounded-sm overflow-hidden">
                <div className="h-full bg-[#9B1621]" style={{ width: `${Math.min(100, bar.pct)}%` }} />
              </div>
              <div className="sm:col-span-4 text-right font-mono tabular-nums text-[#635758]">
                {formatTZS(bar.collected)} / {formatTZS(bar.billed)} ({bar.pct.toFixed(0)}%)
              </div>
            </div>
          ))}
        </div>
      </div>

      {showStructure && (
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5 space-y-4">
          <div>
            <h3 className="font-heading text-base font-semibold text-[#1F1819]">Term Fee Structure per Class</h3>
            <p className="text-xs text-[#635758] mt-0.5">
              Changes apply to future invoices only; issued invoices preserve their line-item snapshot.
            </p>
          </div>
          {itemMsg && (
            <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-3 py-2 rounded text-xs">
              {itemMsg}
            </div>
          )}
          <form onSubmit={handleAddFeeItem} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] text-[#635758] mb-1">Class</label>
              <select
                value={newItem.class_id}
                onChange={(e) => setNewItem({ ...newItem, class_id: e.target.value })}
                className="px-3 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
              >
                {data.classes.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#635758] mb-1">Fee Item</label>
              <input
                required
                value={newItem.name}
                onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                placeholder="e.g. Uniform Set"
                className="px-3 py-1.5 text-xs border border-[#DDD3CC] rounded"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#635758] mb-1">Amount (TZS)</label>
              <input
                type="number"
                required
                min="1000"
                step="1000"
                value={newItem.amount}
                onChange={(e) => setNewItem({ ...newItem, amount: e.target.value })}
                className="w-32 px-3 py-1.5 text-xs font-mono border border-[#DDD3CC] rounded"
              />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-[#374151] py-1.5">
              <input
                type="checkbox"
                checked={newItem.optional}
                onChange={(e) => setNewItem({ ...newItem, optional: e.target.checked })}
              />
              Optional
            </label>
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-[#9B1621] text-white text-xs font-medium rounded hover:bg-[#781019]"
            >
              Add Item
            </button>
          </form>

          <table className="w-full text-xs border-t border-[#F3ECE9]">
            <thead>
              <tr className="text-[#635758] border-b border-[#F3ECE9]">
                <th className="text-left py-2 font-medium">Class</th>
                <th className="text-left py-2 font-medium">Item</th>
                <th className="text-left py-2 font-medium">Type</th>
                <th className="text-right py-2 font-medium">Amount (TZS)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {data.feeItems.map((fi) => (
                <tr key={fi.id}>
                  <td className="py-2">{fi.class_name}</td>
                  <td className="py-2 font-medium">{fi.name}</td>
                  <td className="py-2 text-[#635758]">{fi.optional ? 'Optional' : 'Mandatory'}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{formatTZS(fi.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Filterable Child Ledger */}
      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#F3ECE9] flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-base font-semibold text-[#1F1819]">
            Child Fee Ledger (Sorted by Balance)
          </h2>
          <div className="flex items-center gap-2.5">
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                loadFees(e.target.value, statusFilter);
              }}
              className="px-2.5 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
            >
              <option value="">All classes</option>
              {data.classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                loadFees(classFilter, e.target.value);
              }}
              className="px-2.5 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
            >
              <option value="all">All statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Invoice</th>
                <th className="text-left font-medium px-4 py-2.5">Child</th>
                <th className="text-left font-medium px-4 py-2.5">Class</th>
                <th className="text-right font-medium px-4 py-2.5">Billed</th>
                <th className="text-right font-medium px-4 py-2.5">Paid</th>
                <th className="text-right font-medium px-4 py-2.5">Balance</th>
                <th className="text-left font-medium px-5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {data.invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#FBF9F7]">
                  <td className="px-5 py-3 font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/fees/invoice/${inv.id}`)}
                      className="text-[#9B1621] font-medium hover:underline"
                    >
                      {inv.invoice_no}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/fees/invoice/${inv.id}`)}
                      className="text-[#1F1819] hover:underline text-left"
                    >
                      {inv.first_name} {inv.last_name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-[#635758]">{inv.class_name}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatTZS(inv.total)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#15803D]">
                    {formatTZS(inv.paid)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-medium">
                    {formatTZS(inv.balance)}
                  </td>
                  <td className={`px-5 py-3 text-xs font-medium capitalize ${getStatusColorClass(inv.payStatus)}`}>
                    {inv.payStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function InvoiceDetailPage({
  invoiceId,
  onNavigate,
}: {
  invoiceId: number;
  onNavigate: (path: string) => void;
}) {
  const [data, setData] = useState<{
    invoice: {
      id: number;
      invoice_no: string;
      first_name: string;
      last_name: string;
      admission_no: string;
      class_name: string;
      term_name: string;
      term_year: number;
      issued_on: string;
      due_on: string;
      total: number;
      paid: number;
      balance: number;
      guardian_name: string | null;
      guardian_phone: string | null;
    };
    items: Array<{ id: number; description: string; amount: number }>;
    payments: Array<{
      id: number;
      receipt_no: string;
      amount: number;
      method: string;
      reference: string;
      paid_on: string;
      received_by_name: string | null;
    }>;
  } | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('M-Pesa');
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(todayIso());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [lastReceiptId, setLastReceiptId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState('');

  const loadInvoice = () => {
    setLoading(true);
    apiFetch<typeof data>(`/api/fees/invoice/${invoiceId}`)
      .then((res) => {
        setData(res);
        if (res) {
          setAmount(res.invoice.balance > 0 ? String(res.invoice.balance) : '');
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadInvoice();
  }, [invoiceId]);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;
  if (loading) return <div className="h-64 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />;
  if (!data) return <div className="p-6 bg-white border border-[#E8E1DC] rounded-lg">Invoice not found.</div>;

  const { invoice, items, payments } = data;

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const res = await apiFetch<{ id: number; receipt_no: string; amount: number; balanceAfter: number }>(
        `/api/fees/invoice/${invoiceId}/payments`,
        {
          method: 'POST',
          body: JSON.stringify({
            amount: Number(amount),
            method,
            reference,
            paid_on: paidOn,
          }),
        }
      );
      setLastReceiptId(res.id);
      setMessage(
        `Payment recorded (${res.receipt_no} · ${formatTZS(res.amount, true)}). Receipt is ready and one parent SMS was queued in the Outbox.`
      );
      setReference('');
      loadInvoice();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-[#635758]">
            {invoice.invoice_no} · {invoice.term_name} {invoice.term_year} · Issued {invoice.issued_on}
          </div>
          <h2 className="font-heading text-2xl font-semibold text-[#1F1819] mt-1">
            {invoice.first_name} {invoice.last_name}
          </h2>
          <div className="text-xs text-[#635758] mt-1">
            {invoice.admission_no} · {invoice.class_name} · Guardian: {invoice.guardian_name || '—'}{' '}
            {invoice.guardian_phone ? `(${invoice.guardian_phone})` : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/fees')}
          className="px-3.5 py-2 text-xs font-medium border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
        >
          Back to Ledger
        </button>
      </div>

      {message && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{message}</span>
          {lastReceiptId && (
            <button
              type="button"
              onClick={() => onNavigate(`/fees/receipt/${lastReceiptId}`)}
              className="px-3 py-1.5 text-xs font-medium bg-[#14532D] text-white rounded hover:opacity-90 shrink-0"
            >
              View Official Receipt
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Line Items + Summary */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h3 className="font-heading text-base font-semibold">Invoice Line Items (Snapshot)</h3>
          </div>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-[#F3ECE9]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-2.5">{item.description}</td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums">{formatTZS(item.amount)}</td>
                </tr>
              ))}
              <tr className="bg-[#FBF9F7] font-medium">
                <td className="px-5 py-2.5">Invoice Total</td>
                <td className="px-5 py-2.5 text-right font-mono tabular-nums">{formatTZS(invoice.total, true)}</td>
              </tr>
              <tr>
                <td className="px-5 py-2.5 text-[#15803D]">Paid to Date</td>
                <td className="px-5 py-2.5 text-right font-mono tabular-nums text-[#15803D]">
                  {formatTZS(invoice.paid, true)}
                </td>
              </tr>
              <tr className="bg-[#FBF9F7] font-semibold">
                <td className="px-5 py-3">Balance Outstanding</td>
                <td
                  className={`px-5 py-3 text-right font-mono tabular-nums ${
                    invoice.balance > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
                  }`}
                >
                  {formatTZS(invoice.balance, true)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Record Payment Form */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <h3 className="font-heading text-base font-semibold text-[#1F1819]">Record Payment</h3>
          {invoice.balance === 0 ? (
            <p className="text-sm text-[#15803D] mt-3 font-medium">This invoice is settled in full.</p>
          ) : (
            <form onSubmit={handlePayment} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Amount (TZS)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={invoice.balance}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DDD3CC] rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#374151] mb-1">Payment Method</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md bg-white"
                  >
                    <option value="M-Pesa">M-Pesa</option>
                    <option value="Tigo Pesa">Tigo Pesa</option>
                    <option value="Airtel Money">Airtel Money</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank transfer">Bank transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] mb-1">Date Paid</label>
                  <input
                    type="date"
                    required
                    value={paidOn}
                    onChange={(e) => setPaidOn(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Mobile Money / Bank Reference
                </label>
                <input
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. MPESA-Q89K21L or CASH-DESK"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DDD3CC] rounded-md"
                />
              </div>
              {error && (
                <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019]"
              >
                {saving ? 'Recording…' : 'Record Payment & Issue Receipt'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
          <h3 className="font-heading text-base font-semibold">Receipts Issued</h3>
        </div>
        {payments.length === 0 ? (
          <div className="p-5 text-sm text-[#635758]">No payments recorded against this invoice yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Receipt No.</th>
                <th className="text-left font-medium px-4 py-2.5">Date</th>
                <th className="text-left font-medium px-4 py-2.5">Method</th>
                <th className="text-left font-medium px-4 py-2.5">Reference</th>
                <th className="text-right font-medium px-4 py-2.5">Amount</th>
                <th className="text-right font-medium px-5 py-2.5">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-mono text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/fees/receipt/${p.id}`)}
                      className="text-[#9B1621] hover:underline"
                    >
                      {p.receipt_no}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#635758]">{p.paid_on}</td>
                  <td className="px-4 py-3">{p.method}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#635758]">{p.reference || '—'}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#15803D] font-medium">
                    {formatTZS(p.amount, true)}
                  </td>
                  <td className="px-5 py-3 text-right space-x-3 text-xs font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/fees/receipt/${p.id}`)}
                      className="text-[#9B1621] hover:underline"
                    >
                      View Receipt
                    </button>
                    <button
                      type="button"
                      disabled={downloadingId === p.id}
                      onClick={() => {
                        setError('');
                        setDownloadingId(p.id);
                        downloadPdf(`/api/fees/receipt/${p.id}.pdf`, `receipt-${p.receipt_no}.pdf`)
                          .catch((err) => {
                            setError(err instanceof Error ? err.message : 'Unable to download receipt PDF');
                          })
                          .finally(() => setDownloadingId(null));
                      }}
                      className="text-[#9B1621] hover:underline disabled:opacity-50"
                    >
                      {downloadingId === p.id ? 'Preparing…' : 'PDF'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

interface ReceiptDetailResponse {
  receipt: {
    id: number;
    receipt_no: string;
    paid_on: string;
    amount: number;
    amountInWords: string;
    method: string;
    reference: string;
    received_by_name: string;
    invoice_id: number;
    invoice_no: string;
    issued_on: string;
    due_on: string;
    invoice_total: number;
    total_paid_to_date: number;
    balance_after_payment: number;
    student_id: number;
    student_name: string;
    admission_no: string;
    class_name: string;
    term_name: string;
    term_year: number;
  };
  items: Array<{ id: number; description: string; amount: number }>;
  guardian: { name: string; relation: string; phone: string } | null;
}

export function ReceiptDetailPage({
  receiptId,
  onNavigate,
}: {
  receiptId: number;
  onNavigate: (path: string) => void;
}) {
  const [data, setData] = useState<ReceiptDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState('');
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    setPdfPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    apiFetch<ReceiptDetailResponse>(`/api/fees/receipt/${receiptId}`)
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) {
          setForbidden(err.message);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load receipt');
        }
      })
      .finally(() => setLoading(false));
  }, [receiptId]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;
  if (loading) return <div className="h-96 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />;
  if (!data) {
    return (
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-6 space-y-3">
        <div className="text-sm text-[#B91C1C]">{error || 'Receipt not found.'}</div>
        <button
          type="button"
          onClick={() => onNavigate('/fees')}
          className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
        >
          Back to Fees Ledger
        </button>
      </div>
    );
  }

  const { receipt, items, guardian } = data;

  const handleTogglePdfPreview = async () => {
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(null);
      return;
    }
    setError('');
    setLoadingPreview(true);
    try {
      const url = await fetchPdfBlobUrl(`/api/fees/receipt/${receipt.id}.pdf`);
      setPdfPreviewUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to preview PDF receipt');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownloadPdf = async () => {
    setError('');
    setDownloading(true);
    try {
      await downloadPdf(`/api/fees/receipt/${receipt.id}.pdf`, `receipt-${receipt.receipt_no}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download receipt PDF');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/fees/invoice/${receipt.invoice_id}`)}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Back to Invoice
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/fees')}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Fee Ledger
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Print Receipt
          </button>
          <button
            type="button"
            disabled={loadingPreview}
            onClick={handleTogglePdfPreview}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7] disabled:opacity-60"
          >
            {loadingPreview ? 'Loading PDF…' : pdfPreviewUrl ? 'Hide PDF Preview' : 'Preview PDF'}
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="px-4 py-2 text-xs font-medium bg-[#9B1621] text-white rounded-md hover:bg-[#781019] disabled:opacity-60"
          >
            {downloading ? 'Preparing PDF…' : 'Download PDF Receipt'}
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {pdfPreviewUrl && (
        <div className="no-print max-w-3xl mx-auto bg-white border border-[#DDD3CC] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FBF9F7] border-b border-[#E8E1DC] flex items-center justify-between text-xs text-[#635758]">
            <span>Embedded PDF Preview · {receipt.receipt_no}</span>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(pdfPreviewUrl);
                setPdfPreviewUrl(null);
              }}
              className="text-[#9B1621] font-medium hover:underline"
            >
              Close Preview
            </button>
          </div>
          <iframe
            title={`Receipt PDF ${receipt.receipt_no}`}
            src={pdfPreviewUrl}
            className="w-full h-[640px] border-0 bg-[#F3ECE9]"
          />
        </div>
      )}

      {/* Paper-style Official Receipt */}
      <article className="print-only-page max-w-3xl mx-auto bg-white border border-[#DDD3CC] p-8 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b-2 border-[#9B1621]">
          <div className="flex items-center gap-3.5">
            <SchoolCrest size={52} className="rounded-md border-[#DDD3CC]" />
            <div>
              <h2 className="font-heading text-2xl font-semibold text-[#9B1621]">St. Madeleine International</h2>
              <p className="text-xs text-[#635758] mt-0.5">
                Dar es Salaam, Tanzania · Official Fee Payment Receipt
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold font-mono text-[#1F1819] tracking-wide">
              RECEIPT {receipt.receipt_no}
            </div>
            <div className="text-xs text-[#635758] mt-0.5">Date: {receipt.paid_on}</div>
          </div>
        </div>

        <div className="mt-6 bg-[#FAF8F6] border border-[#E8E1DC] p-5">
          <div className="text-[11px] font-semibold tracking-wider text-[#635758] uppercase">Amount Received</div>
          <div className="text-3xl font-mono font-bold tabular-nums text-[#9B1621] mt-1">
            {formatTZS(receipt.amount, true)}
          </div>
          <div className="text-xs italic text-[#1F1819] mt-2">{receipt.amountInWords}</div>
        </div>

        <div className="mt-6 border border-[#E8E1DC] divide-y divide-[#F3ECE9] text-sm">
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Student Name</span>
            <span className="font-medium text-[#1F1819] text-right">
              {receipt.student_name} <span className="font-mono text-xs text-[#635758]">({receipt.admission_no})</span>
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Class & Term</span>
            <span className="text-[#1F1819] text-right">
              {receipt.class_name} · {receipt.term_name} {receipt.term_year}
            </span>
          </div>
          {guardian && (
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#635758]">Guardian</span>
              <span className="text-[#1F1819] text-right">
                {guardian.name} ({guardian.relation}) · <span className="font-mono text-xs">{guardian.phone}</span>
              </span>
            </div>
          )}
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Invoice Reference</span>
            <span className="font-mono text-xs font-medium text-[#1F1819]">{receipt.invoice_no}</span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Payment Method</span>
            <span className="text-[#1F1819]">{receipt.method}</span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Payment Reference</span>
            <span className="font-mono text-xs text-[#1F1819]">{receipt.reference || '—'}</span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Invoice Total</span>
            <span className="font-mono tabular-nums text-[#1F1819]">{formatTZS(receipt.invoice_total, true)}</span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Total Paid to Date</span>
            <span className="font-mono tabular-nums text-[#15803D]">{formatTZS(receipt.total_paid_to_date, true)}</span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-4 bg-[#FBF9F7]">
            <span className="font-semibold text-[#1F1819]">Balance After Payment</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                receipt.balance_after_payment > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
              }`}
            >
              {formatTZS(receipt.balance_after_payment, true)}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#635758]">Received By</span>
            <span className="text-[#1F1819]">{receipt.received_by_name}</span>
          </div>
        </div>

        {items.length > 0 && (
          <div className="mt-6">
            <h3 className="font-heading text-sm font-semibold text-[#1F1819] mb-2">Invoice Breakdown</h3>
            <table className="w-full text-xs border border-[#E8E1DC]">
              <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-[#635758]">
                <tr>
                  <th className="text-left font-medium px-3.5 py-2">Fee Item</th>
                  <th className="text-right font-medium px-3.5 py-2">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3ECE9]">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3.5 py-2">{item.description}</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatTZS(item.amount, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-12 pt-4 flex flex-wrap items-end justify-between gap-8 text-xs text-[#635758]">
          <div className="w-64">
            <div className="border-t border-[#9CA3AF] pt-2">Authorized Receiver Signature & Stamp</div>
          </div>
          <div className="text-[11px] text-[#9CA3AF]">
            Thank you for partnering with St. Madeleine International.
          </div>
        </div>
      </article>
    </div>
  );
}
