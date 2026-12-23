import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { SearchInput } from '@/components/ui/SearchInput';
import { Badge, IconButton, Switch } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { toastError } from '@/lib/mutations';
import { custodyKeys, useShipmentExpenseTypes, type ShipmentExpenseType } from '../finance/custody-api';
import { matchesText } from '@/lib/search';

/**
 * The shipment items (the receipts' names). An item marked «مش بيتحمّل على العميل»
 * (إكراميات) comes out of the custody like any receipt, stays off the client's statement,
 * and is booked on «إكراميات تخليص». The CEO and the moderator mark it, add, rename,
 * stop (off the pickers, kept on the old lines) or delete one nothing was recorded on.
 */
export function ShipmentItemsTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const queryClient = useQueryClient();
  const { data: items = [] } = useShipmentExpenseTypes();
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [editing, setEditing] = useState<ShipmentExpenseType | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<ShipmentExpenseType | null>(null);
  const [inUse, setInUse] = useState<{ item: ShipmentExpenseType; message: string } | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: custodyKeys.types });

  const patch = async (id: number, body: { notBillable?: boolean; isActive?: boolean }) => {
    setBusy(id);
    try {
      await api.patch(`/finance/custodies/expense-types/${id}`, body);
      await refresh();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (item: ShipmentExpenseType) => {
    try {
      await api.delete(`/finance/custodies/expense-types/${item.id}`);
      toast.success('تم الحذف من القائمة');
      await refresh();
    } catch (e) {
      // in use: say where, and offer to stop it instead
      if (e instanceof ApiError && (e.body as { code?: string } | undefined)?.code === 'IN_USE') {
        setDeleting(null);
        setInUse({ item, message: e.messages[0] });
        return;
      }
      throw e;
    }
  };

  const shown = items
    .filter((i) => matchesText(i.name, search))
    .sort((a, b) => Number(b.isActive !== false) - Number(a.isActive !== false) || Number(b.notBillable) - Number(a.notBillable) || a.name.localeCompare(b.name, 'ar'));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-xl">
          <SearchInput value={search} onChange={setSearch} placeholder="بحث باسم البند" />
        </div>
        {manage && (
          <Button
            className="page-primary"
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
      <div className="card max-w-3xl divide-y divide-line">
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-4 px-4 py-2 text-xs text-muted">
          <span>البند</span>
          <span className="w-20">الاستخدام</span>
          <span className="w-14">الحالة</span>
          <span>لا يُحمَّل على العميل</span>
          <span className="w-36" />
        </div>
        {shown.length === 0 && <EmptyState compact text="لا توجد بنود" />}
        {shown.map((i) => {
          const stopped = i.isActive === false;
          return (
            <div key={i.id} className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-4 px-4 py-2.5">
              <span className={`flex flex-wrap items-center gap-2 ${stopped ? 'text-muted' : ''}`}>
                {i.name}
                {i.notBillable && <Badge tone="gold">لا يُحمَّل على العميل</Badge>}
              </span>
              <span className="w-20 text-sm">{i.uses ? `${i.uses} سطر` : <span className="text-muted">لم يُستخدم</span>}</span>
              <span className="w-14">{stopped ? <Badge tone="muted">موقوف</Badge> : <Badge tone="success">مفعّل</Badge>}</span>
              <Switch label={`${i.name} لا يُحمَّل على العميل`} checked={i.notBillable} disabled={!manage || busy === i.id} onChange={(v) => patch(i.id, { notBillable: v })} />
              <span className="flex w-36 items-center justify-end gap-1">
                {manage && (
                  <>
                    <Button variant="ghost" className="border border-line px-3 py-1 text-xs" loading={busy === i.id} onClick={() => patch(i.id, { isActive: stopped })}>
                      {stopped ? 'تفعيل' : 'إيقاف'}
                    </Button>
                    <IconButton
                      label={`تعديل ${i.name}`}
                      onClick={() => {
                        setEditing(i);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="size-4" />
                    </IconButton>
                    {!i.uses && (
                      <IconButton label={`حذف ${i.name}`} tone="danger" onClick={() => setDeleting(i)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    )}
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">البنود المحددة تُقيَّد على حساب «إكراميات تخليص». البند الموقوف لا يظهر في العهد والتصفيات الجديدة، ويبقى على السطور القديمة.</p>

      <ItemDrawer
        item={editing}
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={!!deleting}
        title="حذف بند"
        message={`سيُحذف «${deleting?.name}» من بنود الشحنة.`}
        confirmLabel="حذف"
        onConfirm={() => remove(deleting!)}
        onClose={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={!!inUse}
        danger={false}
        title={`حذف «${inUse?.item.name ?? ''}»`}
        message={
          <>
            <span className="mb-2 block rounded-lg border border-warning/40 bg-warning/10 p-2 text-ink">{inUse?.message}</span>
            يمكنك إيقافه: لن يظهر في الاختيارات الجديدة، ويبقى على السطور القديمة.
          </>
        }
        confirmLabel="إيقاف بدلاً من الحذف"
        onConfirm={async () => {
          await api.patch(`/finance/custodies/expense-types/${inUse!.item.id}`, { isActive: false });
          await refresh();
        }}
        onClose={() => setInUse(null)}
      />
    </div>
  );
}

/** A new shipment item, or one renamed (one named by another list is renamed there). */
function ItemDrawer({ item, open, onClose, onSaved }: { item: ShipmentExpenseType | null; open: boolean; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setName(item?.name ?? '');
      setError(null);
    }
  }, [open, item]);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (item) await api.patch(`/finance/custodies/expense-types/${item.id}`, { name });
      else await api.post('/finance/custodies/expense-types', { name });
      toast.success('تم الحفظ');
      await onSaved();
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={item ? `تعديل «${item.name}»` : 'بند شحنة جديد'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={busy} disabled={name.trim().length < 2} onClick={save}>
            حفظ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="اسم البند" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} disabled={!!item?.namedBy} />
        {item?.namedBy && (
          <p className="rounded-lg border border-line bg-surface-2 p-2 text-xs text-muted">
            اسم هذا البند يأتي من قائمة «{item.namedBy}»: يُغيَّر من هناك.
          </p>
        )}
        {item && !item.namedBy && <p className="text-xs text-muted">الاسم الجديد يظهر في الاختيارات وفي الشحنات المفتوحة، والفواتير الصادرة تبقى كما هي.</p>}
        {error ? <ErrorBox error={error} /> : null}
      </div>
    </Drawer>
  );
}
