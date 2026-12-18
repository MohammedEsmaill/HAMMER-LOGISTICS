import { Building2, Pencil, Trash2, UserRound, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/misc';
import { money, type Currency, type MoneyAccount } from './api';
import { accountIcon, useBeneficiaries } from './custody-api';
import { BoxDrawer } from './PartyBoxes';
import { BOX_CURRENCY, balanceSide, type Party } from './parties-api';

/** One currency's balance with the company, «مدين / دائن», or settled. */
function Balances({ party }: { party: Party }) {
  const live = party.balances.filter((b) => Number(b.balance) !== 0);
  if (!live.length) return <Badge tone="muted">متصفّي</Badge>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {live.map((b) => {
        const side = balanceSide(b.balance);
        return (
          <Badge key={b.currency} tone={side.tone}>
            {side.label} {money(Math.abs(Number(b.balance)), b.currency)}
          </Badge>
        );
      })}
    </span>
  );
}

function Tile({ label, value, hint, onClick }: { label: string; value: string; hint?: string; onClick?: () => void }) {
  const body = (
    <>
      <div className="text-xs text-muted">{label}</div>
      <b className="mt-0.5 block text-lg" dir="ltr" style={{ textAlign: 'right' }}>
        {value}
      </b>
      {hint && <span className="text-[11px] text-gold">{hint}</span>}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="focus-ring rounded-xl border border-line bg-surface-2 p-3 text-start hover:border-gold/50">
      {body}
    </button>
  ) : (
    <div className="rounded-xl border border-line bg-surface-2 p-3">{body}</div>
  );
}

/** Their bank accounts we pay into: no balance here. */
function PayInto({ partyId }: { partyId: number }) {
  const { data = [] } = useBeneficiaries({ partyId });
  if (!data.length) return null;
  return (
    <div className="rounded-xl border border-dashed border-line p-3">
      <div className="text-xs text-muted">حسابات بنكية نحوّل عليها (بدون رصيد)</div>
      <ul className="mt-1 space-y-0.5 text-sm">
        {data.map((b) => (
          <li key={b.id} dir="ltr" style={{ textAlign: 'right' }}>
            {accountIcon(b)} {[b.bankName, b.accountNumber].filter(Boolean).join(' · ')}
            {b.currency ? ` · ${b.currency === 'USD' ? 'دولار' : 'جنيه'}` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PartyCard({ party, icon, children, figures }: { party: Party; icon: React.ReactNode; children: React.ReactNode; figures: boolean }) {
  const navigate = useNavigate();
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-gold/10 text-gold">{icon}</span>
        <div className="min-w-0 flex-1">
          <b className="text-lg">{party.name}</b>
          {!party.isActive && <Badge tone="muted">موقوف</Badge>}
        </div>
        {figures && <Balances party={party} />}
        {figures && (
          <button type="button" onClick={() => navigate(`/internal-accounts/${party.id}`)} className="focus-ring rounded-xl border border-line px-3 py-1.5 text-sm hover:border-gold/60 hover:text-gold">
            كشف الحساب ←
          </button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

/** «حسابات الملاك»: each owner's balance with us, his personal accounts (payment channels) and his bank accounts. */
export function OwnersTab({
  parties,
  personal,
  figures,
  onEdit,
  onDelete,
}: {
  parties: Party[];
  personal: MoneyAccount[];
  figures: boolean;
  onEdit?: (a: MoneyAccount) => void;
  onDelete?: (a: MoneyAccount) => void;
}) {
  const navigate = useNavigate();
  const owners = parties.filter((p) => p.kind === 'OWNER');
  // a personal account whose owner is not listed (no right to the internal accounts): on its own
  const orphans = personal.filter((a) => !owners.some((o) => o.id === a.ownerParty?.id));
  const tile = (a: MoneyAccount) => (
    <div key={a.id} className="relative">
      <Tile
        label={`${a.name} · ${a.currency === 'USD' ? 'دولار' : 'جنيه'}`}
        value={figures ? money(a.balance, a.currency) : '—'}
        hint={[a.bankName, a.accountNumber].filter(Boolean).join(' · ') || undefined}
        onClick={figures ? () => navigate(`/treasury/${a.id}`) : undefined}
      />
      {(onEdit || onDelete) && (
        <span className="absolute end-2 top-2 flex gap-1">
          {onEdit && (
            <button type="button" aria-label="تعديل" onClick={() => onEdit(a)} className="focus-ring rounded-lg p-1.5 text-muted hover:bg-gold/10 hover:text-gold">
              <Pencil className="size-4" />
            </button>
          )}
          {onDelete && (
            <button type="button" aria-label="مسح" onClick={() => onDelete(a)} className="focus-ring rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger">
              <Trash2 className="size-4" />
            </button>
          )}
        </span>
      )}
    </div>
  );
  if (!owners.length && !orphans.length) return <EmptyState text="لا توجد حسابات للملاك." />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">الحسابات الشخصية قنوات دفع: يظهر فيها الداخل والخارج، ولا تدخل في إجمالي حساباتنا. والمديونية من «الحسابات الداخلية».</p>
      {owners.map((o) => (
        <PartyCard key={o.id} party={o} icon={<UserRound className="size-5" />} figures={figures}>
          {personal.filter((a) => a.ownerParty?.id === o.id).map(tile)}
          <PayInto partyId={o.id} />
        </PartyCard>
      ))}
      {orphans.length > 0 && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{orphans.map(tile)}</div>}
    </div>
  );
}

/** «الشركات الشقيقة»: each company's balance with us, its own boxes and its bank accounts. */
export function SistersTab({ parties, figures }: { parties: Party[]; figures: boolean }) {
  const [box, setBox] = useState<number | null>(null);
  const sisters = parties.filter((p) => p.kind === 'SISTER_COMPANY');
  if (!sisters.length) return <EmptyState text="لا توجد شركات شقيقة." />;
  const totals = (['EGP', 'USD'] as Currency[])
    .map((c) => ({ c, sum: sisters.flatMap((p) => p.boxes).filter((b) => b.currency === c).reduce((t, b) => t + Number(b.balance), 0) }))
    .filter((t) => sisters.some((p) => p.boxes.some((b) => b.currency === t.c)));
  return (
    <div className="space-y-4">
      {sisters.map((p) => (
        <PartyCard key={p.id} party={p} icon={<Building2 className="size-5" />} figures={figures}>
          {p.boxes.map((b) => (
            <Tile
              key={b.id}
              label={`خزنة ${BOX_CURRENCY[b.currency]}`}
              value={figures ? money(b.balance, b.currency) : '—'}
              hint={figures ? 'كشف الحركة ←' : undefined}
              onClick={figures ? () => setBox(b.id) : undefined}
            />
          ))}
          {!p.boxes.length && (
            <div className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm text-muted">
              <Wallet className="size-4" /> لا خزن لها بعد (تُفتح من «الحسابات الداخلية»)
            </div>
          )}
          <PayInto partyId={p.id} />
        </PartyCard>
      ))}
      {figures && totals.length > 0 && (
        <p className="text-sm text-muted">
          إجمالي خزن الشركات الشقيقة:{' '}
          {totals.map((t, i) => (
            <span key={t.c}>
              {i > 0 && ' · '}
              <b className="text-gold" dir="ltr">
                {money(t.sum, t.c)}
              </b>
            </span>
          ))}{' '}
          (فلوسهم، منفصلة عن إجمالي حساباتنا)
        </p>
      )}
      <BoxDrawer boxId={box} onClose={() => setBox(null)} />
    </div>
  );
}
