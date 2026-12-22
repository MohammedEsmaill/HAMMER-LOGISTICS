import { useQueryClient } from '@tanstack/react-query';
import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { money } from './api';
import { custodyRequestsApi, custodyRequestsKey, REQUEST_TONE, useShipmentCustodyRequests } from './custody-requests-api';

/**
 * «طلب عهدة» on a shipment: the operation team asks for the clearer's custody (the
 * amount and why); the shipment's file, certificate and clearer go with it. It sees the
 * shipment's open custodies and its requests, not the clearer's balance.
 */
export function CustodyRequestButton({ shipmentId }: { shipmentId: number }) {
  const { can } = useAuth();
  const allowed = can('custody.request');
  const [open, setOpen] = useState(false);
  if (!allowed) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-sm hover:border-gold/60 hover:text-gold"
      >
        <HandCoins className="size-4" /> طلب عهدة
      </button>
      <CustodyRequestDrawer shipmentId={shipmentId} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function CustodyRequestDrawer({ shipmentId, open, onClose }: { shipmentId: number; open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data } = useShipmentCustodyRequests(shipmentId, open);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const waiting = data?.requests.find((r) => r.status === 'PENDING' || r.status === 'APPROVED');

  const refresh = () => queryClient.invalidateQueries({ queryKey: custodyRequestsKey });
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      toast.success(done);
      await refresh();
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy(false);
    }
  };
  // a custody still open on the shipment: asked first whether a new one is wanted
  const [asking, setAsking] = useState(false);
  const send = async (confirmed = false) => {
    const p: Record<string, string> = {};
    if (!(Number(amount) > 0)) p.amount = 'أدخل المبلغ';
    if (reason.trim().length < 3) p.reason = 'اكتب سبب الطلب';
    setProblems(p);
    if (Object.keys(p).length) return;
    if (!confirmed && data?.openCustodies.length) return setAsking(true);
    if (await run(() => custodyRequestsApi.create({ shipmentId, amount: Number(amount), reason: reason.trim() }), 'أُرسل الطلب إلى المراجع العام')) {
      setAmount('');
      setReason('');
      onClose();
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="طلب عهدة للمستخلص"
      subtitle="يصل إلى المراجع العام"
      footer={
        !waiting && data?.shipment.clearer ? (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button loading={busy} onClick={() => void send()}>
              إرسال الطلب
            </Button>
          </div>
        ) : undefined
      }
    >
      {data && (
        <div className="space-y-5">
          <section>
            <p className="mb-2 text-xs font-bold text-gold">من الشحنة</p>
            <dl className="grid grid-cols-2 gap-x-5 gap-y-2 rounded-2xl border border-line bg-surface-2 p-4 text-sm">
              <Info label="الملف" value={<span dir="ltr">{data.shipment.fileNo}</span>} />
              <Info label="رقم الشهادة" value={data.shipment.certificateNo ? <span dir="ltr">{data.shipment.certificateNo}</span> : 'غير مسجّل'} />
              <Info label="العميل" value={data.shipment.client.name} />
              <Info label="المستخلص" value={data.shipment.clearer?.fullName ?? 'لا يوجد'} />
            </dl>
          </section>
          <section>
            <p className="mb-2 text-xs font-bold text-gold">العهد المفتوحة على الشحنة</p>
            {data.openCustodies.length ? (
              <ul className="divide-y divide-line rounded-2xl border border-line text-sm">
                {data.openCustodies.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <span dir="ltr">{c.custodyNo}</span>
                    <span className="text-muted">{formatDate(c.issueDate)}</span>
                    <b dir="ltr">{money(c.amount, 'EGP')}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">لا توجد عهد مفتوحة</p>
            )}
          </section>
          {waiting ? (
            <section className="space-y-2 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <b>طلب بمبلغ {money(waiting.amount, 'EGP')}</b>
                <Badge tone={REQUEST_TONE[waiting.status]}>{waiting.statusLabel}</Badge>
              </div>
              <p className="text-muted">{waiting.reason}</p>
              {waiting.approvedAmount && <p>المعتمد: {money(waiting.approvedAmount, 'EGP')}</p>}
              {waiting.status === 'PENDING' && waiting.requestedBy.id === user?.id && (
                <Button variant="ghost" className="h-9 px-3 text-sm" loading={busy} onClick={() => void run(() => custodyRequestsApi.cancel(waiting.id, waiting.version), 'أُلغي الطلب')}>
                  إلغاء الطلب
                </Button>
              )}
            </section>
          ) : !data.shipment.clearer ? (
            <p className="text-sm text-danger">لا يوجد مستخلص على الشحنة: حدّده أولاً.</p>
          ) : (
            <section className="space-y-4">
              <TextField label="المبلغ المطلوب" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              <TextField label="سبب الطلب" maxLength={300} placeholder="مثال: رسوم الإفراج والكشف" value={reason} error={problems.reason} onChange={(e) => setReason(e.target.value)} />
            </section>
          )}
          {error ? <ErrorBox error={error} /> : null}
          {data.requests.filter((r) => r !== waiting).length > 0 && (
            <section>
              <p className="mb-2 text-xs font-bold text-gold">الطلبات السابقة</p>
              <ul className="divide-y divide-line rounded-2xl border border-line text-sm">
                {data.requests
                  .filter((r) => r !== waiting)
                  .map((r) => (
                    <li key={r.id} className="space-y-1 px-4 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          {money(r.approvedAmount ?? r.amount, 'EGP')}
                          {r.custody && (
                            <span className="text-muted" dir="ltr">
                              {' '}
                              · {r.custody.custodyNo}
                            </span>
                          )}
                        </span>
                        <Badge tone={REQUEST_TONE[r.status]}>{r.statusLabel}</Badge>
                      </div>
                      {(r.rejectionReason || r.reviewNote) && <p className="text-xs text-muted">{r.rejectionReason ?? r.reviewNote}</p>}
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <ConfirmDialog
        open={asking}
        title={(data?.openCustodies.length ?? 0) > 1 ? 'على الشحنة عهد مفتوحة' : 'على الشحنة عهدة مفتوحة'}
        message={
          <>
            {data?.openCustodies.map((c) => (
              <span key={c.id} className="block">
                <bdi dir="ltr">{c.custodyNo}</bdi> بمبلغ <bdi dir="ltr">{money(c.amount, 'EGP')}</bdi> من {formatDate(c.issueDate)} ولم تُصفَّ بعد.
              </span>
            ))}
            <span className="mt-1 block">هل تريد طلب عهدة جديدة؟</span>
          </>
        }
        confirmLabel="إرسال الطلب"
        cancelLabel="رجوع"
        danger={false}
        onConfirm={() => send(true)}
        onClose={() => setAsking(false)}
      />
    </Drawer>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
