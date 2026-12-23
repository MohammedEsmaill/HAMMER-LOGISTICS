import { AlertTriangle, ArrowLeftRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { financeKeys, money, useAccounts, type MoneyAccount } from './api';
import { cardKeys, cardsApi, useCardClaims, type CardClaim } from './cards-api';
import { EntryDate } from './EntryDate';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const at = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' });

/** The same holder's other active cards: where a lost card's balance (or a claim's pay-back) goes. */
function useReplacements(card: MoneyAccount) {
  const { data: all = [] } = useAccounts();
  return all.filter(
    (a) =>
      a.type === 'CARD' &&
      a.isActive &&
      a.id !== card.id &&
      a.currency === card.currency &&
      (a.holderClearer?.id ?? null) === (card.holderClearer?.id ?? null) &&
      (a.holderEmployee?.id ?? null) === (card.holderEmployee?.id ?? null),
  );
}

/** «إبلاغ عن فقد»: on an active card. */
export function LostCardButton({ card }: { card: MoneyAccount }) {
  const { canAny } = useAuth();
  const [open, setOpen] = useState(false);
  if (card.type !== 'CARD' || card.lostAt || !card.isActive || !canAny('finance.accounts.manage', 'finance.movements.create', 'finance.bank.record')) return null;
  return (
    <>
      <Button variant="danger" icon={<AlertTriangle className="size-4" />} onClick={() => setOpen(true)}>
        إبلاغ عن فقد
      </Button>
      <LostDrawer card={card} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function LostDrawer({ card, open, onClose }: { card: MoneyAccount; open: boolean; onClose: () => void }) {
  const [lostAt, setLostAt] = useState(nowLocal());
  const [reportNo, setReportNo] = useState('');
  const [lastUse, setLastUse] = useState('');
  const [notes, setNotes] = useState('');
  useEffect(() => {
    if (!open) return;
    setLostAt(nowLocal());
    setReportNo('');
    setLastUse('');
    setNotes('');
  }, [open]);
  const save = useAction(
    () => cardsApi.reportLost(card.id, { lostAt: new Date(lostAt).toISOString(), reportNo: reportNo.trim(), lastUse: lastUse.trim() || undefined, notes: notes.trim() || undefined }),
    { success: 'أُوقفت الفيزا وسُجّل البلاغ', invalidate: [financeKeys.all] },
  );
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`إبلاغ عن فقد ${card.name}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button variant="danger" loading={save.isPending} disabled={reportNo.trim().length < 2 || !lostAt} onClick={() => save.mutateAsync(undefined).then(onClose, () => undefined)}>
            إيقاف وتسجيل البلاغ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          ستُوقف الفيزا فوراً ولن يُسجَّل عليها أي إيصال. أبلغ البنك أولاً واكتب رقم البلاغ: ما يحدث بعد البلاغ مسؤولية البنك، وما قبله يُثبَت من الإيصالات.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="تاريخ ووقت البلاغ للبنك" type="datetime-local" max={nowLocal()} value={lostAt} onChange={(e) => setLostAt(e.target.value)} />
          <TextField label="رقم البلاغ عند البنك" dir="ltr" maxLength={60} value={reportNo} onChange={(e) => setReportNo(e.target.value)} />
        </div>
        <TextField label="آخر استخدام يعرفه حامل الفيزا (اختياري)" maxLength={200} value={lastUse} onChange={(e) => setLastUse(e.target.value)} />
        <TextField label="ملاحظات (اختياري)" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}

/** A lost card: the report, «نقل الرصيد لفيزا جديدة», and its claims on the bank. */
export function LostCardPanel({ card }: { card: MoneyAccount }) {
  const { canAny } = useAuth();
  const { data: all = [] } = useAccounts();
  const { data: claims = [] } = useCardClaims(card.type === 'CARD' ? card.id : null);
  const [moving, setMoving] = useState(false);
  const [recovering, setRecovering] = useState<CardClaim | null>(null);
  if (card.type !== 'CARD' || (!card.lostAt && claims.length === 0)) return null;
  const mayMove = canAny('finance.accounts.manage', 'finance.movements.create');
  const replacement = all.find((a) => a.id === card.replacedById);
  const open = claims.filter((c) => Number(c.left) > 0);
  return (
    <section className="card space-y-4 border-danger/40 p-5">
      {card.lostAt && (
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="danger">مفقودة · بلاغ {card.lostReportNo}</Badge>
          <span className="text-sm text-muted">
            أُبلغ البنك <b className="text-ink" dir="ltr">{at(card.lostAt)}</b>
            {card.lostLastUse && (
              <>
                {' '}
                · آخر استخدام معروف: <b className="text-ink">{card.lostLastUse}</b>
              </>
            )}
            {card.lostNotes && ` · ${card.lostNotes}`}
          </span>
          <span className="flex-1" />
          {replacement ? (
            <Badge tone="success">نُقل رصيدها إلى {replacement.name}</Badge>
          ) : (
            mayMove && (
              <Button icon={<ArrowLeftRight className="size-4" />} onClick={() => setMoving(true)}>
                نقل الرصيد لفيزا جديدة
              </Button>
            )
          )}
        </div>
      )}
      {card.lostAt && <p className="text-xs text-muted">الحركات المؤرخة بعد يوم البلاغ معلَّمة «بعد البلاغ» في الكشف. طابق كشف البنك من «الحسابات العامة ← تسوية البنك»، وكل سطر فيه بدون إيصال اختر له: مطالبة على البنك، أو على حامل الفيزا، أو خسارة على الشركة.</p>}
      {claims.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-bold">المطالبات على البنك {open.length > 0 && <Badge tone="warning">{open.length} مفتوحة</Badge>}</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="px-2 py-1.5 text-start">التاريخ</th>
                  <th className="px-2 py-1.5 text-start">البيان</th>
                  <th className="px-2 py-1.5 text-start">المطالبة</th>
                  <th className="px-2 py-1.5 text-start">استُرد</th>
                  <th className="px-2 py-1.5 text-start">المتبقي</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {claims.map((c) => (
                  <tr key={c.id} className="border-t border-line">
                    <td className="px-2 py-1.5 whitespace-nowrap">{formatDate(c.date)}</td>
                    <td className="px-2 py-1.5">{c.reason}</td>
                    <td className="px-2 py-1.5" dir="ltr">
                      {money(c.amount, card.currency)}
                    </td>
                    <td className="px-2 py-1.5 text-success" dir="ltr">
                      {money(c.paidBack, card.currency)}
                    </td>
                    <td className={`px-2 py-1.5 font-bold ${Number(c.left) > 0 ? 'text-danger' : 'text-muted'}`} dir="ltr">
                      {money(c.left, card.currency)}
                    </td>
                    <td className="px-2 py-1.5 text-end">
                      {Number(c.left) > 0 && canAny('finance.bank.reconcile', 'finance.movements.create') && (
                        <Button variant="ghost" className="border border-line px-3 py-1 text-xs" onClick={() => setRecovering(c)}>
                          تم الاسترداد
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <MoveDrawer card={card} open={moving} onClose={() => setMoving(false)} />
      <RecoverDrawer card={card} claim={recovering} onClose={() => setRecovering(null)} />
    </section>
  );
}

function MoveDrawer({ card, open, onClose }: { card: MoneyAccount; open: boolean; onClose: () => void }) {
  const cards = useReplacements(card);
  const [to, setTo] = useState<number | ''>('');
  const [date, setDate] = useState(today());
  useEffect(() => {
    if (!open) return;
    setTo('');
    setDate(today());
  }, [open]);
  const save = useAction(() => cardsApi.replace(card.id, { toAccountId: Number(to), date }), { success: 'نُقل الرصيد للفيزا الجديدة', invalidate: [financeKeys.all] });
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="نقل الرصيد لفيزا جديدة"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} disabled={!to} onClick={() => save.mutateAsync(undefined).then(onClose, () => undefined)}>
            انقل الرصيد
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="من" value={`${card.name} (مفقودة)`} disabled />
        <SelectField
          label="إلى"
          placeholder={cards.length ? 'اختر الفيزا الجديدة' : 'أضف الفيزا الجديدة لنفس الحامل من الخزن والحسابات أولاً'}
          options={cards.map((c) => ({ value: c.id, label: c.name }))}
          value={to}
          onChange={(e) => setTo(e.target.value ? Number(e.target.value) : '')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="الرصيد المنقول" dir="ltr" value={money(card.balance, card.currency)} disabled />
          <EntryDate label="التاريخ" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <p className="text-xs text-muted">يُسجَّل تحويل من الفيزا المفقودة إلى الجديدة ويدخل دورة الاعتماد. المطالبات المفتوحة تبقى على الفيزا القديمة حتى يستردها البنك.</p>
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}

function RecoverDrawer({ card, claim, onClose }: { card: MoneyAccount; claim: CardClaim | null; onClose: () => void }) {
  const cards = useReplacements(card);
  const options = [...(card.isActive || card.lostAt ? [card] : []), ...cards];
  const [accountId, setAccountId] = useState<number | ''>('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  useEffect(() => {
    if (!claim) return;
    setAccountId(card.replacedById ?? card.id);
    setAmount(claim.left);
    setDate(today());
  }, [claim, card]);
  const save = useAction(() => cardsApi.recover(claim!.id, { accountId: Number(accountId), amount: Number(amount), date }), {
    success: 'سُجّل الاسترداد',
    invalidate: [financeKeys.all, cardKeys.claims(card.id)],
  });
  return (
    <Drawer
      open={!!claim}
      onClose={onClose}
      title="استرداد مطالبة من البنك"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} disabled={!accountId || !(Number(amount) > 0)} onClick={() => save.mutateAsync(undefined).then(onClose, () => undefined)}>
            سجّل الاسترداد
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {claim && (
          <p className="rounded-xl bg-surface-2 p-3 text-sm">
            {claim.reason} · المتبقي <b dir="ltr">{money(claim.left, card.currency)}</b>
          </p>
        )}
        <SelectField label="رجع على" options={options.map((c) => ({ value: c.id, label: c.id === card.id ? `${c.name} (القديمة)` : c.name }))} value={accountId} onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="المبلغ المسترد" dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
          <EntryDate label="التاريخ" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}
