import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { toastError } from '@/lib/mutations';
import { toast } from 'sonner';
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

function Stat({ label, value, tone, hint }: { label: string; value: string; tone?: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-xl font-bold ${tone ?? ''}`} dir="ltr" style={{ textAlign: 'right' }}>
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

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

  const nights = trip.nights;
  return (
    <div
      className={`grid items-end gap-3 rounded-2xl border p-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,1fr)] ${nights > 0 ? 'border-warning/40 bg-warning/5' : 'border-line'}`}
    >
      <div>
        <div className="font-bold" dir="ltr" style={{ textAlign: 'right' }}>
          {trip.containerNo ?? `حاوية ${trip.seq}`}
        </div>
        <div className="text-xs text-muted">{TYPE_LABEL[trip.type]}</div>
      </div>
      <TextField label="وصلت المصنع" type="datetime-local" max={nowLocal()} disabled={!editable} value={arrived} onChange={(e) => setArrived(e.target.value)} />
      <TextField label="غادرت المصنع" type="datetime-local" max={nowLocal()} disabled={!editable || !arrived} value={left} onChange={(e) => setLeft(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2 pb-2">
        {!trip.arrivedAt ? (
          <Badge>لسه ماوصلتش</Badge>
        ) : nights > 0 ? (
          <Badge tone="warning">
            {trip.atFactory ? 'لحد دلوقتي ' : ''}بياتة {nights} {nights === 1 ? 'ليلة' : 'ليالي'}
          </Badge>
        ) : (
          <Badge tone="success">{trip.atFactory ? 'عند المصنع' : 'بدون بياتة'}</Badge>
        )}
        {editable && changed && (
          <Button className="h-9 px-3 text-sm" loading={busy} onClick={save}>
            حفظ
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * «النقل»: each container's trip to the factory (when it arrived and left) and the nights
 * it waited, counted from the factory's unloading hours; for the accounts, the transport
 * suppliers' invoices and the price suggested for the TRUCKING invoice.
 */
/** `billing` false: the costs only, without the client's price, statement or profit. */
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
  const price = f ? Number(f.invoice?.subtotal ?? f.suggested) : 0;
  // the freight without its VAT
  const cost = f ? Number(f.cost) : 0;
  // the بياتات and receipts go on the client's STATEMENT (إكراميات not)
  const onStatement = f ? f.claims.filter((c) => c.approvalStatus !== 'REJECTED').reduce((t, c) => t + Number(c.demurrageBilled ?? c.demurrage) + Number(c.itemsTotal) - Number(c.tipsTotal), 0) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <span>
          <span className="text-muted">مورد النقل: </span>
          <b>{data.supplier ? data.supplier.name : '—'}</b>
          {data.supplier?.byRule && <span className="text-muted"> (تلقائي)</span>}
        </span>
        <span>
          <span className="text-muted">الطريق: </span>
          {data.route.port ?? '—'} ← {data.route.zone ?? 'المنطقة مش متسجلة على المصنع'}
        </span>
        <span>
          <span className="text-muted">مواعيد التعتيق: </span>
          <span dir="ltr">
            {data.hours.from} – {data.hours.to}
          </span>
          {!data.hours.own && <span className="text-warning"> (افتراضي: المصنع ملوش مواعيد)</span>}
        </span>
      </div>

      {f && (
        <div className={`grid gap-3 sm:grid-cols-2 ${billing ? 'lg:grid-cols-4' : ''}`}>
          {billing && <Stat label={f.invoice ? `فاتورة النقل ${f.invoice.invoiceNo}` : 'سعر العميل (مقترح +15%)'} value={money(f.invoice?.subtotal ?? f.suggested, 'EGP')} tone="text-gold" />}
          <Stat label="النولون (من غير الضريبة)" value={money(cost, 'EGP')} />
          {billing && <Stat label="بياتات وإيصالات على كشف العميل" value={money(onStatement, 'EGP')} tone={onStatement ? 'text-warning' : undefined} />}
          {billing && <Stat label="ربح النقل" value={money(price - cost, 'EGP')} tone={price - cost >= 0 ? 'text-success' : 'text-danger'} />}
        </div>
      )}

      <section className="space-y-3">
        <h3 className="font-semibold text-gold">النقلات</h3>
        {data.trips.length ? (
          data.trips.map((t) => <TripRow key={t.seq} shipmentId={shipment.id} trip={t} editable={editable} />)
        ) : (
          <EmptyState compact text="مفيش حاويات على الشحنة." />
        )}
      </section>

      {f && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gold">فواتير موردين النقل</h3>
            {record && (
              <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
                فاتورة مورد
              </Button>
            )}
          </div>
          {f.claims.length ? (
            <div className="divide-y divide-line rounded-2xl border border-line">
              {f.claims.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setClaim(c)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-start hover:bg-gold/5"
                >
                  <span>
                    <b>{c.supplier.name}</b> · فاتورة <span dir="ltr">{c.invoiceNo}</span>
                    <span className="text-muted"> · {c.invoiceDate.slice(0, 10)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    {Number(c.amount) > 0 && <span className="text-sm">نولون <b dir="ltr">{money(c.amount)}</b>{c.freightVatIncluded && <span className="text-muted"> شامل ضريبة</span>}</span>}
                    {Number(c.demurrage) > 0 && <span className="text-sm text-warning">بياتات {money(c.demurrage)}</span>}
                    {Number(c.itemsTotal) > 0 && <span className="text-sm text-muted">إيصالات {money(c.itemsTotal)}</span>}
                    <Badge tone={STATUS[c.approvalStatus].tone}>{STATUS[c.approvalStatus].label}</Badge>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState compact text="لسه مفيش فاتورة من مورد النقل." />
          )}
        </section>
      )}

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
