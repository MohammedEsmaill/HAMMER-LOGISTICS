import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge, IconButton } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import { transferPurposesKey, useTransferPurposes, type PurposeFlag, type TransferPurpose } from '../finance/custody-api';

/** Where a purpose is offered, in the list's order. */
const PLACES: { flag: PurposeFlag; label: string; short: string }[] = [
  { flag: 'forShippingLine', label: 'تحويل لخط ملاحي', short: 'خط ملاحي' },
  { flag: 'forUsd', label: 'معاملة دولاري', short: 'دولاري' },
  { flag: 'forAgent', label: 'عهدة مندوب توكيلات', short: 'مندوب' },
];

type Form = { name: string } & Record<PurposeFlag, boolean>;
const EMPTY: Form = { name: '', forShippingLine: true, forUsd: true, forAgent: false };

const usage = (n: number) => (n === 0 ? 'لم يُستخدم' : n === 1 ? 'عملية واحدة' : n === 2 ? 'عمليتان' : n <= 10 ? `${n} عمليات` : `${n} عملية`);

/**
 * «أغراض التحويل»: one list for a transfer to a shipping line, a USD spend and an agent's
 * custody, each purpose offered where it is ticked. Its name is the line on the client's
 * statement; who keeps the fixed lists adds, renames and stops (one used is not deleted).
 */
export function TransferPurposesTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const queryClient = useQueryClient();
  const { data: purposes = [], isLoading } = useTransferPurposes();
  const [editing, setEditing] = useState<TransferPurpose | 'new' | null>(null);
  const [deleting, setDeleting] = useState<TransferPurpose | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: transferPurposesKey });

  const open = (p: TransferPurpose | 'new') => {
    setEditing(p);
    setForm(p === 'new' ? EMPTY : { name: p.name, forShippingLine: p.forShippingLine, forUsd: p.forUsd, forAgent: p.forAgent });
    setProblem('');
  };
  const save = async () => {
    const name = form.name.trim();
    if (name.length < 2) return setProblem('أدخل اسم الغرض');
    if (!PLACES.some((p) => form[p.flag])) return setProblem('اختر مكاناً واحداً على الأقل يظهر فيه الغرض');
    setBusy('save');
    try {
      const body = { name, forShippingLine: form.forShippingLine, forUsd: form.forUsd, forAgent: form.forAgent };
      if (editing === 'new') await api.post('/finance/transfer-purposes', body);
      else if (editing) await api.patch(`/finance/transfer-purposes/${editing.id}`, body);
      await refresh();
      setEditing(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };
  const toggle = async (p: TransferPurpose) => {
    setBusy(`active-${p.id}`);
    try {
      await api.patch(`/finance/transfer-purposes/${p.id}`, { isActive: !p.isActive });
      await refresh();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">اسم الغرض هو اسم البند في كشف حساب العميل. تعديل الاسم يسري على العمليات الجديدة فقط، والغرض المستخدم يُوقف ولا يُحذف.</p>
        {manage && (
          <Button icon={<Plus className="size-4" />} onClick={() => open('new')}>
            غرض جديد
          </Button>
        )}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-start text-muted">
              <th className="px-4 py-3 text-start font-medium">الغرض</th>
              <th className="px-4 py-3 text-start font-medium">يظهر في</th>
              <th className="px-4 py-3 text-start font-medium">الاستخدام</th>
              <th className="px-4 py-3 text-start font-medium">الحالة</th>
              {manage && <th className="px-4 py-3" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {!isLoading && purposes.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <EmptyState compact text="لا توجد أغراض بعد" />
                </td>
              </tr>
            )}
            {purposes.map((p) => (
              <tr key={p.id} className={p.isActive ? '' : 'opacity-60'}>
                <td className="px-4 py-3 font-medium">{p.name}</td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap gap-1">
                    {PLACES.filter((x) => p[x.flag]).map((x) => (
                      <Badge key={x.flag} tone="gold">
                        {x.short}
                      </Badge>
                    ))}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted">{usage(p.used)}</td>
                <td className="px-4 py-3">{p.isActive ? <Badge tone="success">مفعّل</Badge> : <Badge>موقوف</Badge>}</td>
                {manage && (
                  <td className="px-4 py-3">
                    <span className="flex items-center justify-end gap-1">
                      <Button variant="ghost" className="h-8 px-3 text-xs" loading={busy === `active-${p.id}`} onClick={() => void toggle(p)}>
                        {p.isActive ? 'إيقاف' : 'تفعيل'}
                      </Button>
                      <IconButton label={`تعديل ${p.name}`} onClick={() => open(p)}>
                        <Pencil className="size-3.5" />
                      </IconButton>
                      {p.used === 0 && (
                        <IconButton label={`حذف ${p.name}`} onClick={() => setDeleting(p)}>
                          <Trash2 className="size-3.5" />
                        </IconButton>
                      )}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={!!deleting}
        title="حذف غرض"
        message={`سيُحذف «${deleting?.name}» من القائمة.`}
        confirmLabel="حذف"
        onConfirm={async () => {
          await api.delete(`/finance/transfer-purposes/${deleting!.id}`);
          await refresh();
        }}
        onClose={() => setDeleting(null)}
      />
      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'غرض تحويل جديد' : 'تعديل الغرض'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              إلغاء
            </Button>
            <Button loading={busy === 'save'} onClick={save}>
              حفظ
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <TextField label="اسم الغرض" placeholder="مثال: رسوم تأخير حاويات" maxLength={60} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          {editing && editing !== 'new' && editing.used > 0 && form.name.trim() !== editing.name && (
            <p className="text-xs text-warning">العمليات المسجّلة من قبل تبقى باسمها القديم في كشف الحساب.</p>
          )}
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium text-muted">يظهر في</legend>
            {PLACES.map((x) => (
              <label key={x.flag} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={form[x.flag]} onChange={(e) => setForm((f) => ({ ...f, [x.flag]: e.target.checked }))} />
                {x.label}
              </label>
            ))}
          </fieldset>
          {problem && <p className="text-sm text-danger">{problem}</p>}
        </div>
      </Drawer>
    </div>
  );
}
