import { useQueryClient } from '@tanstack/react-query';
import { Building, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { toastError } from '@/lib/mutations';
import { DEPARTMENTS, employeeKeys, useEmployeeOptions } from '../employees/api';
import { money } from '../finance/api';
import { assetKeys, officesApi, officesKey, useOffices, type Office } from '../finance/assets-api';

interface Form {
  name: string;
  managerEmployeeId: number | '';
  memberIds: number[];
  notes: string;
}
const EMPTY: Form = { name: '', managerEmployeeId: '', memberIds: [], notes: '' };

const assetsWord = (n: number) => (n === 0 ? 'لا أصول' : n === 1 ? 'أصل واحد' : n === 2 ? 'أصلان' : n <= 10 ? `${n} أصول` : `${n} أصلاً`);

/**
 * «المكاتب والأقسام»: the CEO's office, the buffet, the accounts office … Each has who
 * answers for it and who works in it (one office per employee); its fixed assets are
 * counted on its card.
 */
export function OfficesTab() {
  const { can } = useAuth();
  const add = can('lookups.add');
  const manage = can('lookups.manage');
  const queryClient = useQueryClient();
  const { data: offices = [], isLoading } = useOffices();
  const [editing, setEditing] = useState<Office | 'new' | null>(null);
  const { data: employees = [] } = useEmployeeOptions(undefined, !!editing);
  const [deleting, setDeleting] = useState<Office | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [find, setFind] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const officeName = useMemo(() => new Map(offices.map((o) => [o.id, o.name])), [offices]);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: officesKey }),
      queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
      queryClient.invalidateQueries({ queryKey: assetKeys.all }),
    ]);

  const open = (o: Office | 'new') => {
    setEditing(o);
    setForm(o === 'new' ? EMPTY : { name: o.name, managerEmployeeId: o.managerEmployeeId ?? '', memberIds: o.members.map((m) => m.id), notes: o.notes ?? '' });
    setFind('');
    setProblem('');
  };
  const save = async () => {
    const name = form.name.trim();
    if (name.length < 2) return setProblem('اكتب اسم المكتب');
    setBusy(true);
    try {
      const body = { name, managerEmployeeId: form.managerEmployeeId || null, memberIds: form.memberIds, notes: form.notes.trim() || null };
      if (editing === 'new') await officesApi.create(body);
      else if (editing) await officesApi.update(editing.id, body);
      await refresh();
      setEditing(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const current = editing && editing !== 'new' ? editing.id : null;
  const shown = employees.filter((e) => !find.trim() || e.fullName.includes(find.trim()) || e.code.includes(find.trim()));
  const toggle = (id: number) => setForm((f) => ({ ...f, memberIds: f.memberIds.includes(id) ? f.memberIds.filter((x) => x !== id) : [...f.memberIds, id] }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">كل مكتب أو قسم له مسؤول وأفراد يعملون فيه، وتُسجَّل عليه أصوله الثابتة. الموظف يتبع مكتباً واحداً.</p>
        {add && (
          <Button icon={<Plus className="size-4" />} onClick={() => open('new')}>
            مكتب جديد
          </Button>
        )}
      </div>
      {!isLoading && offices.length === 0 && <EmptyState text="لا توجد مكاتب بعد. أضف مكتب المدير والبوفيه ومكاتب الأقسام." />}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {offices.map((o) => (
          <div key={o.id} className="card space-y-3 p-4">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/10 text-gold">
                <Building className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{o.name}</div>
                <div className="text-xs text-muted">
                  المسؤول: <b className="text-ink">{o.manager?.fullName ?? '—'}</b>
                </div>
              </div>
              {manage && (
                <span className="flex gap-1">
                  <IconButton label={`تعديل ${o.name}`} onClick={() => open(o)}>
                    <Pencil className="size-3.5" />
                  </IconButton>
                  {o.assets.count === 0 && (
                    <IconButton label={`حذف ${o.name}`} onClick={() => setDeleting(o)}>
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  )}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {o.members.length === 0 ? (
                <span className="text-xs text-muted">لا أفراد مسجّلون</span>
              ) : (
                o.members.map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1 rounded-full bg-gold/10 px-2.5 py-0.5 text-xs text-gold">
                    <UserRound className="size-3" />
                    {m.fullName}
                  </span>
                ))
              )}
            </div>
            <div className="flex items-center justify-between border-t border-line pt-2 text-xs text-muted">
              <span>{assetsWord(o.assets.count)}</span>
              {o.assets.count > 0 && <span className="tabular-nums">{money(o.assets.cost, 'EGP')}</span>}
            </div>
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={!!deleting}
        title="حذف مكتب"
        message={`سيُحذف «${deleting?.name}» من القائمة، ويبقى أفراده بلا مكتب.`}
        confirmLabel="حذف"
        onConfirm={async () => {
          await officesApi.remove(deleting!.id);
          await refresh();
        }}
        onClose={() => setDeleting(null)}
      />
      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'مكتب جديد' : 'تعديل المكتب'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              إلغاء
            </Button>
            <Button loading={busy} onClick={save}>
              حفظ
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <TextField label="اسم المكتب أو القسم" placeholder="مثلاً: البوفيه" maxLength={80} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <SelectField
            label="المسؤول (اختياري)"
            placeholder="بدون"
            options={employees.map((e) => ({ value: e.id, label: `${e.fullName} · ${e.code}` }))}
            value={form.managerEmployeeId}
            onChange={(e) => setForm((f) => ({ ...f, managerEmployeeId: e.target.value ? Number(e.target.value) : '' }))}
          />
          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="font-medium text-muted">الأفراد الذين يعملون فيه</span>
              <span className="text-xs text-gold">{form.memberIds.length} مختار</span>
            </div>
            <SearchInput value={find} onChange={setFind} placeholder="بحث بالاسم أو الكود" />
            <div className="mt-2 max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {shown.map((e) => {
                const elsewhere = e.officeId && e.officeId !== current ? officeName.get(e.officeId) : null;
                return (
                  <label key={e.id} className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-gold/5">
                    <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={form.memberIds.includes(e.id)} onChange={() => toggle(e.id)} />
                    <span className="flex-1">
                      {e.fullName} <span className="text-xs text-muted">· {DEPARTMENTS[e.department]}</span>
                    </span>
                    {elsewhere && <span className="text-xs text-warning">في: {elsewhere}</span>}
                  </label>
                );
              })}
              {shown.length === 0 && <div className="p-3 text-xs text-muted">لا يوجد موظفون بهذا الاسم.</div>}
            </div>
            <p className="mt-1.5 text-xs text-muted">عمال البوفيه يُسجَّلون أولاً في «شئون العاملين» بقسم «الخدمات والبوفيه». ومن يُختار وهو في مكتب آخر ينتقل إلى هذا المكتب.</p>
          </div>
          <TextField label="ملاحظات (اختياري)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          {problem && <p className="text-sm text-danger">{problem}</p>}
        </div>
      </Drawer>
    </div>
  );
}
