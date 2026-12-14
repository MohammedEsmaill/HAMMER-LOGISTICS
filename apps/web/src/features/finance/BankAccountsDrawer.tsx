import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { CURRENCIES, type Currency } from './api';
import { toastError } from '@/lib/mutations';
import { accountIcon, beneficiariesApi, useBeneficiaries } from './custody-api';

/**
 * The bank accounts we pay someone into: a clearer's (🏦 bank or 💳 debit visa, from the users screen) or a sister
 * company's / owner's (from the internal accounts). Added and stopped here only.
 */
export function BankAccountsDrawer({
  owner,
  onClose,
}: {
  owner: { kind: 'CLEARER'; id: number; name: string } | { kind: 'PARTY'; id: number; name: string } | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const q = owner?.kind === 'CLEARER' ? { clearerId: owner.id, activeOnly: false } : { partyId: owner?.id, activeOnly: false };
  const { data: list = [] } = useBeneficiaries(q, !!owner);
  const [f, setF] = useState({ bankName: '', accountNumber: '', currency: 'EGP' as Currency, debitCard: false });
  const clearer = owner?.kind === 'CLEARER';
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setF({ bankName: '', accountNumber: '', currency: 'EGP', debitCard: false });
    setProblem('');
  }, [owner?.id, owner?.kind]);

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
        ...(owner.kind === 'CLEARER' ? { clearerId: owner.id } : { partyId: owner.id }),
        bankName: f.bankName.trim(),
        accountNumber: f.accountNumber.trim(),
        ...(owner.kind === 'PARTY' ? { currency: f.currency } : { debitCard: f.debitCard }),
      });
      setF({ bankName: '', accountNumber: '', currency: 'EGP', debitCard: false });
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
    <Drawer open={!!owner} onClose={onClose} title={`${clearer ? 'الحسابات البنكية والفيزا' : 'الحسابات البنكية'} · ${owner?.name ?? ''}`}>
      <div className="space-y-4">
        <div className="space-y-2">
          {list.map((b) => (
            <div key={b.id} className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
              {clearer && <span className="grid size-9 place-items-center rounded-lg bg-gold/12">{accountIcon(b)}</span>}
              <div className="flex-1">
                <div className="font-semibold">
                  {b.bankName}
                  {clearer && <span className="ms-2 text-xs text-muted">{b.debitCard ? 'فيزا Debit' : 'حساب بنكي'}</span>}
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
          {list.length === 0 && <div className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">{clearer ? 'لا توجد حسابات بنكية ولا فيزا' : 'لا توجد حسابات بنكية'}</div>}
        </div>
        <div className="space-y-3 rounded-xl border border-gold/40 p-3">
          {clearer && (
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
