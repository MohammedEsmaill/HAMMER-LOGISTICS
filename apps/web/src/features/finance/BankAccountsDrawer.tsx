import { useQueryClient } from '@tanstack/react-query';
import { CreditCard, Landmark, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { CURRENCIES, type Currency } from './api';
import { toastError } from '@/lib/mutations';
import { accountIcon, beneficiariesApi, useBeneficiaries } from './custody-api';

export type AccountsOwner = { kind: 'CLEARER' | 'EMPLOYEE' | 'PARTY'; id: number; name: string; debitCard?: boolean };

/** The owner's filter on the accounts list. */
export const ownerQuery = (o: { kind: AccountsOwner['kind']; id?: number }) =>
  o.kind === 'CLEARER' ? { clearerId: o.id } : o.kind === 'EMPLOYEE' ? { employeeId: o.id } : { partyId: o.id };

/**
 * The bank accounts we pay someone into: a clearer's or an employee's (🏦 bank or 💳 debit visa, from the clearers /
 * employees screens) or a sister company's / owner's (from the internal accounts). Added and stopped here only.
 */
export function BankAccountsDrawer({ owner, onClose }: { owner: AccountsOwner | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: all = [] } = useBeneficiaries({ ...ownerQuery(owner ?? { kind: 'PARTY' }), activeOnly: false }, !!owner);
  const [f, setF] = useState({ bankName: '', accountNumber: '', currency: 'EGP' as Currency, debitCard: false });
  /** a clearer or an employee: a bank account or a debit visa */
  const person = owner?.kind === 'CLEARER' || owner?.kind === 'EMPLOYEE';
  const list = person ? all.filter((b) => !!b.debitCard === f.debitCard) : all;
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setF({ bankName: '', accountNumber: '', currency: 'EGP', debitCard: !!owner?.debitCard });
    setProblem('');
  }, [owner?.id, owner?.kind, owner?.debitCard]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['finance', 'beneficiaries'] });
  const add = async () => {
    if (!owner) return;
    if (f.bankName.trim().length < 2) return setProblem('أدخل اسم البنك');
    if (!/^[A-Za-z0-9 -]{4,40}$/.test(f.accountNumber.trim())) return setProblem(f.debitCard ? 'رقم الكارت: من 4 إلى 34 رقماً' : 'رقم الحساب أو الـ IBAN: من 4 إلى 34 حرفاً أو رقماً');
    setProblem('');
    setBusy(true);
    try {
      await beneficiariesApi.create({
        name: owner.name,
        kind: owner.kind,
        ...ownerQuery(owner),
        bankName: f.bankName.trim(),
        accountNumber: f.accountNumber.trim(),
        ...(owner.kind === 'PARTY' ? { currency: f.currency } : { debitCard: f.debitCard }),
      });
      setF({ ...f, bankName: '', accountNumber: '' });
      await refresh();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (id: number, isActive: boolean) => {
    try {
      await beneficiariesApi.update(id, { isActive });
      await refresh();
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <Drawer open={!!owner} onClose={onClose} title={`${person ? 'الحسابات البنكية والفيزا' : 'الحسابات البنكية'} · ${owner?.name ?? ''}`}>
      <div className="space-y-4">
        {person && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup">
            {(
              [
                [false, '🏦 حساب بنكي'],
                [true, '💳 فيزا Debit'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={f.debitCard === v}
                onClick={() => setF({ ...f, debitCard: v })}
                className={`focus-ring rounded-lg px-3 py-2 text-sm font-semibold ${f.debitCard === v ? 'gold-fill' : 'text-muted hover:text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="space-y-2">
          {list.map((b) => (
            <div key={b.id} className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
              {person && <span className="grid size-9 place-items-center rounded-lg bg-gold/12">{accountIcon(b)}</span>}
              <div className="flex-1">
                <div className="font-semibold">
                  {b.bankName}
                  
                  {b.currency && <span className="ms-2 text-xs text-muted">{CURRENCIES[b.currency].label}</span>}
                </div>
                <div className="text-muted" dir="ltr" style={{ textAlign: 'right' }}>
                  {b.accountNumber}
                </div>
              </div>
              {b.isActive ? <Badge tone="success">نشط</Badge> : <Badge>موقوف</Badge>}
              <Button variant="ghost" onClick={() => toggle(b.id, !b.isActive)}>
                {b.isActive ? 'إيقاف' : 'تشغيل'}
              </Button>
            </div>
          ))}
          {list.length === 0 && <div className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">{person && f.debitCard ? 'لا توجد فيزا Debit' : 'لا توجد حسابات بنكية'}</div>}
        </div>
        <div className="space-y-3 rounded-xl border border-gold/40 p-3">
          <div className={`grid gap-2 ${owner?.kind === 'PARTY' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <TextField label="البنك" value={f.bankName} onChange={(e) => setF({ ...f, bankName: e.target.value })} />
            <TextField label={f.debitCard ? 'رقم الكارت' : 'رقم الحساب / IBAN'} dir="ltr" value={f.accountNumber} onChange={(e) => setF({ ...f, accountNumber: e.target.value })} />
            {owner?.kind === 'PARTY' && (
              <SelectField
                label="العملة"
                options={Object.entries(CURRENCIES).map(([value, c]) => ({ value, label: c.label }))}
                value={f.currency}
                onChange={(e) => setF({ ...f, currency: e.target.value as Currency })}
              />
            )}
          </div>
          {problem && <p className="text-xs text-danger">{problem}</p>}
          <Button icon={<Plus className="size-4" />} loading={busy} onClick={add}>
            {f.debitCard ? 'إضافة الفيزا' : 'إضافة حساب'}
          </Button>
        </div>
      </div>
    </Drawer>
  );
}

type Counts = { bank: number; card: number };

/** How many active bank accounts / debit visas each clearer or employee has, by id. */
export function useAccountCounts(kind: 'CLEARER' | 'EMPLOYEE', enabled = true) {
  const { data = [] } = useBeneficiaries({ kind }, enabled);
  return useMemo(() => {
    const m = new Map<number, Counts>();
    for (const b of data) {
      const id = kind === 'CLEARER' ? b.clearer?.id : b.employee?.id;
      if (!id) continue;
      const c = m.get(id) ?? { bank: 0, card: 0 };
      if (b.debitCard) c.card++;
      else c.bank++;
      m.set(id, c);
    }
    return m;
  }, [data, kind]);
}

/** The row's 🏦 / 💳 buttons: lit with a count when something is kept, faint when nothing is. */
export function AccountButtons({ counts, onOpen }: { counts?: Counts; onOpen: (debitCard: boolean) => void }) {
  const one = (debitCard: boolean) => {
    const n = (debitCard ? counts?.card : counts?.bank) ?? 0;
    const label = debitCard ? 'فيزا Debit' : 'الحسابات البنكية';
    return (
      <button
        type="button"
        title={n ? `${label} (${n})` : `${label}: لا يوجد`}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation();
          onOpen(debitCard);
        }}
        className={`focus-ring relative rounded-lg p-2 transition-colors ${n ? 'border border-gold/40 bg-gold/12 text-gold' : 'text-muted/60 hover:bg-gold/10 hover:text-gold'}`}
      >
        {debitCard ? <CreditCard className="size-4" /> : <Landmark className="size-4" />}
        {n > 0 && <span className="absolute -top-1.5 -start-1.5 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold leading-4 text-black">{n}</span>}
      </button>
    );
  };
  return (
    <>
      {one(false)}
      {one(true)}
    </>
  );
}
