import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { financeKeys, money } from './api';
import { accountIcon } from './custody-api';
import {
  custodyRequestsApi,
  custodyRequestsKey,
  REQUEST_TONE,
  useCustodyPayAccounts,
  useWaitingCustodyRequests,
  type WaitingCustodyRequest,
} from './custody-requests-api';

const DAY_MS = 86_400_000;
function since(iso: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS));
  if (days === 0) return 'اليوم';
  if (days === 1) return 'يوم';
  if (days === 2) return 'يومان';
  return days <= 10 ? `${days} أيام` : `${days} يومًا`;
}

/**
 * «طلبات العهد»: the custodies asked for from the shipments. The general auditor opens
 * one, changes the amount and how, and gives it, sends it to the treasury or refuses
 * it; the treasury pays those sent to it; who asked follows their own.
 */
export function CustodyRequestsTable({ search = '' }: { search?: string }) {
  const { data = [], isLoading, error } = useWaitingCustodyRequests();
  const [opened, setOpened] = useState<WaitingCustodyRequest | null>(null);
  const q = search.trim().toLowerCase();
  const rows = data.filter(
    (r) => !q || [r.shipment.fileNo, r.shipment.certificateNo, r.clearer.fullName, r.reason, r.amount, r.requestedBy.name].some((v) => v && v.toLowerCase().includes(q)),
  );
  const columns: Column<WaitingCustodyRequest>[] = [
    {
      header: 'الشحنة',
      cell: (r) => (
        <div>
          <Link to={`/shipments/${r.shipment.id}`} className="font-medium hover:text-gold" dir="ltr">
            {r.shipment.fileNo}
          </Link>
          <div className="text-xs text-muted">{r.shipment.client.name}</div>
        </div>
      ),
    },
    { header: 'الشهادة', cell: (r) => (r.shipment.certificateNo ? <span dir="ltr">{r.shipment.certificateNo}</span> : '—') },
    { header: 'المستخلص', cell: (r) => r.clearer.fullName },
    {
      header: 'المبلغ',
      cell: (r) => (
        <div dir="ltr" className="text-start">
          {money(r.approvedAmount ?? r.amount, 'EGP')}
          {r.approvedAmount && r.approvedAmount !== r.amount && <div className="text-xs text-muted line-through">{money(r.amount, 'EGP')}</div>}
        </div>
      ),
    },
    { header: 'السبب', cell: (r) => <span className="line-clamp-2 max-w-56">{r.reason}</span> },
    { header: 'طلبها', cell: (r) => r.requestedBy.name },
    { header: 'منذ', cell: (r) => <span title={formatDate(r.createdAt)}>{since(r.createdAt)}</span> },
    { header: 'الحالة', cell: (r) => <Badge tone={REQUEST_TONE[r.status]}>{r.statusLabel}</Badge> },
    {
      header: '',
      cell: (r) =>
        r.canReview || r.canPay ? (
          <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setOpened(r)}>
            {r.canReview ? 'مراجعة' : 'صرف'}
          </Button>
        ) : null,
    },
  ];
  return (
    <>
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} loading={isLoading} error={error} empty="لا توجد طلبات عهد معلقة" minWidth={1100} />
      <ReviewDrawer request={opened} onClose={() => setOpened(null)} />
    </>
  );
}

function ReviewDrawer({ request, onClose }: { request: WaitingCustodyRequest | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const reviewing = !!request?.canReview;
  const { data: accounts = [] } = useCustodyPayAccounts(!!request && reviewing);
  const [amount, setAmount] = useState('');
  const [byBank, setByBank] = useState(true);
  const [accountId, setAccountId] = useState('');
  const [beneficiaryId, setBeneficiaryId] = useState('');
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!request) return;
    setAmount(String(Number(request.approvedAmount ?? request.amount)));
    setByBank(true);
    setAccountId('');
    setBeneficiaryId(request.clearerAccounts?.length === 1 ? String(request.clearerAccounts[0].id) : '');
    setNote('');
    setRejecting(false);
    setReason('');
    setProblems({});
    setError(null);
  }, [request]);

  if (!request) return null;
  const box = accounts.find((a) => a.type === 'CASH');
  const banks = accounts.filter((a) => a.type === 'BANK');
  const source = byBank ? accountId : box ? String(box.id) : '';

  const done = async (fn: () => Promise<unknown>, message: string, key: string) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      toast.success(message);
      await Promise.all([queryClient.invalidateQueries({ queryKey: custodyRequestsKey }), queryClient.invalidateQueries({ queryKey: financeKeys.all })]);
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  };
  const check = () => {
    const p: Record<string, string> = {};
    if (!(Number(amount) > 0)) p.amount = 'أدخل المبلغ';
    if (!source) p.account = byBank ? 'اختر الحساب البنكي' : 'خزنة الجنيه غير موجودة';
    if (byBank && !beneficiaryId) p.beneficiary = 'اختر حساب المستخلص';
    setProblems(p);
    return !Object.keys(p).length;
  };
  const body = () => ({
    version: request.version,
    amount: Number(amount),
    sourceAccountId: Number(source),
    beneficiaryId: byBank ? Number(beneficiaryId) : undefined,
    note: note.trim() || undefined,
  });

  const position = request.clearerPosition;
  return (
    <Drawer
      open
      onClose={onClose}
      title={`طلب عهدة · ${request.shipment.fileNo}`}
      subtitle={`أرسله: ${request.requestedBy.name} · ${since(request.createdAt)}`}
      width="max-w-2xl"
      footer={
        rejecting ? (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRejecting(false)}>
              رجوع
            </Button>
            <Button
              variant="danger"
              loading={busy === 'reject'}
              onClick={() =>
                reason.trim().length < 3 ? setProblems({ reason: 'اكتب سبب الرفض' }) : void done(() => custodyRequestsApi.reject(request.id, request.version, reason.trim()), 'رُفض الطلب', 'reject')
              }
            >
              تأكيد الرفض
            </Button>
          </div>
        ) : reviewing ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="danger" onClick={() => setRejecting(true)}>
              رفض
            </Button>
            <Button loading={busy === 'pay'} onClick={() => check() && void done(() => custodyRequestsApi.pay(request.id, body()), 'صُرفت العهدة', 'pay')}>
              اعتماد وصرف
            </Button>
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button loading={busy === 'pay'} onClick={() => void done(() => custodyRequestsApi.pay(request.id, { version: request.version }), 'صُرفت العهدة', 'pay')}>
              صرف العهدة
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-2 gap-x-5 gap-y-2 rounded-2xl border border-line bg-surface-2 p-4 text-sm">
          <Info label="الشهادة" value={request.shipment.certificateNo ? <span dir="ltr">{request.shipment.certificateNo}</span> : 'غير مسجّلة'} />
          <Info label="المستخلص" value={request.clearer.fullName} />
          <Info label="المطلوب" value={<span dir="ltr">{money(request.amount, 'EGP')}</span>} />
          <Info label="السبب" value={request.reason} />
          {position && <Info label="رصيد المستخلص" value={<span dir="ltr">{money(position.net, 'EGP')}</span>} />}
          {position && <Info label="عهده المفتوحة" value={`${position.openCount} · ${money(position.openTotal, 'EGP')}`} />}
        </dl>
        {/* the shipment's own open custodies: one, several, or none at all */}
        {request.openCustodies &&
          (request.openCustodies.length ? (
            <div className="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
              <b>⚠ على نفس الشحنة {request.openCustodies.length > 1 ? `${request.openCustodies.length} عهد مفتوحة` : 'عهدة مفتوحة'}:</b>
              {request.openCustodies.map((c) => (
                <div key={c.id}>
                  <bdi dir="ltr">{c.custodyNo}</bdi> · <bdi dir="ltr">{money(c.amount, 'EGP')}</bdi> · من {formatDate(c.issueDate)} (لم تُصفَّ)
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">✓ لا توجد عهدة مفتوحة على هذه الشحنة</p>
          ))}
        {rejecting ? (
          <TextField label="سبب الرفض" autoFocus maxLength={300} value={reason} error={problems.reason} onChange={(e) => setReason(e.target.value)} />
        ) : reviewing ? (
          <div className="space-y-4">
            <TextField
              label="المبلغ المعتمد"
              dir="ltr"
              inputMode="decimal"
              value={amount}
              error={problems.amount}
              hint={Number(amount) !== Number(request.amount) ? `المطلوب ${money(request.amount, 'EGP')}` : undefined}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
            />
            <div>
              <div className="mb-1.5 text-sm font-medium text-muted">طريقة الصرف</div>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup">
                {(
                  [
                    [true, 'تحويل لحساب المستخلص'],
                    [false, 'نقدي من الخزنة'],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={byBank === v}
                    onClick={() => setByBank(v)}
                    className={`focus-ring rounded-lg px-3 py-2 text-sm font-semibold ${byBank === v ? 'gold-fill' : 'text-muted hover:text-ink'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {byBank ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectField
                  label="حُوّل من"
                  placeholder="اختر الحساب البنكي"
                  options={banks.map((a) => ({ value: a.id, label: `${a.name} · ${money(a.balance, 'EGP')}` }))}
                  value={accountId}
                  error={problems.account}
                  onChange={(e) => setAccountId(e.target.value)}
                />
                <SelectField
                  label="حساب المستخلص"
                  placeholder={request.clearerAccounts?.length ? 'اختر الحساب' : 'لا توجد حسابات للمستخلص'}
                  options={(request.clearerAccounts ?? []).map((b) => ({ value: b.id, label: `${accountIcon(b)} ${b.bankName ?? b.name} · ${b.accountNumber ?? ''}` }))}
                  value={beneficiaryId}
                  error={problems.beneficiary}
                  onChange={(e) => setBeneficiaryId(e.target.value)}
                />
              </div>
            ) : (
              <p className="text-sm text-muted">
                من {box?.name ?? 'خزنة الجنيه'}
                {box && (
                  <>
                    {' '}
                    · الرصيد <b dir="ltr">{money(box.balance, 'EGP')}</b>
                  </>
                )}
                {problems.account && <span className="ms-2 text-danger">{problems.account}</span>}
              </p>
            )}
            <TextField label="ملاحظة للتشغيل (اختياري)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            <p className="border-s-2 border-gold/50 ps-3 text-xs text-muted">
              <b className="text-ink">عند الصرف الآن:</b> تُسجَّل عهدة المستخلص وتتحرك الأرصدة (الحساب، المستخلص، الشحنة)، ويُسجَّل أنك نفّذت وراجعت، ثم تنتقل لمدير الحسابات للاعتماد النهائي.
            </p>
          </div>
        ) : (
          <dl className="grid grid-cols-2 gap-x-5 gap-y-2 rounded-2xl border border-gold/40 p-4 text-sm">
            <Info label="المعتمد" value={<b dir="ltr">{money(request.approvedAmount ?? request.amount, 'EGP')}</b>} />
            <Info label="اعتمده" value={request.reviewedBy?.name ?? '—'} />
            <Info label="من" value={request.sourceAccount?.name ?? '—'} />
            <Info label="إلى" value={request.beneficiary ? `${request.beneficiary.bankName ?? request.beneficiary.name} · ${request.beneficiary.accountNumber ?? ''}` : 'نقدي'} />
            {request.reviewNote && <Info label="ملاحظة" value={request.reviewNote} />}
          </dl>
        )}
        {error ? <ErrorBox error={error} /> : null}
      </div>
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
