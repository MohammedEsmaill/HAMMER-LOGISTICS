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
import { toastError } from '@/lib/mutations';
import { itemsOf, NAFEZA_LISTS, nafezaApi, nafezaKeys, useNafezaLists, type NafezaItem, type NafezaList } from './api';

/**
 * One of the Nafeza team's fixed lists (أنواع التعاقد، اتفاقيات الإعفاء، العوائق، المرفقات،
 * البنود): add, rename, stop; an item used on shipments is stopped instead of deleted.
 */
export function NafezaListTab({ lists }: { lists: NafezaList[] }) {
  const { can } = useAuth();
  const add = can('lookups.add') || can('lookups.manage');
  const manage = can('lookups.manage');
  const qc = useQueryClient();
  const { data: items, isLoading } = useNafezaLists();
  const [editing, setEditing] = useState<{ list: NafezaList; item: NafezaItem | null } | null>(null);
  const [name, setName] = useState('');
  const [isDefault, setDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<NafezaItem | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: nafezaKeys.lists });

  const open = (list: NafezaList, item: NafezaItem | null) => {
    setEditing({ list, item });
    setName(item?.name ?? '');
    setDefault(item?.isDefault ?? false);
  };
  const save = async () => {
    if (!editing || !name.trim()) return;
    setBusy(true);
    try {
      if (editing.item) await nafezaApi.updateItem(editing.item.id, { name: name.trim(), isDefault });
      else await nafezaApi.createItem({ list: editing.list, name: name.trim(), isDefault });
      await refresh();
      setEditing(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (item: NafezaItem) => {
    try {
      await nafezaApi.updateItem(item.id, { isActive: !item.isActive });
      await refresh();
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <div className="space-y-5">
      {lists.map((list) => {
        const meta = NAFEZA_LISTS[list];
        const rows = itemsOf(items, list, true);
        return (
          <section key={list} className="card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-gold">{meta.label}</h3>
                <p className="text-xs text-muted">{meta.hint}</p>
              </div>
              {add && (
                <Button icon={<Plus className="size-4" />} onClick={() => open(list, null)}>
                  إضافة
                </Button>
              )}
            </div>
            {!isLoading && !rows.length && <EmptyState compact text="لا توجد عناصر" />}
            <div className="flex flex-wrap gap-2">
              {rows.map((i) => (
                <span key={i.id} className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-1 ps-3 pe-1 text-sm ${i.isActive ? '' : 'opacity-50'}`}>
                  {i.name}
                  {i.isDefault && meta.defaultLabel && <Badge tone="gold">{meta.defaultLabel}</Badge>}
                  {!i.isActive && <Badge>موقوف</Badge>}
                  {manage && (
                    <>
                      <button type="button" className="rounded-full px-1.5 text-xs text-muted hover:text-gold" onClick={() => void toggle(i)}>
                        {i.isActive ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <IconButton label={`تعديل ${i.name}`} onClick={() => open(list, i)}>
                        <Pencil className="size-3" />
                      </IconButton>
                      <IconButton label={`حذف ${i.name}`} onClick={() => setDeleting(i)}>
                        <Trash2 className="size-3" />
                      </IconButton>
                    </>
                  )}
                </span>
              ))}
            </div>
          </section>
        );
      })}
      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.item ? 'تعديل' : `إضافة إلى «${editing ? NAFEZA_LISTS[editing.list].label : ''}»`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              إلغاء
            </Button>
            <Button loading={busy} disabled={!name.trim()} onClick={() => void save()}>
              حفظ
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <TextField label="الاسم" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          {editing && NAFEZA_LISTS[editing.list].defaultLabel && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={isDefault} onChange={(e) => setDefault(e.target.checked)} />
              {NAFEZA_LISTS[editing.list].defaultLabel}
            </label>
          )}
        </div>
      </Drawer>
      <ConfirmDialog
        open={!!deleting}
        title="حذف"
        message={`سيُحذف «${deleting?.name}». المستخدم في شحنات لا يُحذف: أوقفه بدلاً من ذلك.`}
        confirmLabel="حذف"
        onConfirm={async () => {
          await nafezaApi.removeItem(deleting!.id);
          await refresh();
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
