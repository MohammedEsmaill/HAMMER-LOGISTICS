import { ArrowDownLeft, ArrowUpRight, Plus, Undo2, Wallet } from 'lucide-react';
import { CorrectionNotice } from './CorrectionNotice';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { ReportButton } from '@/components/report/ReportButton';
import { filterWords, type TableReport } from '@/components/report/table-report';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { CURRENCIES, financeKeys, money, today, type Currency, type Direction } from './api';
import { EntryDate } from './EntryDate';
import { useEditable } from './finance-helpers';
import { ApprovalTrail } from './MovementDrawers';
import { BOX_CURRENCY, boxLineWords, partiesApi, useBoxStatement, usePartyBoxes, useParties, type BoxLine, type Party, type PartyBoxEntry } from './parties-api';
import { SelectField } from '@/components/ui/SelectField';

/** A sister company's boxes on its card: their balances, each opening its statement. */
export function BoxesStrip({ party, onOpen, onCreate }: { party: Party; onOpen: (id: number) => void; onCreate?: () => void }) {
  const missing = (['EGP', 'USD'] as Currency[]).filter((c) => !party.boxes.some((b) => b.currency === c));
  if (!party.boxes.length && !onCreate) return null;
  return (
    <div className="space-y-2 border-t border-line pt-3">
      {party.boxes.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {party.boxes.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(b.id);
              }}
              className="focus-ring rounded-xl border border-line bg-surface-2 p-2.5 text-start hover:border-gold/50"
            >
              <div className="flex items-center gap-1.5 text-xs text-muted">
                <Wallet className="size-3.5 text-gold" /> خزنة {BOX_CURRENCY[b.currency]}
              </div>
              <b className="mt-0.5 block" dir="ltr" style={{ textAlign: 'right' }}>
                {money(b.balance, b.currency)}
              </b>
              <span className="text-[11px] text-gold">كشف الحركة ←</span>
            </button>
          ))}
        </div>
      )}
      {onCreate && missing.length > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCreate();
          }}
          className="flex items-center gap-1 text-sm text-gold hover:underline"
        >
          <Plus className="size-4" /> {party.boxes.length ? `فتح خزنة ${BOX_CURRENCY[missing[0]]}` : 'فتح خزن الشركة (جنيه ودولار)'}
        </button>
      )}
    </div>
  );
}

/** Opens a sister company's missing boxes, each with what it held. */
export function OpenBoxesDrawer({ party, onClose }: { party: Party | null; onClose: () => void }) {
  const missing = (['EGP', 'USD'] as Currency[]).filter((c) => party && !party.boxes.some((b) => b.currency === c));
  const [opening, setOpening] = useState<Record<string, string>>({});
  useEffect(() => setOpening({}), [party]);
  const save = useAction(
    async () => {
      for (const c of missing) await partiesApi.createBox(party!.id, { currency: c, openingBalance: Number(opening[c] || 0) });
    },
    { success: 'تم فتح الخزن', invalidate: [financeKeys.all] },
  );
  return (
    <Drawer
      open={!!party}
      onClose={onClose}
      title={`خزن ${party?.name ?? ''}`}
      subtitle="فلوس الشركة الشقيقة: منفصلة عن خزن هامر وحساباتها العامة"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} onClick={() => save.mutateAsync(undefined).then(onClose, () => undefined)}>
            فتح الخزن
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {missing.map((c) => (
          <TextField
            key={c}
            label={`الرصيد الافتتاحي لخزنة ${BOX_CURRENCY[c]} (${CURRENCIES[c].label})`}
            dir="ltr"
            inputMode="decimal"
            placeholder="0"
            value={opening[c] ?? ''}
            onChange={(e) => setOpening({ ...opening, [c]: e.target.value.replace(/[^\d.]/g, '') })}
          />
        ))}
        <p className="text-xs text-muted">الرصيد الافتتاحي يتعدّل لحد أول حركة على الخزنة.</p>
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}

/** A box's statement: its balance, each line with the running balance, and its report. */
export function BoxDrawer({ boxId, onClose }: { boxId: number | null; onClose: () => void }) {
  const { can } = useAuth();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [adding, setAdding] = useState<Direction | null>(null);
  useEffect(() => {
    setFrom('');
    setTo('');
  }, [boxId]);
  const { data, error, isLoading } = useBoxStatement(boxId, { from: from || undefined, to: to || undefined });
  const cur = data?.box.currency ?? 'EGP';
  const record = can('finance.parties.record');

  const report = (): TableReport => ({
    title: `كشف حركة ${data!.box.name} - ${CURRENCIES[cur].label}`,
    filters: filterWords([
      ['من', from],
      ['إلى', to],
    ]),
    summary: [
      { label: 'رصيد أول المدة', value: money(data!.opening, cur) },
      { label: 'وارد الفترة', value: money(data!.in, cur) },
      { label: 'منصرف الفترة', value: money(data!.out, cur) },
      { label: 'الرصيد الحالي', value: money(data!.box.balance, cur) },
    ],
    signatures: true,
    sections: [
      {
        columns: [
          { header: 'التاريخ', kind: 'date' },
          { header: 'البيان', width: 46 },
          { header: 'وارد', kind: 'money' },
          { header: 'منصرف', kind: 'money' },
          { header: 'الرصيد', kind: 'money' },
        ],
        rows: [
          ['', 'رصيد أول المدة', null, null, data!.opening],
          ...data!.lines.map((l) => [l.date, `${l.reversal ? 'قيد عكسي · ' : ''}${boxLineWords(l)}`, l.direction === 'IN' ? l.amount : null, l.direction === 'OUT' ? l.amount : null, l.balance]),
        ],
        totals: [['', 'الإجمالي', data!.in, data!.out, data!.closing]],
        empty: 'لا توجد حركات في هذه الفترة',
      },
    ],
  });

  const columns: Column<BoxLine>[] = [
    { header: 'التاريخ', cell: (l) => <span className="whitespace-nowrap">{formatDate(l.date)}</span> },
    {
      header: 'البيان',
      cell: (l) => (
        <div className="flex items-start gap-2">
          {l.reversal ? (
            <Undo2 className="mt-0.5 size-4 shrink-0 text-warning" />
          ) : l.direction === 'IN' ? (
            <ArrowDownLeft className="mt-0.5 size-4 shrink-0 text-success" />
          ) : (
            <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-danger" />
          )}
          <div className="min-w-0 text-sm">
            {l.reversal && <span className="text-warning">قيد عكسي · </span>}
            {l.partyMovement ? <b>{boxLineWords(l)}</b> : boxLineWords(l)}
            {l.partyMovement && <div className="text-xs text-muted">{l.direction === 'IN' ? 'يزيد مديونية الشركة لهامر' : 'يقلل مديونية الشركة لهامر'}</div>}
          </div>
        </div>
      ),
    },
    { header: 'وارد', cell: (l) => (l.direction === 'IN' ? <span className="text-success" dir="ltr">{money(l.amount)}</span> : '') },
    { header: 'منصرف', cell: (l) => (l.direction === 'OUT' ? <span className="text-danger" dir="ltr">{money(l.amount)}</span> : '') },
    { header: 'الرصيد', cell: (l) => <b dir="ltr">{money(l.balance)}</b> },
  ];

  return (
    <Drawer
      open={!!boxId}
      onClose={onClose}
      width="max-w-3xl"
      title={data ? data.box.name : 'خزنة الشركة'}
      subtitle="فلوس الشركة الشقيقة: منفصلة عن خزن هامر وحساباتها العامة"
      actions={data ? <ReportButton build={report} /> : undefined}
    >
      <div className="space-y-4">
        {error ? <ErrorBox error={error} /> : null}
        {data && (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card p-3">
              <div className="text-xs text-muted">الرصيد الحالي</div>
              <b className="text-xl" dir="ltr">
                {money(data.box.balance, cur)}
              </b>
            </div>
            <div className="card p-3">
              <div className="text-xs text-muted">وارد الفترة</div>
              <b className="text-lg text-success" dir="ltr">
                {money(data.in, cur)}
              </b>
            </div>
            <div className="card p-3">
              <div className="text-xs text-muted">منصرف الفترة</div>
              <b className="text-lg text-danger" dir="ltr">
                {money(data.out, cur)}
              </b>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <TextField label="من" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="w-40">
            <TextField label="إلى" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          {record && (
            <div className="ms-auto flex gap-2">
              <Button variant="ghost" icon={<ArrowDownLeft className="size-4" />} onClick={() => setAdding('IN')}>
                وارد للخزنة
              </Button>
              <Button variant="ghost" icon={<ArrowUpRight className="size-4" />} onClick={() => setAdding('OUT')}>
                منصرف من الخزنة
              </Button>
            </div>
          )}
        </div>
        {data && (
          <p className="text-sm text-muted">
            رصيد أول المدة: <b dir="ltr">{money(data.opening, cur)}</b>
          </p>
        )}
        <DataTable columns={columns} rows={data?.lines ?? []} rowKey={(l) => l.id} loading={isLoading} empty="لا توجد حركات في هذه الفترة" minWidth={600} />
      </div>
      <PartyBoxEntryDrawer entry={null} boxId={boxId} direction={adding} open={!!adding} onClose={() => setAdding(null)} />
    </Drawer>
  );
}

/** Money in or out of a sister company's box alone: recorded here, approved like ours. */
export function PartyBoxEntryDrawer({
  entry,
  boxId,
  direction,
  open,
  onClose,
}: {
  entry: PartyBoxEntry | null;
  boxId?: number | null;
  direction?: Direction | null;
  open: boolean;
  onClose: () => void;
}) {
  const editable = useEditable(entry, 'finance.parties.record');
  // an edit may correct the box (same currency) and the direction (reversed and posted again)
  const [dir, setDir] = useState<Direction>('IN');
  const [box, setBox] = useState<number | ''>('');
  const { data: parties = [] } = useParties();
  const boxChoices = entry
    ? parties.flatMap((p) => p.boxes.filter((b) => b.currency === entry.box.currency).map((b) => ({ value: b.id, label: `${p.name} · خزنة ${BOX_CURRENCY[b.currency]}` })))
    : [];
  const boxMoved = !!entry && !!box && box !== entry.boxId;
  const turned = !!entry && dir !== entry.direction;
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!open) return;
    setDir(entry?.direction ?? direction ?? 'IN');
    setBox(entry?.boxId ?? '');
    setAmount(entry ? String(Number(entry.amount)) : '');
    setDate(entry?.entryDate.slice(0, 10) ?? today());
    setDescription(entry?.description ?? '');
    setNotes(entry?.notes ?? '');
    setProblem('');
  }, [open, entry]);
  const save = useAction(
    () =>
      entry
        ? partiesApi.updateBoxEntry(entry.id, {
            version: entry.version,
            ...(boxMoved ? { boxId: Number(box) } : {}),
            ...(turned ? { direction: dir } : {}),
            amount: Number(amount),
            ...(date !== entry.entryDate.slice(0, 10) ? { entryDate: date } : {}),
            description: description.trim(),
            notes: notes.trim() || null,
          })
        : partiesApi.createBoxEntry({ boxId: boxId!, direction: dir, amount: Number(amount), entryDate: date, description: description.trim(), notes: notes.trim() || undefined }),
    { success: entry ? 'تم حفظ الحركة' : 'تم تسجيل الحركة', invalidate: [financeKeys.all] },
  );
  const submit = () => {
    if (!(Number(amount) > 0)) return setProblem('أدخل مبلغاً صحيحاً');
    if (description.trim().length < 2) return setProblem('اكتب البيان');
    setProblem('');
    return save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  const cur = entry?.box.currency;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={entry ? `${dir === 'IN' ? 'وارد' : 'منصرف'} · خزنة ${BOX_CURRENCY[entry.box.currency]} · ${entry.box.party.name} #${entry.id}` : dir === 'IN' ? 'وارد لخزنة الشركة' : 'منصرف من خزنة الشركة'}
      subtitle="لا يمس خزن هامر ولا مديونية الشركة"
      footer={
        editable && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button loading={save.isPending} onClick={submit}>
              {entry ? 'حفظ التعديل' : 'تسجيل'}
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-4">
        <fieldset disabled={!editable} className="space-y-4">
          {entry && (
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField label="الخزنة" options={boxChoices} value={box} onChange={(e) => setBox(e.target.value ? Number(e.target.value) : '')} />
              <SelectField
                label="الاتجاه"
                options={[
                  { value: 'IN', label: 'وارد' },
                  { value: 'OUT', label: 'منصرف' },
                ]}
                value={dir}
                onChange={(e) => setDir(e.target.value as Direction)}
              />
            </div>
          )}
          <TextField label={`المبلغ${cur ? ` (${CURRENCIES[cur].label})` : ''}`} dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
          <TextField label="البيان" placeholder={dir === 'IN' ? 'من عميل أو جهة …' : 'إيجار مخزن، مصروف …'} value={description} onChange={(e) => setDescription(e.target.value)} />
          <EntryDate label="التاريخ" type="date" editing={!!entry} max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          <TextField label="ملاحظات (اختياري)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          {entry && (
            <CorrectionNotice
              changes={[
                ...(boxMoved ? [{ label: 'الخزنة', from: `${entry.box.party.name}`, to: boxChoices.find((b) => b.value === box)?.label ?? '' }] : []),
                ...(turned ? [{ label: 'الاتجاه', from: entry.direction === 'IN' ? 'وارد' : 'منصرف', to: dir === 'IN' ? 'وارد' : 'منصرف' }] : []),
              ]}
            />
          )}
        </fieldset>
        {problem && <p className="text-sm text-danger">{problem}</p>}
        {save.error ? <ErrorBox error={save.error} /> : null}
        {entry && <ApprovalTrail doc={entry} cancelType="PARTY_BOX" />}
      </div>
    </Drawer>
  );
}

/**
 * Money between us and a sister company: its own box on the other side, when it has one
 * in the currency. Nothing shows for a party with no box.
 */
export function PartyBoxPicker({
  partyId,
  kind,
  currency,
  value,
  onChange,
}: {
  partyId: number | null;
  kind: 'FUNDING' | 'PAYMENT';
  currency?: Currency;
  value: number | '';
  onChange: (v: number | '') => void;
}) {
  const { data: boxes = [] } = usePartyBoxes(partyId);
  const choices = boxes.filter((b) => !currency || b.currency === currency);
  // another party or currency: the box picked no longer fits
  useEffect(() => {
    if (value && !choices.some((b) => b.id === value)) onChange('');
  }, [value, choices, onChange]);
  if (!choices.length) return null;
  return (
    <div className="space-y-1">
      <SelectField
        label={kind === 'PAYMENT' ? 'وصلت إلى خزنة الشركة (اختياري)' : 'خرجت من خزنة الشركة (اختياري)'}
        placeholder="بدون خزنة"
        options={choices.map((b) => ({ value: b.id, label: `خزنة ${BOX_CURRENCY[b.currency]} · ${money(b.balance, b.currency)}` }))}
        value={value}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}
      />
      <p className="text-xs text-muted">
        {kind === 'PAYMENT' ? 'تزيد خزنة الشركة بنفس المبلغ، وتزيد مديونيتها لهامر.' : 'تقل خزنة الشركة بنفس المبلغ، وتقل مديونيتها لهامر.'}
      </p>
    </div>
  );
}
