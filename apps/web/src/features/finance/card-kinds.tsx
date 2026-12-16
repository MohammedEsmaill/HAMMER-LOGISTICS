import { AlertTriangle } from 'lucide-react';
import type { Option } from '@/components/ui/SelectField';
import type { MoneyAccount } from './api';

type Card = Pick<MoneyAccount, 'id' | 'type' | 'holderClearer' | 'holderEmployee'>;

/** Whose visa it is: a clearer's (receipts on shipments) or an employee's (shipments and general expenses). */
export const cardKind = (a: Card | undefined) => (a?.type !== 'CARD' ? null : a.holderClearer ? 'CLEARER' : a.holderEmployee ? 'EMPLOYEE' : 'OTHER');

const HEADINGS = {
  CLEARER: 'فيزا المستخلصين (لإيصالات الشحنات)',
  EMPLOYEE: 'فيزا الموظفين (للشحنات والمصاريف العمومية)',
  OTHER: 'فيزا أخرى',
} as const;

/** The choices in groups, each under a heading that cannot be chosen; the rest (cash, banks) first. */
export function groupedCardOptions<T extends Card>(accounts: T[], label: (a: T) => string, order: ('CLEARER' | 'EMPLOYEE' | 'OTHER')[], restHeading?: string): Option[] {
  const out: Option[] = [];
  const rest = accounts.filter((a) => a.type !== 'CARD');
  if (rest.length) {
    if (restHeading) out.push({ value: 'h:REST', label: `— ${restHeading} —`, disabled: true });
    out.push(...rest.map((a) => ({ value: a.id, label: label(a) })));
  }
  for (const kind of order) {
    const group = accounts.filter((a) => cardKind(a) === kind);
    if (!group.length) continue;
    out.push({ value: `h:${kind}`, label: `— ${HEADINGS[kind]} —`, disabled: true });
    out.push(...group.map((a) => ({ value: a.id, label: label(a) })));
  }
  return out;
}

/** A clearer's visa spent outside receipts on shipments: allowed, and said so. */
export function CardElsewhereNote({ account }: { account: Card | undefined }) {
  if (cardKind(account) !== 'CLEARER') return null;
  return (
    <p role="status" className="flex items-start gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm text-warning">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      هذه فيزا مستخلص، ومكانها إيصالات الشحنات فقط. يمكنك التسجيل، وسيظهر للمراجع أنها استُخدمت في غير مكانها.
    </p>
  );
}
