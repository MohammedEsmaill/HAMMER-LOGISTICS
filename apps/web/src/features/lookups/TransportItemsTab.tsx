import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge, IconButton, Switch } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { toastError } from '@/lib/mutations';
import { transportApi, useReceiptItems, type ReceiptItem } from '../transport/api';

/**
 * The receipt names on the transport suppliers' invoices (ميزان، نفق، كارتة…): only the
 * names, the price is typed each time. «مش بيتحمّل على العميل» (إكراميات) keeps one off the
 * client's statement. The CEO and the moderator edit the list.
 */
export function TransportItemsTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const qc = useQueryClient();
  const { data: items = [] } = useReceiptItems();
  const [editing, setEditing] = useState<ReceiptItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<ReceiptItem | null>(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ['transport', 'receipt-items'] });

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      await refresh();
      return true;
    } catch (e) {
      toastError(e);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const open = (i: ReceiptItem | 'new') => {
    setEditing(i);
    setName(i === 'new' ? '' : i.name);
    setProblem('');
  };
  const save = async () => {
    if (name.trim().length < 2) return setProblem('أدخل اسم البند');
    const ok = await run(() => transportApi.saveReceiptItem(editing === 'new' ? null : editing!.id, { name: name.trim() }));
    if (ok) setEditing(null);
  };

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
        <div className="flex items-center justify-between gap-2 px-4 py-2 text-xs text-muted">
          <span>البند</span>
          <span>لا يُحمَّل على العميل</span>
        </div>
        {items.length === 0 && <EmptyState compact text="لا توجد بنود بعد" />}
        {items.map((i) => (
          <div key={i.id} className={`flex items-center justify-between gap-2 px-4 py-2.5 ${i.isActive ? '' : 'opacity-50'}`}>
            <span className="flex items-center gap-2">
              {i.name}
              {i.notBillable && <Badge tone="gold">لا يُحمَّل على العميل</Badge>}
              {!i.isActive && <Badge tone="muted">موقوف</Badge>}
            </span>
            <span className="flex items-center gap-1">
              <Switch
                label={`${i.name} لا يُحمَّل على العميل`}
                checked={i.notBillable}
                disabled={!manage || busy}
                onChange={(v) => run(() => transportApi.saveReceiptItem(i.id, { name: i.name, notBillable: v }))}
              />
              {manage && (
                <>
                  <IconButton label={`تعديل ${i.name}`} onClick={() => open(i)}>
                    <Pencil className="size-3.5" />
                  </IconButton>
                  <IconButton label={`مسح ${i.name}`} onClick={() => setDeleting(i)}>
                    <Trash2 className="size-3.5" />
                  </IconButton>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">الأسماء فقط، ويُكتب السعر في كل فاتورة. البنود المحددة تُقيَّد على «إكراميات تخليص».</p>
      <ConfirmDialog
        open={!!deleting}
        title="مسح بند"
        message={`سيُحذف «${deleting?.name}». إذا سبق تسجيله في فاتورة فسيُوقف فقط ولن يُحذف.`}
        confirmLabel="مسح"
        onConfirm={async () => {
          await transportApi.removeReceiptItem(deleting!.id);
          await refresh();
        }}
        onClose={() => setDeleting(null)}
      />
      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'بند نقل جديد' : 'تعديل بند'}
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
          <TextField label="اسم البند" value={name} onChange={(e) => setName(e.target.value)} error={problem} />
        </div>
      </Drawer>
    </div>
  );
}
