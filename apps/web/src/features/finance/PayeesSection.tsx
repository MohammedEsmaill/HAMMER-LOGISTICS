import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/misc';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import { accountIcon, beneficiariesApi, type Beneficiary } from './custody-api';

type Payee = Beneficiary & {
  _count: { custodies: number; repCustodies: number; feePayments: number; otherMovements: number };
};

const KINDS = [
  { kind: 'CLEARER', title: 'المستخلصون', owner: (b: Payee) => b.clearer?.fullName ?? b.name },
  { kind: 'AGENCY_REP', title: 'مندوبو التوكيلات', owner: (b: Payee) => b.name },
  { kind: 'EMPLOYEE', title: 'فيزا الموظفين', owner: (b: Payee) => b.employee?.fullName ?? b.name },
] as const;

/**
 * «حسابات المستخلصين والمندوبين»: where custodies, fees and the agencies' payments are
 * transferred to. They hold no balance here; each is added from its owner's screen (the
 * users page, the shipping-line form), and stopped here or there.
 */
export function PayeesSection({ empty }: { empty?: string } = {}) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<number | null>(null);
  const { data = [], error } = useQuery({
    queryKey: ['finance', 'beneficiaries', 'payees'],
    queryFn: async () =>
      (
        await Promise.all(
          KINDS.map((k) => api.get<Payee[]>('/finance/beneficiaries', { kind: k.kind, activeOnly: false, withUse: true, pageSize: 200 })),
        )
      ).flat(),
  });
  // an employee's bank account takes salaries: only his visa is a payee here
  const rows = data.filter((b) => b.kind !== 'EMPLOYEE' || b.debitCard);
  if (error || !rows.length) return empty ? <EmptyState text={empty} /> : null;
  const mayStop = (b: Payee) =>
    b.kind === 'CLEARER'
      ? can('clearers.manage') || can('users.manage') || can('finance.fees.pay')
      : b.kind === 'EMPLOYEE'
        ? can('employees.manage') || can('finance.payroll.manage')
        : can('finance.custody.manage') || can('finance.bank.record');
  const uses = (b: Payee) => b._count.custodies + b._count.repCustodies + b._count.feePayments + b._count.otherMovements;
  const toggle = async (b: Payee) => {
    setBusy(b.id);
    try {
      await beneficiariesApi.update(b.id, { isActive: !b.isActive });
      await queryClient.invalidateQueries({ queryKey: ['finance', 'beneficiaries'] });
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-bold">حسابات المستخلصين والمندوبين</h2>
        <p className="text-sm text-muted">يُحوَّل إليها فقط، ولا رصيد لها هنا. تُضاف من «المستخدمين» ومن فورم «تحويل لخط ملاحي».</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-surface-2 text-muted">
            <tr>
              <th className="px-3 py-2 text-start font-medium">صاحب الحساب</th>
              <th className="px-3 py-2 text-start font-medium">النوع</th>
              <th className="px-3 py-2 text-start font-medium">البنك / الرقم</th>
              <th className="px-3 py-2 text-start font-medium">التحويلات</th>
              <th className="px-3 py-2 text-start font-medium">الحالة</th>
              <th className="w-24" />
            </tr>
          </thead>
          {KINDS.map((k) => {
            const list = rows.filter((b) => b.kind === k.kind);
            if (!list.length) return null;
            return (
              <tbody key={k.kind}>
                <tr className="border-t border-line bg-surface-2/60">
                  <td colSpan={6} className="px-3 py-1.5 text-xs font-semibold text-gold">
                    {k.title} ({list.length})
                  </td>
                </tr>
                {list.map((b) => (
                  <tr key={b.id} className={`border-t border-line ${b.isActive ? '' : 'opacity-60'}`}>
                    <td className="px-3 py-2 font-medium">{k.owner(b)}</td>
                    <td className="px-3 py-2">
                      {accountIcon(b)} {b.debitCard ? 'فيزا Debit' : 'حساب بنكي'}
                    </td>
                    <td className="px-3 py-2" dir="ltr" style={{ textAlign: 'right' }}>
                      {b.bankName || b.accountNumber ? [b.bankName, b.accountNumber].filter(Boolean).join(' · ') : '—'}
                    </td>
                    <td className="px-3 py-2">{uses(b)}</td>
                    <td className="px-3 py-2">{b.isActive ? <Badge tone="success">نشط</Badge> : <Badge tone="muted">موقوف</Badge>}</td>
                    <td className="px-3 py-2 text-end">
                      {mayStop(b) && (
                        <button
                          type="button"
                          disabled={busy === b.id}
                          onClick={() => toggle(b)}
                          className="focus-ring rounded-lg px-2 py-1 text-xs text-muted hover:bg-gold/10 hover:text-gold disabled:opacity-50"
                        >
                          {b.isActive ? 'إيقاف' : 'تفعيل'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
    </section>
  );
}
