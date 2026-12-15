import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Landmark } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { accountApi, type DepositStatus } from './account-api';
import { financeKeys, money, today, type Currency } from './api';

export interface AwaitingDeposit {
  id: number;
  version: number;
  method: 'TRANSFER' | 'CHEQUE';
  currency: Currency;
  amount: string;
  collectionDate: string;
  chequeNo: string | null;
  chequeDueDate: string | null;
  reference: string | null;
  client: { id: number; name: string };
  account: { id: number; name: string };
  // its bills of lading and certificate: for the search only
  shipment: { id: number; fileNo: string; hblNumber?: string | null; mblNumber?: string | null; certificateNo?: string | null } | null;
  createdAt: string;
  recordedBy: { id: number; name: string };
  /** the accounts manager, financial relations, or who recorded it */
  canConfirm: boolean;
}

const AWAITING_KEY = [...financeKeys.all, 'deposits', 'awaiting'] as const;

/** The transfers and cheques whose deposit is not confirmed yet, oldest first. */
export const AWAITING_READ = ['finance.collections.deposit', 'finance.collections.manage', 'finance.review', 'finance.manager_approve', 'finance.approve'] as const;

export const useAwaitingDeposits = (enabled: boolean) =>
  useQuery({
    queryKey: AWAITING_KEY,
    queryFn: () => api.get<AwaitingDeposit[]>('/finance/collections/awaiting'),
    enabled,
  });

const days = (iso: string) => Math.max(0, Math.round((Date.parse(today()) - Date.parse(iso.slice(0, 10))) / 86_400_000));
const what = (d: { method: string; chequeNo: string | null }) => (d.method === 'CHEQUE' ? `شيك ${d.chequeNo ?? ''}`.trim() : 'تحويل');

/**
 * «تأكيد الإيداع» and «ارتد / لم يُودَع» on a transfer or a cheque waiting for its deposit,
 * and «إلغاء التأكيد» for who confirmed it: the accounts manager and financial relations.
 */
export function DepositButtons({
  doc,
  status,
  byId,
  compact,
  canConfirm,
}: {
  doc: { id: number; version: number; text: string };
  status: DepositStatus;
  byId?: number | null;
  compact?: boolean;
  /** who recorded it confirms it too (left out: the confirmers only) */
  canConfirm?: boolean;
}) {
  const { can, user } = useAuth();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<'deposit' | 'bounce' | 'undo' | null>(null);
  const [date, setDate] = useState(today());
  const [reason, setReason] = useState('');
  const confirmer = can('finance.collections.deposit');
  if (!confirmer && !(canConfirm && status === 'AWAITING')) return null;
  const done = async (message: string) => {
    await qc.invalidateQueries({ queryKey: financeKeys.all });
    await qc.invalidateQueries({ queryKey: ['inbox'] });
    toast.success(message);
  };
  const size = compact ? 'h-8 px-3 text-xs' : '';
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <span className="inline-flex flex-wrap gap-1.5" onClick={stop}>
      {status === 'AWAITING' && (
        <>
          <Button
            variant="primary"
            className={size}
            onClick={() => {
              setDate(today());
              setDialog('deposit');
            }}
          >
            تأكيد الإيداع
          </Button>
          <Button
            variant="ghost"
            className={size}
            onClick={() => {
              setReason('');
              setDialog('bounce');
            }}
          >
            ارتد / لم يُودَع
          </Button>
        </>
      )}
      {status === 'DEPOSITED' && byId === user?.id && (
        <Button variant="ghost" className={size} onClick={() => setDialog('undo')}>
          إلغاء التأكيد
        </Button>
      )}
      <ConfirmDialog
        open={dialog === 'deposit'}
        danger={false}
        title="تأكيد الإيداع"
        confirmLabel="تأكيد"
        message={
          <div className="space-y-3">
            <div>{doc.text}</div>
            <TextField label="تاريخ الإيداع الفعلي" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        }
        onConfirm={async () => {
          await accountApi.deposit(doc.id, doc.version, date);
          await done('تم تأكيد الإيداع');
        }}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'bounce'}
        title="ارتد / لم يُودَع"
        confirmLabel="تسجيل"
        message={
          <div className="space-y-3">
            <div>{doc.text}</div>
            <TextField label="السبب" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          </div>
        }
        onConfirm={async () => {
          await accountApi.bounce(doc.id, doc.version, reason.trim());
          await done('سُجِّل الارتداد');
        }}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'undo'}
        title="إلغاء تأكيد الإيداع"
        confirmLabel="إلغاء التأكيد"
        message={doc.text}
        onConfirm={async () => {
          await accountApi.undeposit(doc.id, doc.version);
          await done('أُلغي تأكيد الإيداع');
        }}
        onClose={() => setDialog(null)}
      />
    </span>
  );
}

/** The journal's list of transfers and cheques waiting for their deposit to be confirmed. */
export function DepositsPanel() {
  const { canAny } = useAuth();
  const allowed = canAny(...AWAITING_READ);
  const { data = [] } = useAwaitingDeposits(allowed);
  // opened from the bell: brought into view
  const [params] = useSearchParams();
  const asked = params.get('deposits') === '1';
  useEffect(() => {
    if (asked && data.length) document.getElementById('deposits')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [asked, data.length]);
  if (!allowed || !data.length) return null;
  return (
    <section id="deposits" className="card mb-4 space-y-2 border-warning/50 p-4">
      <h3 className="flex items-center gap-2 font-bold">
        <Landmark className="size-5 text-warning" />
        بانتظار تأكيد الإيداع
        <span className="rounded-full bg-warning/15 px-2 text-sm text-warning">{data.length}</span>
      </h3>
      {data.map((d) => {
        const text = `${d.client.name} · ${what(d)} · ${money(d.amount, d.currency)} · ${d.account.name}`;
        return (
          <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2/70 px-3 py-2.5">
            <span className="size-2 shrink-0 rounded-full bg-warning" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">
                {d.client.name} · <span dir="ltr">{money(d.amount, d.currency)}</span>
              </div>
              <div className="text-xs text-muted">
                CL-{d.id} · {what(d)} · {d.account.name} · {formatDate(d.collectionDate)}
                {d.chequeDueDate && <> · استحقاق {formatDate(d.chequeDueDate)}</>} · منذ {days(d.collectionDate)} يوم
              </div>
            </div>
            <DepositButtons doc={{ id: d.id, version: d.version, text }} status="AWAITING" compact canConfirm={d.canConfirm} />
          </div>
        );
      })}
    </section>
  );
}
