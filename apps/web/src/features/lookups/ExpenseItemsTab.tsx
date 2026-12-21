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
import { useExpenseTypes } from '../finance/office-api';

interface Item {
  id: number;
  name: string;
  requiresReceipt?: boolean;
}

/**
 * The general expense items: one list, each item on its own. The accountant picks from
 * it; the CEO and the moderator add, rename and delete (one with expenses stays).
 */
export function ExpenseItemsTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const queryClient = useQueryClient();
  const { data: items = [] } = useExpenseTypes();
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [name, setName] = useState('');
  const [needsReceipt, setNeedsReceipt] = useState(true);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['finance', 'expense-types'] });

  const open = (item: Item | 'new') => {
    setEditing(item);
    setName(item === 'new' ? '' : item.name);
    setNeedsReceipt(item === 'new' ? true : item.requiresReceipt !== false);
    setProblem('');
  };
  const save = async () => {
    if (name.trim().length < 2) return setProblem('أدخل اسم البند');
    setBusy(true);
    try {
      const body = { name: name.trim(), requiresReceipt: needsReceipt };
      if (editing === 'new') await api.post('/finance/expenses/types', body);
      else if (editing) await api.patch(`/finance/expenses/types/${editing.id}`, body);
      await refresh();
      setEditing(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name, 'ar'));

  return (
    <div className="space-y-4">
      {manage && (
        <div className="flex justify-end">
          <Button icon={<Plus className="size-4" />} onClick={() => open('new')}>
            بند جديد
          </Button>
        </div>
      )}
      <div className="card max-w-2xl divide-y divide-line">
        {sorted.length === 0 && <EmptyState compact text="لا توجد بنود بعد" />}
        {sorted.map((i) => (
          <div key={i.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
            <span className="flex flex-wrap items-center gap-2">
              {i.name}
              {i.requiresReceipt === false ? (
                <Badge tone="muted">بدون إيصال</Badge>
              ) : (
                <Badge tone="gold">يحتاج إيصال</Badge>
              )}
            </span>
            {manage && (
              <span className="flex gap-1">
                <IconButton label={`تعديل ${i.name}`} onClick={() => open(i)}>
                  <Pencil className="size-3.5" />
                </IconButton>
                <IconButton label={`مسح ${i.name}`} onClick={() => setDeleting(i)}>
                  <Trash2 className="size-3.5" />
                </IconButton>
              </span>
            )}
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={!!deleting}
        title="مسح بند"
        message={`سيُحذف «${deleting?.name}». سيُرفض الحذف إذا سُجّل عليه مصروف.`}
        confirmLabel="مسح"
        onConfirm={async () => {
          await api.delete(`/finance/expenses/types/${deleting!.id}`);
          await refresh();
        }}
        onClose={() => setDeleting(null)}
      />
      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'بند مصروف جديد' : 'تعديل بند'}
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
          <TextField label="اسم البند" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--gold)]" checked={needsReceipt} onChange={(e) => setNeedsReceipt(e.target.checked)} />
            <span>
              يحتاج إيصال
              <span className="block text-xs text-muted">
                رقم الإيصال إجباري، ومن غير الإيصال الأصلي يُسجَّل المصروف «بانتظار الإيصال». بدونها: الرقم اختياري ولا شيء ينتظر إيصالاً.
              </span>
            </span>
          </label>
          {problem && <p className="text-sm text-danger">{problem}</p>}
        </div>
      </Drawer>
    </div>
  );
}
