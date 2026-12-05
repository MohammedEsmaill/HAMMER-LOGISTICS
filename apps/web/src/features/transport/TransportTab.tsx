import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/Spinner';
import { toastError } from '@/lib/mutations';
import { toast } from 'sonner';
import { formatDate } from '@/lib/format';
import { money, STATUS } from '../finance/api';
import type { Shipment } from '../shipments/api';
import { useMayEdit } from '../shipments/may-work-on';
import { transportApi, transportKeys, useShipmentTransport, type TransportClaim, type Trip } from './api';
import { ClaimDrawer } from './TransportDrawers';

const TYPE_LABEL: Record<Trip['type'], string> = { HQ40: '40HQ', HQ20: '20', LCL: 'LCL' };

/** An ISO time as the browser's local "YYYY-MM-DDTHH:mm" (the office is in Cairo). */
const local = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const nowLocal = () => local(new Date().toISOString());

function Row({ label, value, tone, strong }: { label: React.ReactNode; value: string; tone?: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1.5 ${strong ? 'mt-1 border-t border-line pt-2.5 font-bold' : ''}`}>
      <span className={strong ? '' : 'text-muted'}>{label}</span>
      <b dir="ltr" className={tone}>
        {value}
      </b>
    </div>
  );
}

const cellInput = 'h-10 w-full min-w-0 rounded-lg border border-line bg-surface-2 px-1.5 text-xs outline-none focus:border-gold disabled:opacity-60';

/** One container's trip, a table row: when it arrived at the factory and left. */
function TripRow({ shipmentId, trip, editable }: { shipmentId: number; trip: Trip; editable: boolean }) {
  const qc = useQueryClient();
  const [arrived, setArrived] = useState(local(trip.arrivedAt));
  const [left, setLeft] = useState(local(trip.leftAt));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setArrived(local(trip.arrivedAt));
    setLeft(local(trip.leftAt));
  }, [trip.arrivedAt, trip.leftAt]);
  const changed = arrived !== local(trip.arrivedAt) || left !== local(trip.leftAt);

  const save = async () => {
    if (left && !arrived) return toast.error('سجّل الوصول الأول');
    if (arrived && left && left < arrived) return toast.error('المغادرة لازم تبقى بعد الوصول');
    setBusy(true);
    try {
      const res = await transportApi.setTrip(shipmentId, trip.seq, {
        arrivedAt: arrived ? new Date(arrived).toISOString() : null,
        leftAt: left ? new Date(left).toISOString() : null,
      });
      qc.setQueryData(transportKeys.shipment(shipmentId), res);
      await qc.invalidateQueries({ queryKey: ['shipment-accounts'] });
      toast.success('اتسجلت النقلة');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr className="border-b border-line last:border-0">
      <td className="px-3 py-2 font-bold whitespace-nowrap" dir="ltr" style={{ textAlign: 'right' }}>
        {trip.containerNo ?? `حاوية ${trip.seq}`}
      </td>
      <td className="px-3 py-2 text-muted">{TYPE_LABEL[trip.type]}</td>
      <td className="px-3 py-2">
        <input aria-label="وصلت المصنع" type="datetime-local" max={nowLocal()} disabled={!editable} value={arrived} onChange={(e) => setArrived(e.target.value)} className={cellInput} />
      </td>
      <td className="px-3 py-2">
        <input aria-label="غادرت المصنع" type="datetime-local" max={nowLocal()} disabled={!editable || !arrived} value={left} onChange={(e) => setLeft(e.target.value)} className={cellInput} />
      </td>
      <td className="px-3 py-2 whitespace-nowrap">
        {editable && changed ? (
          <Button className="h-9 px-3 text-sm" loading={busy} onClick={save}>
            حفظ
          </Button>
        ) : !trip.arrivedAt ? (
          <Badge>لسه ماوصلتش</Badge>
        ) : trip.atFactory ? (
          <Badge tone="warning">عند المصنع</Badge>
        ) : (
          <Badge tone="success">رجعت</Badge>
        )}
      </td>
    </tr>
  );
}

const claimTotal = (c: TransportClaim) => Number(c.amount) + Number(c.demurrage) + Number(c.itemsTotal);

/**
 * «النقل», as مصاريف التخليص: the supplier and the route (the port to the factory's
 * address), each container's trip in a row (arrived, left), and the suppliers' invoices;
 * beside it, the totals and, for who holds the client's side, the TRUCKING invoice. The
 * بياتات come on the supplier's invoice.
 */
export function TransportTab({ shipment, billing = true }: { shipment: Shipment; billing?: boolean }) {
  const { canAny } = useAuth();
  const { data, isLoading, error } = useShipmentTransport(shipment.id);
  const mine = useMayEdit(shipment);
  const editable = mine && canAny('shipments.operation.update', 'shipments.basic.update');
  const record = canAny('finance.custody.manage', 'finance.bank.record');
  const [claim, setClaim] = useState<TransportClaim | null>(null);
  const [adding, setAdding] = useState(false);

  if (isLoading)
    return (
      <div className="grid h-40 place-items-center text-gold">
        <Spinner className="size-6" />
      </div>
    );
  if (error || !data) return <ErrorBox error={error} />;
  const f = data.finance;
  const live = f ? f.claims.filter((c) => c.approvalStatus !== 'REJECTED') : [];
  const sum = (pick: (c: TransportClaim) => number) => live.reduce((t, c) => t + pick(c), 0);
  const freight = sum((c) => Number(c.amount) - Number(c.freightVat));
  const freightVat = sum((c) => Number(c.freightVat));
  const demurrage = sum((c) => Number(c.demurrage));
  const items = sum((c) => Number(c.itemsTotal));
  const price = f ? Number(f.invoice?.subtotal ?? f.suggested) : 0;
  const cost = f ? Number(f.cost) : 0;
  // the بياتات and receipts go on the client's STATEMENT (إكراميات not)
  const onStatement = sum((c) => Number(c.demurrageBilled ?? c.demurrage) + Number(c.itemsTotal) - Number(c.tipsTotal));
  const atFactory = data.trips.filter((t) => t.atFactory).length;

  return (
    <div className="@container">
      <div className={`grid gap-4 ${f ? '@5xl:grid-cols-[2.2fr_1fr]' : ''}`}>
        <section className="min-w-0 space-y-4 rounded-2xl border border-line p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-gold">النقل{data.supplier ? ` · ${data.supplier.name}` : ''}</h3>
              <p className="text-xs text-muted">{data.supplier ? (data.supplier.byRule ? 'مورد النقل تلقائي من قاعدة المنطقة' : 'مورد النقل متحدد على الشحنة') : 'مفيش مورد نقل للمنطقة دي'}</p>
            </div>
            {atFactory > 0 && <Badge tone="warning">{atFactory === 1 ? 'حاوية عند المصنع' : `${atFactory} حاويات عند المصنع`}</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-sm">
            <span className="text-muted">الطريق:</span>
            <span>
              ميناء <b dir="ltr">{data.route.port ?? '—'}</b>
            </span>
            <span className="text-gold">←</span>
            <span>{data.route.address || data.route.zone || <span className="text-warning">عنوان المصنع مش متسجل</span>}</span>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold">النقلات ({data.trips.length})</h4>
            {data.trips.length ? (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      {['الحاوية', 'النوع', 'وصلت المصنع', 'غادرت المصنع', ''].map((h, i) => (
                        <th key={i} className="px-3 py-2 text-start font-normal">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.trips.map((t) => (
                      <TripRow key={t.seq} shipmentId={shipment.id} trip={t} editable={editable} />
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState compact text="مفيش حاويات على الشحنة." />
            )}
          </div>

          {f && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">فواتير موردين النقل ({f.claims.length})</h4>
                {record && (
                  <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
                    فاتورة مورد
                  </Button>
                )}
              </div>
              {f.claims.length ? (
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs text-muted">
                        {['التاريخ', 'الفاتورة', 'النولون', 'البياتات', 'الإيصالات', 'الإجمالي', ''].map((h, i) => (
                          <th key={i} className="px-3 py-2 text-start font-normal">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {f.claims.map((c) => (
                        <tr key={c.id} onClick={() => setClaim(c)} className={`cursor-pointer border-b border-line last:border-0 hover:bg-gold/5 ${c.approvalStatus === 'REJECTED' ? 'opacity-55' : ''}`}>
                          <td className="px-3 py-2 whitespace-nowrap">{formatDate(c.invoiceDate)}</td>
                          <td className="px-3 py-2 font-bold whitespace-nowrap" dir="ltr" style={{ textAlign: 'right' }}>
                            {c.invoiceNo}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap" dir="ltr" style={{ textAlign: 'right' }}>
                            {money(c.amount)}
                            {c.freightVatIncluded && <span className="text-xs text-muted"> +VAT</span>}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap" dir="ltr" style={{ textAlign: 'right' }}>
                            {money(c.demurrage)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap" dir="ltr" style={{ textAlign: 'right' }}>
                            {money(c.itemsTotal)}
                          </td>
                          <td className="px-3 py-2 font-bold whitespace-nowrap" dir="ltr" style={{ textAlign: 'right' }}>
                            {money(claimTotal(c))}
                          </td>
                          <td className="px-3 py-2">
                            <Badge tone={STATUS[c.approvalStatus].tone}>{STATUS[c.approvalStatus].label}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState compact text="لسه مفيش فاتورة من مورد النقل." />
              )}
            </div>
          )}
        </section>

        {f && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-line p-4 text-sm">
              <h3 className="mb-2 font-bold text-gold">إجمالي النقل</h3>
              <Row label="النولون (من غير الضريبة)" value={money(freight, 'EGP')} />
              {freightVat > 0 && <Row label="ضريبة النولون" value={money(freightVat, 'EGP')} />}
              <Row label="البياتات" value={money(demurrage, 'EGP')} />
              <Row label="الإيصالات" value={money(items, 'EGP')} />
              <Row strong label="الإجمالي للمورد" value={money(freight + freightVat + demurrage + items, 'EGP')} tone="text-gold" />
            </section>
            {billing && (
              <section className="rounded-2xl border border-line p-4 text-sm">
                <h3 className="mb-2 font-bold text-gold">فاتورة البيع</h3>
                <Row label={f.invoice ? <bdi>TRUCKING {f.invoice.invoiceNo}</bdi> : 'سعر العميل (مقترح +15%)'} value={money(price, 'EGP')} />
                <Row label="على كشف العميل (بياتات وإيصالات)" value={money(onStatement, 'EGP')} />
                <Row strong label="ربح النقل" value={money(price - cost, 'EGP')} tone={price - cost >= 0 ? 'text-success' : 'text-danger'} />
                {!f.invoice && <p className="mt-1 text-xs text-muted">فاتورة النقل بتطلع مع فواتير الشحنة من «إصدار الفواتير».</p>}
              </section>
            )}
          </div>
        )}
      </div>

      <ClaimDrawer
        claim={claim}
        open={!!claim || adding}
        shipment={{ id: shipment.id, fileNo: shipment.fileNo, supplierId: data.supplier?.id }}
        onClose={() => {
          setClaim(null);
          setAdding(false);
        }}
      />
    </div>
  );
}
