import { useAuth } from '@/auth/auth-context';
import type { Permission } from '@/auth/permissions';
import { money, type Approval, type MoneyAccount } from './api';


/**
 * Who may change this document now (the API enforces the same rule): the one who
 * recorded it, the same day, before anyone reviewed it (or once it was rejected back);
 * the CEO any time. A new one: who may record it (the accountant from the bank).
 */
export function useEditable(doc: (Approval & { createdAt?: string }) | null, recordPermission: Permission = 'finance.movements.create') {
  const { can, user } = useAuth();
  if (!doc) return can(recordPermission) || can('finance.bank.record');
  if ((can('finance.approved.edit') || can('finance.edit.approved'))) return true;
  if (doc.approvalStatus === 'APPROVED' || doc.createdBy.id !== user?.id) return false;
  // the recorder edits until the next step acts on it (any day); a rejected one comes back to him
  return doc.approvalStatus === 'PENDING' || doc.approvalStatus === 'REJECTED';
}

/** Who records only from the bank (the accountant): no cash box for them. */
export function useBankOnly(cashPermission: Permission) {
  const { can } = useAuth();
  return !can(cashPermission) && can('finance.bank.record');
}

export const accountOptions = (accounts: MoneyAccount[], keep?: number) =>
  accounts
    .filter((a) => a.isActive || a.id === keep)
    .map((a) => ({
      value: a.id,
      // a personal account is a payment channel: its owner, not a balance
      label: a.ownership === 'PERSONAL' ? `${a.name} · شخصي (${a.ownerParty?.name ?? ''}) · ${a.currency}` : `${a.name} · ${money(a.balance, a.currency)}`,
    }));

