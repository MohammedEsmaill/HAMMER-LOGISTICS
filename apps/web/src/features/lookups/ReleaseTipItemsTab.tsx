import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, Switch } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { useAction } from '@/lib/mutations';
import { releaseTipsApi, tipItemsKey, useReleaseTipItems, type ReleaseTipItem } from '../finance/permit-api';

/** «بنود إكراميات الصرف»: what the permit clearer tips for (no receipt, the company's cost). */
export function ReleaseTipItemsTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const { data, isLoading, error } = useReleaseTipItems();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ReleaseTipItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [removing, setRemoving] = useState<ReleaseTipItem | null>(null);

  const columns: Column<ReleaseTipItem>[] = [
    { header: 'م', className: 'w-0', cell: (i) => i.sortOrder },
    { header: 'البند', cell: (i) => <span className="font-semibold">{i.name}</span> },
    { header: 'استُخدم', cell: (i) => <span dir="ltr">{i.used}</span> },
    { header: 'الحالة', cell: (i) => <Badge tone={i.isActive ? 'success' : 'muted'}>{i.isActive ? 'نشط' : 'موقوف'}</Badge> },
    ...(manage
      ? [
          {
            header: '',
            className: 'w-0',
            cell: (i: ReleaseTipItem) => (
              <div className="flex gap-1">
                <IconButton
                  label={`تعديل ${i.name}`}
                  onClick={() => {
                    setEditing(i);
                    setFormOpen(true);
                  }}
                >
                  <Pencil className="size-4" />
                </IconButton>
                <IconButton label={`حذف ${i.name}`} onClick={() => setRemoving(i)}>
                  <Trash2 className="size-4 text-danger" />
                </IconButton>
              </div>
            ),
          },
        ]
      : []),
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-bold">بنود إكراميات الصرف</h3>
          <p className="text-sm text-muted">ما يدفعه مستخلص نسخ السماح إكراميةً على الشحنة: بدون رقم إيصال، على الشركة، ولا يظهر في كشف العميل.</p>
        </div>
        {manage && (
          <Button
            icon={<Plus className="size-4" />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            بند جديد
          </Button>
        )}
      </div>
      <DataTable columns={columns} rows={data} rowKey={(i) => i.id} loading={isLoading} error={error} empty="لا توجد بنود بعد. أضف بنود إكراميات الصرف." />
      <ItemDrawer item={editing} open={formOpen} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={!!removing}
        title="حذف بند"
        message={
          removing && (
            <>
              سيُحذف «<b>{removing.name}</b>» نهائياً من القائمة.
              <br />
              إن كان قد استُخدم فلن يُحذف، ويمكنك إيقافه بدلاً من ذلك حتى يبقى في الكشوف.
            </>
          )
        }
        confirmLabel="حذف"
        onConfirm={async () => {
          await releaseTipsApi.removeItem(removing!.id);
          toast.success('تم حذف البند');
          await queryClient.invalidateQueries({ queryKey: tipItemsKey });
        }}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}

function ItemDrawer({ item, open, onClose }: { item: ReleaseTipItem | null; open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [active, setActive] = useState(true);
  const [problem, setProblem] = useState('');
  const save = useAction(
    () => (item ? releaseTipsApi.updateItem(item.id, { name: name.trim(), isActive: active }) : releaseTipsApi.createItem(name.trim())),
    { success: item ? 'تم حفظ البند' : 'تمت إضافة البند', invalidate: [tipItemsKey] },
  );
  useEffect(() => {
    if (!open) return;
    setName(item?.name ?? '');
    setActive(item?.isActive ?? true);
    setProblem('');
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when it opens
  }, [open, item]);
  const submit = () => {
    if (name.trim().length < 2) return setProblem('اكتب اسم البند');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={item ? `تعديل ${item.name}` : 'بند جديد'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            حفظ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="اسم البند" value={name} maxLength={80} error={problem} onChange={(e) => setName(e.target.value)} />
        {item && <Switch checked={active} onChange={setActive} label={active ? 'نشط' : 'موقوف: لا يظهر في الاختيارات الجديدة'} />}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}
