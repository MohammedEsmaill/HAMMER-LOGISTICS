import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { accountApi, type DepositStatus } from './account-api';
import { financeKeys, today, type Currency } from './api';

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
  const [dialog, setDialog] = useState<'deposit' | 'bounce' | 'undo' | 'unbounce' | null>(null);
  const [date, setDate] = useState(today());
  const [reason, setReason] = useState('');
  const confirmer = can('finance.collections.deposit');
  // a cheque bounced after its deposit, and a bounce undone: the accounts manager and financial relations
  const bouncer = can('finance.collections.bounce');
  if (!confirmer && !bouncer && !(canConfirm && status === 'AWAITING')) return null;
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
      {status === 'DEPOSITED' && bouncer && (
        <Button
          variant="ghost"
          className={size}
          onClick={() => {
            setReason('');
            setDialog('bounce');
          }}
        >
          ارتد بعد الإيداع
        </Button>
      )}
      {status === 'BOUNCED' && bouncer && (
        <Button variant="ghost" className={size} onClick={() => setDialog('unbounce')}>
          تراجع عن الارتداد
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
        title={status === 'DEPOSITED' ? 'شيك ارتد بعد الإيداع' : 'ارتد / لم يُودَع'}
        confirmLabel="تسجيل"
        message={
          <div className="space-y-3">
            <div>{doc.text}</div>
            {status === 'DEPOSITED' && <p className="text-sm text-danger">يُخصم مبلغه من الحساب بتاريخ اليوم، ويعود دَيناً على العميل.</p>}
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
        open={dialog === 'unbounce'}
        danger={false}
        title="تراجع عن الارتداد"
        confirmLabel="تراجع"
        message={
          <>
            <div>{doc.text}</div>
            <p className="mt-2">يعود الشيك بانتظار الإيداع، ويُؤكَّد إيداعه من جديد.</p>
          </>
        }
        onConfirm={async () => {
          await accountApi.unbounce(doc.id, doc.version);
          await done('عاد الشيك بانتظار الإيداع');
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

