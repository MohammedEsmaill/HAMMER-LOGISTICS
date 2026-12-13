import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, History, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { accountApi, accountKeys, INVOICE_TYPES, personName, type Invoice, type ShipmentAccountView } from './account-api';
import { financeKeys, money } from './api';
import { invoiceNumber } from './invoice-format';

const invoiceName = (i: { type: Invoice['type']; invoiceNo: string; taxSerial?: string | null }) => (i.type === 'PRICE_STATEMENT' ? 'بيان سعر' : `${INVOICE_TYPES[i.type].label} ${invoiceNumber(i)}`);
const round = (n: number) => Math.round(n * 100) / 100;

function useApplyView(shipmentId: number) {
  const queryClient = useQueryClient();
  return async (fn: () => Promise<ShipmentAccountView>) => {
    try {
      const v = await fn();
      queryClient.setQueryData(accountKeys.one(shipmentId), v);
      void queryClient.invalidateQueries({ queryKey: financeKeys.all });
      return true;
    } catch (e) {
      toastError(e);
      return false;
    }
  };
}

/**
 * A line's new price on an approved invoice (a discount, or more): financial relations
 * saves it, the client accountant sends it as a request. The VAT follows the invoice's rate;
 * an invoice with an e-invoice serial takes a new one.
 */
export function AdjustDrawer({ invoice, view, onClose }: { invoice: Invoice | null; view: ShipmentAccountView; onClose: () => void }) {
  const { can, user } = useAuth();
  const direct = can('finance.collections.manage');
  const apply = useApplyView(view.shipment.id);
  const [lineId, setLineId] = useState<number | null>(null);
  const [price, setPrice] = useState('');
  const [reason, setReason] = useState('');
  const [serial, setSerial] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!invoice) return;
    setLineId(invoice.lines[0]?.id ?? null);
    setPrice(invoice.lines[0] ? String(Number(invoice.lines[0].unitPrice)) : '');
    setReason('');
    setSerial('');
    setProblem('');
  }, [invoice]);
  if (!invoice) return null;
  const line = invoice.lines.find((l) => l.id === lineId);
  const lineTotal = line ? round(Number(line.quantity) * Number(price || 0)) : 0;
  const subtotal = round(Number(invoice.subtotal) + lineTotal - Number(line?.total ?? 0));
  const vat = round((subtotal * Number(invoice.vatRate)) / 100);
  const total = round(subtotal + vat - Number(invoice.wht));
  const paid = view.account.paymentStatus === 'PAID' && !user?.role.isSystem;
  const submit = async () => {
    if (!line) return setProblem('اختر البند');
    if (!(Number(price) >= 0) || price === '') return setProblem('أدخل السعر الجديد');
    if (Number(price) === Number(line.unitPrice)) return setProblem('السعر الجديد هو السعر الحالي نفسه');
    if (reason.trim().length < 3) return setProblem('اكتب سبب التعديل');
    if (invoice.taxSerial && !invoice.etaStatus && !serial.trim()) return setProblem('أدخل سيريال الضرائب الجديد');
    setProblem('');
    setBusy(true);
    const ok = await apply(() => accountApi.adjust(invoice.id, { lineId: line.id, unitPrice: Number(price), reason: reason.trim(), taxSerial: serial.trim() || undefined }));
    setBusy(false);
    if (ok) onClose();
  };
  const from = (a: string | number, b: number) => (
    <span>
      من <span dir="ltr">{money(a)}</span> إلى <b dir="ltr">{money(b)}</b>
    </span>
  );
  return (
    <Drawer
      open={!!invoice}
      onClose={onClose}
      width="max-w-2xl"
      title={`تعديل بند · ${invoiceName(invoice)}`}
      subtitle={direct ? 'يُطبَّق التعديل فوراً ويُقيَّد بتاريخ اليوم.' : 'يُرسَل التعديل طلباً لمدير العلاقات المالية، ولا يُطبَّق إلا بعد موافقته.'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={busy} disabled={paid} onClick={() => void submit()}>
            {direct ? 'حفظ التعديل' : 'إرسال طلب التعديل'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {paid && (
          <p className="flex items-center gap-2 rounded-xl bg-danger/10 p-3 text-sm text-danger">
            <AlertTriangle className="size-4" />
            الشحنة مسددة بالكامل: تعديل فواتيرها للمدير التنفيذي فقط.
          </p>
        )}
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-muted">
              <tr>
                <th className="w-8" />
                <th className="px-2 py-2 text-start font-medium">البند</th>
                <th className="px-2 py-2 text-start font-medium">العدد</th>
                <th className="px-2 py-2 text-start font-medium">السعر الحالي</th>
                <th className="px-2 py-2 text-start font-medium">السعر الجديد</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((l) => {
                const on = l.id === lineId;
                return (
                  <tr key={l.id} className={`border-t border-line ${on ? 'bg-gold/[0.06]' : ''}`}>
                    <td className="px-2 py-2">
                      <input
                        type="radio"
                        name="line"
                        aria-label={l.description}
                        checked={on}
                        onChange={() => {
                          setLineId(l.id);
                          setPrice(String(Number(l.unitPrice)));
                        }}
                        className="accent-[var(--gold)]"
                      />
                    </td>
                    <td className="px-2 py-2" dir="ltr">
                      {l.description}
                    </td>
                    <td className="px-2 py-2" dir="ltr">
                      {Number(l.quantity)}
                    </td>
                    <td className={`px-2 py-2 ${on && Number(price) !== Number(l.unitPrice) ? 'text-muted line-through' : ''}`} dir="ltr">
                      {money(l.unitPrice)}
                    </td>
                    <td className="w-36 px-2 py-2">
                      {on ? (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          dir="ltr"
                          aria-label="السعر الجديد"
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                          className="h-9 w-full rounded-lg border border-gold/60 bg-surface-2 px-2 text-sm outline-none"
                        />
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 rounded-xl border border-line bg-surface-2 p-3 text-sm">
            <div className="flex justify-between text-muted">
              <span>القيمة</span>
              {from(invoice.subtotal, subtotal)}
            </div>
            <div className="flex justify-between text-muted">
              <span>{Number(invoice.vatRate) > 0 ? `ضريبة ${Number(invoice.vatRate)}%` : 'الضريبة'}</span>
              {from(invoice.vatAmount, vat)}
            </div>
            <div className="flex justify-between border-t border-line pt-1.5 font-bold">
              <span>الإجمالي</span>
              {from(invoice.total, total)}
            </div>
          </div>
          <div className="space-y-3">
            <TextField label="السبب" value={reason} onChange={(e) => setReason(e.target.value)} />
            {invoice.taxSerial && !invoice.etaStatus && <TextField label={`سيريال الضرائب الجديد (الحالي ${invoice.taxSerial})`} dir="ltr" value={serial} onChange={(e) => setSerial(e.target.value)} />}
          </div>
        </div>
        {problem && <p className="text-sm text-danger">{problem}</p>}
      </div>
    </Drawer>
  );
}

/** The client accountant's requests waiting: financial relations approves or rejects them. */
export function PendingAdjustments({ view }: { view: ShipmentAccountView }) {
  const { can } = useAuth();
  const decide = can('finance.collections.manage');
  const apply = useApplyView(view.shipment.id);
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const pending = (view.adjustments ?? []).filter((a) => a.status === 'PENDING');
  if (!pending.length) return null;
  return (
    <section className="space-y-2 rounded-xl border border-warning/40 bg-warning/5 p-4">
      <b className="text-sm">طلبات تعديل الفواتير ({pending.length})</b>
      {pending.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface p-3 text-sm">
          <div className="min-w-56 flex-1">
            <div>
              <b>{invoiceName(a.invoice)}</b> · <span dir="ltr">{a.description}</span>: من <span dir="ltr">{money(a.oldUnitPrice)}</span> إلى <b dir="ltr">{money(a.newUnitPrice)}</b>
            </div>
            <div className="text-xs text-muted">
              {personName(a.requestedBy)} · {formatDate(a.createdAt)} · {a.reason}
            </div>
          </div>
          {decide ? (
            rejecting === a.id ? (
              <div className="flex items-end gap-2">
                <TextField label="سبب الرفض" value={reason} onChange={(e) => setReason(e.target.value)} />
                <Button
                  variant="danger"
                  onClick={async () => {
                    if (reason.trim().length < 3) return toastError(new Error('اكتب سبب الرفض'));
                    if (await apply(() => accountApi.rejectAdjustment(a.id, reason.trim()))) setRejecting(null);
                  }}
                >
                  رفض
                </Button>
                <Button variant="ghost" onClick={() => setRejecting(null)}>
                  إلغاء
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button variant="ghost" className="text-danger" icon={<X className="size-4" />} onClick={() => (setRejecting(a.id), setReason(''))}>
                  رفض
                </Button>
                <Button icon={<Check className="size-4" />} onClick={() => void apply(() => accountApi.approveAdjustment(a.id))}>
                  موافقة وتطبيق
                </Button>
              </div>
            )
          ) : (
            <Badge tone="warning">بانتظار مدير العلاقات المالية</Badge>
          )}
        </div>
      ))}
    </section>
  );
}

type Event = { at: string; text: string; who: string; tone?: 'danger' | 'success' | 'warning' };

/** What happened to the shipment's invoices, newest first: issued, changed, taken off. */
export function ShipmentHistory({ view }: { view: ShipmentAccountView }) {
  const events: Event[] = [];
  for (const i of view.invoices) {
    events.push({
      at: i.createdAt,
      text: `${i.supplement !== null ? 'فاتورة استكمالية' : 'صدرت'} ${invoiceName(i)} بمبلغ ${money(i.total, i.currency)}`,
      who: i.createdBy.email.split('@')[0],
    });
    if (i.voidedAt) events.push({ at: i.voidedAt, text: `${invoiceName(i)}: ${i.notes ?? 'ملغاة'}`, who: i.voidedBy?.email.split('@')[0] ?? '', tone: 'danger' });
  }
  for (const a of view.adjustments ?? []) {
    const what = `${invoiceName(a.invoice)} · ${a.description}: من ${money(a.oldUnitPrice)} إلى ${money(a.newUnitPrice)}`;
    if (a.status !== 'APPLIED' || a.decidedBy?.email !== a.requestedBy.email)
      events.push({ at: a.createdAt, text: `طلب تعديل ${what} (${a.reason})`, who: personName(a.requestedBy), tone: 'warning' });
    if (a.status === 'APPLIED')
      events.push({
        at: a.decidedAt ?? a.createdAt,
        text: `عُدِّل ${what}${a.newTaxSerial ? ` · سيريال جديد ${a.newTaxSerial}` : ''}${a.decidedBy?.email === a.requestedBy.email ? ` (${a.reason})` : ''}`,
        who: personName(a.decidedBy),
        tone: 'success',
      });
    if (a.status === 'REJECTED') events.push({ at: a.decidedAt ?? a.createdAt, text: `رُفض طلب تعديل ${what}: ${a.rejectionReason ?? ''}`, who: personName(a.decidedBy), tone: 'danger' });
  }
  if (!events.length) return null;
  events.sort((x, y) => y.at.localeCompare(x.at));
  const dot = { danger: 'bg-danger', success: 'bg-success', warning: 'bg-warning' };
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 font-semibold text-gold">
        <History className="size-4" />
        سجل الشحنة
      </h3>
      <ol className="space-y-3 border-s-2 border-line ps-4">
        {events.map((e, n) => (
          <li key={n} className="relative text-sm">
            <span className={`absolute -start-[23px] top-1.5 size-2.5 rounded-full ${e.tone ? dot[e.tone] : 'bg-gold'}`} />
            <div>{e.text}</div>
            <div className="text-xs text-muted">
              {new Date(e.at).toLocaleString('en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' })} · {e.who}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
