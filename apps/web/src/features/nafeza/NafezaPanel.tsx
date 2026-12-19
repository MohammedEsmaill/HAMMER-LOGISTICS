import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ClipboardCopy, OctagonX, Plus, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { money } from '../finance/api';
import { itemsOf, nafezaApi, nafezaKeys, useNafezaLists, useNafezaTab, type NafezaTab } from './api';

const at = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '');
const today = () => new Date().toISOString().slice(0, 10);

function Card({ title, actions, children, className = '' }: { title: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card space-y-3 p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-gold">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Every change answers with the whole tab: it replaces the cached one, the lists refresh. */
function useNafezaChange(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fn: () => Promise<NafezaTab>) => fn(),
    onSuccess: async (tab) => {
      qc.setQueryData(nafezaKeys.tab(id), tab);
      await qc.invalidateQueries({ queryKey: ['nafeza', 'board'] });
    },
    onError: toastError,
  });
}

const STEPS: { key: NafezaTab['state']['step']; label: string }[] = [
  { key: 'REGISTERED', label: 'تسجيل الشحنة' },
  { key: 'ACID', label: 'تم إصدار ACID' },
  { key: 'ATTACHMENTS', label: 'مرفقات الشحنة' },
  { key: 'DO', label: 'سحب الإذن' },
  { key: 'WORKING', label: 'جاري العمل' },
  { key: 'APPROVED', label: 'معتمدة' },
];

/** The six steps of a sea import's Nafeza work, worked out from what is recorded. */
function Stepper({ tab, registeredAt, doDate }: { tab: NafezaTab; registeredAt: string; doDate?: string | null }) {
  const s = tab.state;
  const current = STEPS.findIndex((x) => x.key === s.step);
  const sub = (i: number): string => {
    const key = STEPS[i].key;
    if (key === 'REGISTERED') return formatDate(registeredAt);
    if (key === 'ACID') return 'مع التسجيل';
    if (key === 'ATTACHMENTS')
      return s.attachments === 'OK' ? 'سليمة' : s.attachments === 'BAD' ? `بها مشكلة · ${s.days} يوم` : i <= current ? `بدون مرفقات · ${s.days} يوم` : '';
    if (key === 'DO') return doDate ? formatDate(doDate) : '';
    if (key === 'WORKING') return i === current ? `${s.label} · ${s.days} يوم` : 'شهادة · كشف · تثمين';
    return s.approved ? 'انتهى دور النافذة' : 'ينتهي دور النافذة';
  };
  const done = (i: number) => (s.approved ? true : i < current);
  const fill = s.approved ? 100 : (current / (STEPS.length - 1)) * 100;
  return (
    <Card
      title="حالة النافذة"
      actions={
        <span className="text-xs text-muted">
          كل القسم يتابع{tab.updatedByName && <> · آخر تحديث: <b className="text-ink">{tab.updatedByName}</b> {at(tab.updatedAt)}</>}
        </span>
      }
    >
      <div className="relative grid grid-cols-6 pt-1">
        <div className="absolute inset-x-[8.33%] top-[22px] h-1 rounded-full bg-line">
          <div className="absolute inset-y-0 start-0 rounded-full bg-success" style={{ width: `${fill}%` }} />
        </div>
        {STEPS.map((step, i) => {
          const isDone = done(i);
          const isNow = !s.approved && i === current;
          const bad = isNow && s.problem;
          return (
            <div key={step.key} className="relative px-1 text-center">
              <div
                className={`relative z-10 mx-auto mb-2 grid size-10 place-items-center rounded-full border-[3px] border-surface text-sm font-bold text-white ${
                  isDone ? 'bg-success' : bad ? 'bg-danger ring-4 ring-danger/20' : isNow ? 'bg-gold ring-4 ring-gold/20' : 'bg-line text-muted'
                }`}
              >
                {isDone ? <Check className="size-4" /> : bad ? '!' : i + 1}
              </div>
              <div className={`text-sm font-bold ${bad ? 'text-danger' : isNow ? 'text-gold' : isDone ? '' : 'text-muted'}`}>{step.label}</div>
              <div className={`mt-0.5 min-h-4 text-xs ${bad ? 'font-semibold text-danger' : isNow ? 'font-semibold text-gold' : 'text-muted'}`}>{sub(i)}</div>
            </div>
          );
        })}
      </div>
      {(s.step === 'WORKING' || s.approved) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-3 text-sm">
          <span className="text-xs text-muted">تفاصيل «جاري العمل»:</span>
          {s.detail.map((d, i) => (
            <span key={d.key} className="flex items-center gap-2">
              {i > 0 && <span className="text-muted">←</span>}
              <span
                className={`rounded-full px-3 py-1 text-xs ${
                  d.state === 'DONE' ? 'bg-success/12 text-success' : d.state === 'NOW' ? 'border border-gold bg-gold/12 font-bold text-gold' : 'bg-surface-2 text-muted'
                }`}
              >
                {d.label}
                {d.state === 'DONE' && ` ✓${d.date ? ` ${formatDate(d.date)}` : ''}`}
                {d.state === 'NONE' && ': بدون'}
                {d.state === 'NOW' && ` · من ${s.days} يوم`}
              </span>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

const ATT_STATES = [
  { key: 'MISSING', label: 'لم يُرفع', on: 'bg-surface-2 font-bold text-ink' },
  { key: 'OK', label: 'سليم', on: 'bg-success/15 font-bold text-success' },
  { key: 'PROBLEM', label: 'به مشكلة', on: 'bg-danger/15 font-bold text-danger' },
] as const;

function AttachmentsCard({ tab, edit, run, fileNo }: { tab: NafezaTab; edit: boolean; run: (fn: () => Promise<NafezaTab>) => void; fileNo: string }) {
  const { data: lists } = useNafezaLists();
  const [reasonFor, setReasonFor] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [adding, setAdding] = useState<number | ''>('');
  const others = itemsOf(lists, 'ATTACHMENT').filter((i) => !tab.attachments.some((a) => a.itemId === i.id));
  const copy = async () => {
    const wanted = tab.attachments.filter((a) => a.state !== 'OK');
    const text = wanted.length
      ? `الشحنة ${fileNo}: المطلوب على موقع نافذة\n${wanted.map((a) => `- ${a.name}${a.state === 'PROBLEM' && a.reason ? `: ${a.reason}` : ' (لم يُرفع)'}`).join('\n')}`
      : `الشحنة ${fileNo}: كل المرفقات على نافذة سليمة.`;
    await navigator.clipboard.writeText(text).catch(() => undefined);
    toast.success('نُسخت الرسالة');
  };
  return (
    <Card title="مرفقات الشحنة على موقع نافذة" actions={<span className="text-xs text-muted">على كل مرفق اسم آخر من عدّله</span>}>
      <div className="divide-y divide-line">
        {tab.attachments.map((a) => (
          <div key={a.itemId} className="py-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="min-w-0 flex-1 font-medium">
                {a.name}
                {a.byName && <span className="text-xs font-normal text-muted"> · {a.byName} {at(a.at)}</span>}
              </span>
              <div className="inline-flex overflow-hidden rounded-xl border border-line text-xs" role="radiogroup" aria-label={a.name}>
                {ATT_STATES.map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    role="radio"
                    aria-checked={a.state === st.key}
                    disabled={!edit}
                    onClick={() => {
                      if (st.key === 'PROBLEM') {
                        setReasonFor(a.itemId);
                        setReason(a.reason ?? '');
                      } else run(() => nafezaApi.setAttachment(tab.id, { itemId: a.itemId, state: st.key }));
                    }}
                    className={`border-s border-line px-3 py-1.5 first:border-s-0 disabled:cursor-default ${a.state === st.key ? st.on : 'text-muted hover:bg-gold/5'}`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              {edit && (
                <button type="button" className="text-muted hover:text-danger" aria-label={`إزالة ${a.name}`} onClick={() => run(() => nafezaApi.removeAttachment(tab.id, a.itemId))}>
                  <X className="size-4" />
                </button>
              )}
            </div>
            {a.state === 'PROBLEM' && a.reason && reasonFor !== a.itemId && <p className="mt-1 text-xs text-danger">السبب: {a.reason}</p>}
            {reasonFor === a.itemId && (
              <div className="mt-2 flex items-end gap-2">
                <div className="flex-1">
                  <TextField label="سبب المشكلة" value={reason} autoFocus onChange={(e) => setReason(e.target.value)} placeholder="مثلاً: الختم غير واضح" />
                </div>
                <Button
                  onClick={() => {
                    run(() => nafezaApi.setAttachment(tab.id, { itemId: a.itemId, state: 'PROBLEM', reason }));
                    setReasonFor(null);
                  }}
                  disabled={!reason.trim()}
                >
                  حفظ
                </Button>
                <Button variant="ghost" onClick={() => setReasonFor(null)}>
                  إلغاء
                </Button>
              </div>
            )}
          </div>
        ))}
        {!tab.attachments.length && <p className="py-2 text-sm text-muted">لا توجد مرفقات في القائمة.</p>}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {edit && others.length > 0 && (
          <div className="flex items-end gap-2">
            <div className="w-48">
              <SelectField label="مرفق آخر" placeholder="اختر" options={others.map((o) => ({ value: o.id, label: o.name }))} value={adding} onChange={(e) => setAdding(e.target.value ? Number(e.target.value) : '')} />
            </div>
            <Button
              variant="ghost"
              icon={<Plus className="size-4" />}
              disabled={!adding}
              onClick={() => {
                run(() => nafezaApi.setAttachment(tab.id, { itemId: Number(adding), state: 'MISSING' }));
                setAdding('');
              }}
            >
              إضافة
            </Button>
          </div>
        )}
        <div className="flex-1" />
        {edit && tab.attachments.some((a) => a.state !== 'OK') && (
          <Button variant="ghost" icon={<Check className="size-4" />} onClick={() => run(() => nafezaApi.allOk(tab.id))}>
            كل المرفقات سليمة
          </Button>
        )}
        <Button variant="ghost" icon={<ClipboardCopy className="size-4" />} onClick={() => void copy()}>
          نسخ رسالة للعميل
        </Button>
      </div>
    </Card>
  );
}

function Tick({ label, stamp, edit, onChange, hint }: { label: string; stamp: { byName: string; at: string } | null; edit: boolean; onChange: (on: boolean) => void; hint?: string }) {
  return (
    <label className={`flex items-center gap-3 border-b border-line py-2 ${edit ? 'cursor-pointer' : ''}`}>
      <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={!!stamp} disabled={!edit} onChange={(e) => onChange(e.target.checked)} />
      <span className="flex-1 font-semibold">
        {label} {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
      </span>
      {stamp && (
        <span className="text-xs text-muted">
          {stamp.byName} · {at(stamp.at)}
        </span>
      )}
    </label>
  );
}

function BeforeDoCard({ tab, edit, run }: { tab: NafezaTab; edit: boolean; run: (fn: () => Promise<NafezaTab>) => void }) {
  const { data: lists } = useNafezaLists();
  const [bank, setBank] = useState<{ bankName: string; ref: string; date: string } | null>(null);
  return (
    <Card
      title="قبل سحب الإذن"
      actions={
        <div className="w-40">
          <SelectField
            label="نوع التعاقد"
            placeholder="لم يُحدد"
            disabled={!edit}
            options={itemsOf(lists, 'CONTRACT_TERM').map((t) => ({ value: t.id, label: t.name }))}
            value={tab.contractTermId ?? ''}
            onChange={(e) => {
              const contractTermId = e.target.value ? Number(e.target.value) : null;
              run(() => nafezaApi.update(tab.id, { contractTermId }));
            }}
          />
        </div>
      }
    >
      <Tick label="ربط المانيفست" stamp={tab.manifest} edit={edit} onChange={(on) => run(() => nafezaApi.setFlag(tab.id, 'MANIFEST', on))} />
      {tab.freightAsked && (
        <Tick label="استلمت إيصال النولون من العميل" hint={`(${tab.contractTerm?.name})`} stamp={tab.freight} edit={edit} onChange={(on) => run(() => nafezaApi.setFlag(tab.id, 'FREIGHT', on))} />
      )}
      <Tick
        label="ربط البنك"
        stamp={tab.bank}
        edit={edit}
        onChange={(on) => (on ? setBank({ bankName: '', ref: '', date: today() }) : run(() => nafezaApi.setBank(tab.id, { on: false })))}
      />
      {tab.bank && !bank && (
        <div className="grid gap-2 sm:grid-cols-3">
          <Info label="البنك" value={tab.bank.bankName} />
          <Info label="رقم نموذج 4 / المرجع" value={tab.bank.ref ?? '—'} />
          <Info label="تاريخ الربط" value={tab.bank.date ? formatDate(tab.bank.date) : '—'} />
        </div>
      )}
      {bank && (
        <div className="grid items-end gap-2 sm:grid-cols-4">
          <TextField label="البنك" value={bank.bankName} onChange={(e) => setBank({ ...bank, bankName: e.target.value })} />
          <TextField label="رقم نموذج 4 / المرجع" dir="ltr" value={bank.ref} onChange={(e) => setBank({ ...bank, ref: e.target.value })} />
          <TextField label="تاريخ الربط" type="date" max={today()} value={bank.date} onChange={(e) => setBank({ ...bank, date: e.target.value })} />
          <div className="flex gap-2">
            <Button
              disabled={!bank.bankName.trim()}
              onClick={() => {
                run(() => nafezaApi.setBank(tab.id, { on: true, bankName: bank.bankName, ref: bank.ref || undefined, date: bank.date || undefined }));
                setBank(null);
              }}
            >
              حفظ
            </Button>
            <Button variant="ghost" onClick={() => setBank(null)}>
              إلغاء
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function Info({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return (
    <div className={`rounded-xl bg-surface-2 px-3 py-2 ${tone}`}>
      <div className="text-xs text-muted">{label}</div>
      <div className="font-bold">{value}</div>
    </div>
  );
}

function AgreementCard({ tab, edit, run }: { tab: NafezaTab; edit: boolean; run: (fn: () => Promise<NafezaTab>) => void }) {
  const { data: lists } = useNafezaLists();
  const [cert, setCert] = useState<string | null>(null);
  return (
    <Card title="اتفاقية الإعفاء">
      <label className={`flex items-center gap-3 font-semibold ${edit ? 'cursor-pointer' : ''}`}>
        <input
          type="checkbox"
          className="size-4 accent-[var(--gold)]"
          checked={tab.agreementApplies}
          disabled={!edit}
          onChange={(e) => {
            // read now: the box is put back to the saved value before the request runs
            const agreementApplies = e.target.checked;
            run(() => nafezaApi.update(tab.id, { agreementApplies }));
          }}
        />
        متطبق عليها اتفاقية إعفاء
      </label>
      {tab.agreementApplies && (
        <div className="grid gap-2 sm:grid-cols-2">
          <SelectField
            label="الاتفاقية"
            placeholder="اختر الاتفاقية"
            disabled={!edit}
            options={itemsOf(lists, 'AGREEMENT').map((t) => ({ value: t.id, label: t.name }))}
            value={tab.agreementId ?? ''}
            onChange={(e) => {
              const agreementId = e.target.value ? Number(e.target.value) : null;
              run(() => nafezaApi.update(tab.id, { agreementId }));
            }}
          />
          <TextField
            label="شهادة المنشأ المطلوبة (اختياري)"
            placeholder="مثلاً: EUR 1"
            disabled={!edit}
            value={cert ?? tab.originCertificate ?? ''}
            onChange={(e) => setCert(e.target.value)}
            onBlur={() => {
              if (cert !== null && cert !== (tab.originCertificate ?? '')) run(() => nafezaApi.update(tab.id, { originCertificate: cert || null }));
              setCert(null);
            }}
          />
        </div>
      )}
    </Card>
  );
}

/** The declared and accepted values (EGP), optional: part of the Nafeza data. */
function ValuesCard({ tab, edit, run }: { tab: NafezaTab; edit: boolean; run: (fn: () => Promise<NafezaTab>) => void }) {
  const [form, setForm] = useState<{ declared: string; accepted: string } | null>(null);
  const d = tab.declaredValue ? Number(tab.declaredValue) : null;
  const a = tab.acceptedValue ? Number(tab.acceptedValue) : null;
  const diff = d !== null && a !== null ? a - d : null;
  return (
    <Card
      title="بيانات النافذة: القيمة"
      actions={
        edit && !form ? (
          <Button variant="ghost" className="h-8 px-3 text-xs" onClick={() => setForm({ declared: tab.declaredValue ?? '', accepted: tab.acceptedValue ?? '' })}>
            تعديل
          </Button>
        ) : undefined
      }
    >
      {form ? (
        <div className="grid items-end gap-2 sm:grid-cols-3">
          <TextField label="القيمة المقر عنها (ج، اختياري)" inputMode="decimal" dir="ltr" value={form.declared} onChange={(e) => setForm({ ...form, declared: e.target.value.replace(/[^\d.]/g, '') })} />
          <TextField label="القيمة المقبولة (ج، اختياري)" inputMode="decimal" dir="ltr" value={form.accepted} onChange={(e) => setForm({ ...form, accepted: e.target.value.replace(/[^\d.]/g, '') })} />
          <div className="flex gap-2">
            <Button
              onClick={() => {
                run(() =>
                  nafezaApi.update(tab.id, {
                    declaredValue: form.declared ? Number(form.declared) : null,
                    acceptedValue: form.accepted ? Number(form.accepted) : null,
                  }),
                );
                setForm(null);
              }}
            >
              حفظ
            </Button>
            <Button variant="ghost" onClick={() => setForm(null)}>
              إلغاء
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-3">
          <Info label="القيمة المقر عنها" value={d !== null ? money(d, 'EGP') : '—'} />
          <Info label="القيمة المقبولة" value={a !== null ? money(a, 'EGP') : '—'} />
          <Info
            label="الفرق"
            value={diff !== null ? `${diff >= 0 ? '+' : '−'}${money(Math.abs(diff), 'EGP')}${d ? ` (${((diff / d) * 100).toFixed(1)}%)` : ''}` : '—'}
            tone={diff ? 'bg-warning/10' : ''}
          />
        </div>
      )}
    </Card>
  );
}

function HoldsCard({ tab, edit, run }: { tab: NafezaTab; edit: boolean; run: (fn: () => Promise<NafezaTab>) => void }) {
  const { data: lists } = useNafezaLists();
  const [form, setForm] = useState<{ typeId: number | ''; note: string; expectedOn: string } | null>(null);
  const open = tab.holds.filter((h) => !h.resolvedAt);
  const closed = tab.holds.filter((h) => h.resolvedAt).slice(0, 4);
  return (
    <Card
      title="العوائق"
      actions={
        edit && !form ? (
          <Button icon={<Plus className="size-4" />} onClick={() => setForm({ typeId: '', note: '', expectedOn: '' })}>
            عائق
          </Button>
        ) : undefined
      }
    >
      {form && (
        <div className="space-y-2 rounded-xl border border-gold/40 bg-gold/5 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <SelectField
              label="نوع العائق"
              placeholder="اختر"
              options={itemsOf(lists, 'HOLD_TYPE').map((t) => ({ value: t.id, label: t.name }))}
              value={form.typeId}
              onChange={(e) => setForm({ ...form, typeId: e.target.value ? Number(e.target.value) : '' })}
            />
            <TextField label="الموعد المتوقع (اختياري)" type="date" value={form.expectedOn} onChange={(e) => setForm({ ...form, expectedOn: e.target.value })} />
          </div>
          <TextField label="التفاصيل (اختياري)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setForm(null)}>
              إلغاء
            </Button>
            <Button
              disabled={!form.typeId}
              onClick={() => {
                run(() => nafezaApi.openHold(tab.id, { typeId: Number(form.typeId), note: form.note || undefined, expectedOn: form.expectedOn || undefined }));
                setForm(null);
              }}
            >
              فتح العائق
            </Button>
          </div>
        </div>
      )}
      {open.map((h) => (
        <div key={h.id} className="flex items-center gap-3 rounded-xl border border-danger/40 bg-danger/5 px-3 py-2.5">
          <OctagonX className="size-5 shrink-0 text-danger" />
          <div className="min-w-0 flex-1">
            <div>
              <b>{h.type.name}</b>
              {h.note && <span> — {h.note}</span>}
            </div>
            <div className="text-xs text-muted">
              فتحه {h.openedBy} {formatDate(h.openedAt)}
              {h.expectedOn && (
                <span className={h.overdue ? 'font-semibold text-danger' : ''}>
                  {' '}
                  · المتوقع {formatDate(h.expectedOn)}
                  {h.overdue && ' (عدّى موعده)'}
                </span>
              )}
            </div>
          </div>
          {edit && (
            <Button variant="ghost" className="h-8 px-3 text-xs" onClick={() => run(() => nafezaApi.resolveHold(tab.id, h.id))}>
              تم الحل
            </Button>
          )}
        </div>
      ))}
      {closed.map((h) => (
        <div key={h.id} className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/5 px-3 py-2 text-sm">
          <Check className="size-4 text-success" />
          <span className="font-semibold text-success">{h.type.name}</span>
          <span className="text-xs text-muted">
            اتحل {formatDate(h.resolvedAt)} · {h.resolvedBy}
          </span>
        </div>
      ))}
      {!open.length && !closed.length && !form && <p className="text-sm text-muted">لا عوائق على الشحنة.</p>}
    </Card>
  );
}

/** One tick of a paper: who ticked it and when, shown under the box. */
function DocTick({ label, value, edit, onChange }: { label: string; value: { byName: string; at: string } | null; edit: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={`inline-flex flex-col items-center gap-0.5 ${edit ? 'cursor-pointer' : 'cursor-default'}`}>
      <input type="checkbox" className="size-4 accent-[var(--gold)]" aria-label={label} checked={!!value} disabled={!edit} onChange={(e) => onChange(e.target.checked)} />
      {value && <span className="whitespace-nowrap text-[11px] text-muted">{value.byName} · {at(value.at)}</span>}
    </label>
  );
}

/** «مستندات تشغيل الشهادة»: each shipment picks its papers and ticks received / uploaded. */
function DocsCard({ tab, edit, run }: { tab: NafezaTab; edit: boolean; run: (fn: () => Promise<NafezaTab>) => void }) {
  const { data: lists } = useNafezaLists();
  const [adding, setAdding] = useState<number | ''>('');
  const others = itemsOf(lists, 'CERT_DOC').filter((i) => !tab.docs.some((d) => d.itemId === i.id));
  return (
    <Card title="مستندات تشغيل الشهادة">
      {tab.docs.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="cell-start py-2 font-medium">المستند</th>
                <th className="w-28 py-2 font-medium">استُلم</th>
                <th className="w-28 py-2 font-medium">تم الرفع</th>
                <th className="w-24 py-2 font-medium">الحالة</th>
                {edit && <th className="w-8" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tab.docs.map((d) => (
                <tr key={d.itemId}>
                  <td className="cell-start py-2 font-medium">{d.name}</td>
                  <td className="py-2 text-center">
                    <DocTick label={`${d.name}: استُلم`} value={d.received} edit={edit} onChange={(on) => run(() => nafezaApi.setDoc(tab.id, { itemId: d.itemId, received: on }))} />
                  </td>
                  <td className="py-2 text-center">
                    <DocTick label={`${d.name}: تم الرفع`} value={d.uploaded} edit={edit} onChange={(on) => run(() => nafezaApi.setDoc(tab.id, { itemId: d.itemId, uploaded: on }))} />
                  </td>
                  <td className="py-2 text-center">
                    <span
                      className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs ${
                        d.uploaded ? 'bg-success/12 text-success' : d.received ? 'bg-gold/12 text-gold' : 'bg-danger/10 text-danger'
                      }`}
                    >
                      {d.uploaded ? 'مكتمل' : d.received ? 'لم يُرفع' : 'لم يُستلم'}
                    </span>
                  </td>
                  {edit && (
                    <td className="py-2 text-center">
                      <button type="button" className="text-muted hover:text-danger" aria-label={`إزالة ${d.name}`} onClick={() => run(() => nafezaApi.removeDoc(tab.id, d.itemId))}>
                        <X className="size-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted">لم يُختر مستند بعد. اختر المستندات المطلوبة لهذه الشحنة من القائمة.</p>
      )}
      {edit && others.length > 0 && (
        <div className="flex items-end gap-2">
          <div className="w-64">
            <SelectField label="مستند" placeholder="اختر" options={others.map((o) => ({ value: o.id, label: o.name }))} value={adding} onChange={(e) => setAdding(e.target.value ? Number(e.target.value) : '')} />
          </div>
          <Button
            variant="ghost"
            icon={<Plus className="size-4" />}
            disabled={!adding}
            onClick={() => {
              run(() => nafezaApi.setDoc(tab.id, { itemId: Number(adding) }));
              setAdding('');
            }}
          >
            إضافة
          </Button>
        </div>
      )}
    </Card>
  );
}

function FollowUpCard({ tab, edit, run }: { tab: NafezaTab; edit: boolean; run: (fn: () => Promise<NafezaTab>) => void }) {
  const [text, setText] = useState('');
  return (
    <Card title="المتابعة اليومية">
      <div className="max-h-80 divide-y divide-line overflow-y-auto">
        {tab.followUps.map((f) => (
          <div key={f.id} className="py-2 text-sm">
            <b>
              {at(f.at)} · {f.by}
            </b>
            <p className="whitespace-pre-line">{f.text}</p>
          </div>
        ))}
        {!tab.followUps.length && <p className="py-2 text-sm text-muted">لا متابعات بعد.</p>}
      </div>
      {edit && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <TextField label="متابعة جديدة" value={text} placeholder="اكتب متابعة…" onChange={(e) => setText(e.target.value)} />
          </div>
          <Button
            disabled={text.trim().length < 2}
            onClick={() => {
              run(() => nafezaApi.followUp(tab.id, text));
              setText('');
            }}
          >
            إضافة
          </Button>
        </div>
      )}
    </Card>
  );
}

/**
 * The Nafeza follow-up of a sea import, inside its «النافذة» tab: the steps, the
 * attachments on the Nafeza site, what holds it up, the checklists, the ticks before the
 * delivery order, the agreement and the values, and the daily follow-up. The existing
 * Nafeza data and the inspections come below it (`children`).
 */
export function NafezaPanel({
  shipment,
  children,
  inspections,
}: {
  shipment: { id: number; fileNo: string; createdAt: string; deliveryOrderDate?: string | null; version: number };
  children: ReactNode;
  inspections: ReactNode;
}) {
  const { can } = useAuth();
  const edit = can('shipments.nafeza');
  const { data: tab, error, refetch } = useNafezaTab(shipment.id);
  // a date written in the Nafeza data below moves the steps: read them again
  useEffect(() => {
    void refetch();
  }, [shipment.version, refetch]);
  const change = useNafezaChange(shipment.id);
  const run = (fn: () => Promise<NafezaTab>) => change.mutate(fn);
  if (error) return <>{children}</>;
  if (!tab) return <div className="h-40 rounded-2xl shimmer" />;
  return (
    <div className="space-y-4">
      <Stepper tab={tab} registeredAt={shipment.createdAt} doDate={shipment.deliveryOrderDate} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <AttachmentsCard tab={tab} edit={edit} run={run} fileNo={shipment.fileNo} />
          <BeforeDoCard tab={tab} edit={edit} run={run} />
          <AgreementCard tab={tab} edit={edit} run={run} />
          <ValuesCard tab={tab} edit={edit} run={run} />
        </div>
        <div className="space-y-4">
          <HoldsCard tab={tab} edit={edit} run={run} />
          <DocsCard tab={tab} edit={edit} run={run} />
          {inspections}
          <FollowUpCard tab={tab} edit={edit} run={run} />
        </div>
      </div>
      {children}
    </div>
  );
}

/** The header's chip: where the sea import stands for the Nafeza team, and since when. */
export function NafezaChip({ shipmentId }: { shipmentId: number }) {
  const { data: tab } = useNafezaTab(shipmentId);
  if (!tab) return null;
  const s = tab.state;
  const held = tab.holds.find((h) => !h.resolvedAt);
  const tone = s.approved ? 'border-success/30 bg-success/12 text-success' : s.problem || held ? 'border-danger/30 bg-danger/10 text-danger' : 'border-warning/30 bg-warning/10 text-warning';
  return (
    <span className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${tone}`} title="حالة النافذة">
      النافذة: {held ? `متوقفة · ${held.type.name}` : s.label}
      {!s.approved && ` · ${s.days} يوم`}
    </span>
  );
}
