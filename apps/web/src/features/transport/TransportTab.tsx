import { useQueryClient } from '@tanstack/react-query';
import { Lock, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { Spinner } from '@/components/ui/Spinner';
import { toastError } from '@/lib/mutations';
import { toast } from 'sonner';
import { formatDate } from '@/lib/format';
import { money, STATUS } from '../finance/api';
import type { Shipment } from '../shipments/api';
import { useMayEdit } from '../shipments/may-work-on';
import { transportApi, transportKeys, useShipmentTransport, useSupplierBalances, type ShipmentTransport, type TransportClaim, type Trip } from './api';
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

/** A trip time for who only reads it: day/month and the hour. */
function Time({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-muted">—</span>;
  const d = new Date(iso);
  return (
    <span dir="ltr" className="whitespace-nowrap">
      {d.toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: true })}
    </span>
  );
}

/** The accountant changes the shipment's transport supplier, or puts it back on the zone's rule. */
function SupplierPicker({ shipmentId, data, onDone }: { shipmentId: number; data: ShipmentTransport; onDone: () => void }) {
  const qc = useQueryClient();
  const { data: suppliers = [] } = useSupplierBalances();
  const [value, setValue] = useState<string>(data.supplier && !data.supplier.byRule ? String(data.supplier.id) : 'AUTO');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const res = await transportApi.setShipmentSupplier(shipmentId, value === 'AUTO' ? null : Number(value));
      qc.setQueryData(transportKeys.shipment(shipmentId), res);
      toast.success('تم تغيير مورد النقل');
      onDone();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-64">
        <SelectField
          label="مورد النقل"
          options={[{ value: 'AUTO', label: 'تلقائي وفقاً لمنطقة المصنع' }, ...suppliers.filter((s) => s.isActive || String(s.id) === value).map((s) => ({ value: String(s.id), label: s.name }))]}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </div>
      <Button className="h-11 px-4" loading={busy} onClick={save}>
        حفظ
      </Button>
      <Button variant="ghost" className="h-11 px-4" onClick={onDone}>
        إلغاء
      </Button>
    </div>
  );
}

/** Where a container is, from its three times. */
const tripState = (t: Trip) =>
  t.leftAt
    ? { label: 'غادرت المصنع', tone: 'success' as const }
    : t.arrivedAt
      ? { label: 'داخل المصنع', tone: 'warning' as const }
      : t.portLeftAt
        ? { label: 'في الطريق', tone: 'info' as const }
        : { label: 'في الميناء', tone: 'muted' as const };

/** One container's trip, a table row: when it left the port, arrived at the factory and left it. */
function TripRow({ shipmentId, trip, editable }: { shipmentId: number; trip: Trip; editable: boolean }) {
  const qc = useQueryClient();
  const [port, setPort] = useState(local(trip.portLeftAt));
  const [arrived, setArrived] = useState(local(trip.arrivedAt));
  const [left, setLeft] = useState(local(trip.leftAt));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setPort(local(trip.portLeftAt));
    setArrived(local(trip.arrivedAt));
    setLeft(local(trip.leftAt));
  }, [trip.portLeftAt, trip.arrivedAt, trip.leftAt]);
  const changed = port !== local(trip.portLeftAt) || arrived !== local(trip.arrivedAt) || left !== local(trip.leftAt);

  const save = async () => {
    if (arrived && !port) return toast.error('يجب تسجيل الخروج من الميناء أولاً');
    if (left && !arrived) return toast.error('يجب تسجيل الوصول إلى المصنع أولاً');
    if (port && arrived && arrived < port) return toast.error('لا يمكن أن يسبق الوصول إلى المصنع الخروج من الميناء');
    if (arrived && left && left < arrived) return toast.error('لا يمكن أن تسبق المغادرة الوصول إلى المصنع');
    setBusy(true);
    try {
      const res = await transportApi.setTrip(shipmentId, trip.seq, {
        portLeftAt: port ? new Date(port).toISOString() : null,
        arrivedAt: arrived ? new Date(arrived).toISOString() : null,
        leftAt: left ? new Date(left).toISOString() : null,
      });
      qc.setQueryData(transportKeys.shipment(shipmentId), res);
      await qc.invalidateQueries({ queryKey: ['shipment-accounts'] });
      toast.success('تم حفظ مواعيد النقلة');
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
        {editable ? <input aria-label="الخروج من الميناء" type="datetime-local" max={nowLocal()} value={port} onChange={(e) => setPort(e.target.value)} className={cellInput} /> : <Time iso={trip.portLeftAt} />}
      </td>
      <td className="px-3 py-2">
        {editable ? <input aria-label="الوصول إلى المصنع" type="datetime-local" max={nowLocal()} disabled={!port} value={arrived} onChange={(e) => setArrived(e.target.value)} className={cellInput} /> : <Time iso={trip.arrivedAt} />}
      </td>
      <td className="px-3 py-2">
        {editable ? <input aria-label="المغادرة من المصنع" type="datetime-local" max={nowLocal()} disabled={!arrived} value={left} onChange={(e) => setLeft(e.target.value)} className={cellInput} /> : <Time iso={trip.leftAt} />}
      </td>
      <td className="px-3 py-2 whitespace-nowrap">
        {editable && changed ? (
          <Button className="h-9 px-3 text-sm" loading={busy} onClick={save}>
            حفظ
          </Button>
        ) : (
          <Badge tone={tripState(trip).tone}>{tripState(trip).label}</Badge>
        )}
      </td>
    </tr>
  );
}

/**
 * A special-case client's (حالة خاصة) transport: the client's own trucks and money, so
 * each container is only marked transported (no times, no supplier's invoice); the first
 * one marks the shipment released («تم الصرف»).
 */
function SpecialTransport({ shipment, trips, editable }: { shipment: Shipment; trips: Trip[]; editable: boolean }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<number | null>(null);
  const mark = async (t: Trip) => {
    setBusy(t.seq);
    try {
      const res = await transportApi.setTrip(shipment.id, t.seq, { notes: 'تم النقل' });
      qc.setQueryData(transportKeys.shipment(shipment.id), res);
      await qc.invalidateQueries({ queryKey: ['shipments'] });
      toast.success('تم تسجيل النقل');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="space-y-3 rounded-2xl border border-line p-4">
      <div>
        <h3 className="text-lg font-bold text-gold">النقل</h3>
        <p className="text-xs text-muted">عميل حالة خاصة: النقل على العميل. سجّل نقل كل حاوية فقط، بدون مواعيد ولا فاتورة مورد، وأول تسجيل يجعل الشحنة «{shipment.stages.at(-1)?.label ?? 'تم الصرف'}».</p>
      </div>
      {trips.length ? (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                {['الحاوية', 'النوع', ''].map((h, i) => (
                  <th key={i} className="px-3 py-2 text-start font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trips.map((t) => (
                <tr key={t.seq} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 font-bold" dir="ltr" style={{ textAlign: 'right' }}>
                    {t.containerNo ?? `حاوية ${t.seq}`}
                  </td>
                  <td className="px-3 py-2 text-muted">{TYPE_LABEL[t.type]}</td>
                  <td className="px-3 py-2 text-end">
                    {t.notes ? (
                      <Badge tone="success">تم النقل</Badge>
                    ) : editable ? (
                      <Button className="h-9 px-3 text-sm" loading={busy === t.seq} onClick={() => mark(t)}>
                        تم النقل
                      </Button>
                    ) : (
                      <Badge tone="muted">لم يُنقل</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState compact text="لا توجد حاويات على الشحنة." />
      )}
    </section>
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
  // the invoices are out: the supplier and its invoices wait for the account to be reopened
  const billed = !!data?.billed;
  const [claim, setClaim] = useState<TransportClaim | null>(null);
  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState(false);

  if (isLoading)
    return (
      <div className="grid h-40 place-items-center text-gold">
        <Spinner className="size-6" />
      </div>
    );
  if (error || !data) return <ErrorBox error={error} />;
  if (shipment.client.specialCase) return <SpecialTransport shipment={shipment} trips={data.trips} editable={editable} />;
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
          {f && (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-gold">النقل{data.supplier ? ` · ${data.supplier.name}` : ''}</h3>
              <p className="text-xs text-muted">{data.supplier ? (data.supplier.byRule ? 'تم تحديد مورد النقل تلقائياً وفقاً لمنطقة المصنع' : 'تم تحديد مورد النقل على الشحنة') : 'لا يوجد مورد نقل لمنطقة المصنع'}</p>
            </div>
            <div className="flex items-center gap-2">
              {atFactory > 0 && <Badge tone="warning">{atFactory === 1 ? 'حاوية داخل المصنع' : `${atFactory} حاويات داخل المصنع`}</Badge>}
              {record && !billed && !picking && (
                <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setPicking(true)}>
                  تغيير المورد
                </Button>
              )}
            </div>
          </div>
          )}
          {f && picking && <SupplierPicker shipmentId={shipment.id} data={data} onDone={() => setPicking(false)} />}
          {f && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-sm">
            <span className="text-muted">خط السير:</span>
            <span>
              ميناء <b dir="ltr">{data.route.port ?? '—'}</b>
            </span>
            <span className="text-gold">←</span>
            <span>{data.route.address || data.route.zone || <span className="text-warning">عنوان المصنع غير مسجل</span>}</span>
          </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold">النقلات ({data.trips.length})</h4>
              {billed && editable && (
                <span className="flex items-center gap-1 text-xs text-muted">
                  <Lock className="size-3.5" /> التواريخ مقفلة بعد صدور الفواتير
                </span>
              )}
            </div>
            {data.trips.length ? (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      {['الحاوية', 'النوع', 'الخروج من الميناء', 'الوصول إلى المصنع', 'المغادرة من المصنع', 'الحالة'].map((h, i) => (
                        <th key={i} className="px-3 py-2 text-start font-normal">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.trips.map((t) => (
                      <TripRow key={t.seq} shipmentId={shipment.id} trip={t} editable={editable && !billed} />
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState compact text="لا توجد حاويات على الشحنة." />
            )}
          </div>

          {f && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">فواتير موردي النقل ({f.claims.length})</h4>
                {record && !billed && (
                  <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
                    فاتورة مورد
                  </Button>
                )}
                {record && billed && (
                  <span className="flex items-center gap-1 text-xs text-muted">
                    <Lock className="size-3.5" /> صدرت فواتير الشحنة: يُعاد فتح الحساب للتعديل
                  </span>
                )}
              </div>
              {f.claims.length ? (
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs text-muted">
                        {['التاريخ', 'رقم الفاتورة', 'النولون', 'البياتات', 'الإيصالات', 'الإجمالي', ''].map((h, i) => (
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
                <EmptyState compact text="لا توجد فواتير من مورد النقل حتى الآن." />
              )}
            </div>
          )}
        </section>

        {f && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-line p-4 text-sm">
              <h3 className="mb-2 font-bold text-gold">إجمالي النقل</h3>
              <Row label="النولون (غير شامل الضريبة)" value={money(freight, 'EGP')} />
              {freightVat > 0 && <Row label="ضريبة النولون" value={money(freightVat, 'EGP')} />}
              <Row label="البياتات" value={money(demurrage, 'EGP')} />
              <Row label="الإيصالات" value={money(items, 'EGP')} />
              <Row strong label="الإجمالي المستحق للمورد" value={money(freight + freightVat + demurrage + items, 'EGP')} tone="text-gold" />
            </section>
            {billing && (
              <section className="rounded-2xl border border-line p-4 text-sm">
                <h3 className="mb-2 font-bold text-gold">فاتورة البيع</h3>
                <Row label={f.invoice ? <bdi>TRUCKING {f.invoice.invoiceNo}</bdi> : 'سعر العميل (المقترح: التكلفة + 15%)'} value={money(price, 'EGP')} />
                <Row label="المُحمَّل على كشف العميل (بياتات وإيصالات)" value={money(onStatement, 'EGP')} />
                <Row strong label="ربح النقل" value={money(price - cost, 'EGP')} tone={price - cost >= 0 ? 'text-success' : 'text-danger'} />
                {!f.invoice && <p className="mt-1 text-xs text-muted">تصدر فاتورة النقل مع فواتير الشحنة عند «إصدار الفواتير».</p>}
              </section>
            )}
          </div>
        )}
      </div>

      <ClaimDrawer
        claim={claim}
        open={!!claim || adding}
        shipment={{ id: shipment.id, fileNo: shipment.fileNo, supplierId: data.supplier?.id, containers: data.trips.length }}
        onClose={() => {
          setClaim(null);
          setAdding(false);
        }}
      />
    </div>
  );
}
