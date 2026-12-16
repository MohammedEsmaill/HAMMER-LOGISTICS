import { useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { IconButton, Switch } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { toastError } from '@/lib/mutations';
import { DOCUMENT_SECTIONS, documentTypesApi, useDocumentTypes, type DocumentSection, type DocumentType } from '../shipments/api';

const DIRECTIONS = [
  { value: 'IMPORT', label: 'وارد فقط' },
  { value: 'EXPORT', label: 'صادر فقط' },
];

/**
 * The fixed list of shipment papers, per section: a required one holds a shipment's
 * invoices back until it is uploaded. Renamed or deleted by who keeps the lists: a type
 * already used on a shipment is stopped, not deleted.
 */
export function ShipmentPapersTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const qc = useQueryClient();
  const { data: types = [] } = useDocumentTypes();
  const [adding, setAdding] = useState<DocumentSection | null>(null);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [deleting, setDeleting] = useState<DocumentType | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ['shipment-document-types'] });
  const update = (t: DocumentType, input: Parameters<typeof documentTypesApi.update>[1]) =>
    documentTypesApi.update(t.id, input).then(refresh, toastError);
  const add = async (section: DocumentSection) => {
    if (name.trim().length < 2) return;
    try {
      await documentTypesApi.create({ section, name: name.trim() });
      await refresh();
      setName('');
      setAdding(null);
    } catch (e) {
      toastError(e);
    }
  };

  const rename = async (t: DocumentType) => {
    if (!editing || editing.name.trim().length < 2) return;
    if (editing.name.trim() !== t.name) await update(t, { name: editing.name.trim() });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      {(Object.keys(DOCUMENT_SECTIONS) as DocumentSection[]).map((section) => (
        <section key={section} className="card space-y-2 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gold">{DOCUMENT_SECTIONS[section]}</h3>
            {manage && adding !== section && (
              <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => (setAdding(section), setName(''))}>
                مستند
              </Button>
            )}
          </div>
          {types
            .filter((t) => t.section === section)
            .map((t) => (
              <div key={t.id} className={`flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 ${t.isActive ? '' : 'opacity-50'}`}>
                {editing?.id === t.id ? (
                  <div className="flex min-w-40 flex-1 items-end gap-1">
                    <TextField
                      label="اسم المستند"
                      className="flex-1"
                      autoFocus
                      value={editing.name}
                      onChange={(e) => setEditing({ id: t.id, name: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') rename(t);
                        if (e.key === 'Escape') setEditing(null);
                      }}
                    />
                    <IconButton label="حفظ الاسم" onClick={() => rename(t)}>
                      <Check className="size-4" />
                    </IconButton>
                    <IconButton label="إلغاء" onClick={() => setEditing(null)}>
                      <X className="size-4" />
                    </IconButton>
                  </div>
                ) : (
                  <span className="min-w-40 flex-1 font-semibold">{t.name}</span>
                )}
                <div className="w-36">
                  <SelectField
                    label="الاتجاه"
                    aria-label={`اتجاه ${t.name}`}
                    placeholder="وارد وصادر"
                    disabled={!manage}
                    options={DIRECTIONS}
                    value={t.direction ?? ''}
                    onChange={(e) => update(t, { direction: (e.target.value || null) as DocumentType['direction'] })}
                  />
                </div>
                <label className={`flex items-center gap-2 text-sm ${t.direction === 'EXPORT' ? 'opacity-40' : ''}`}>
                  <Switch
                    checked={t.requiredImport}
                    label={`${t.name} إجباري في الوارد`}
                    disabled={!manage || t.direction === 'EXPORT'}
                    onChange={(requiredImport) => update(t, { requiredImport })}
                  />
                  إجباري في الوارد
                </label>
                <label className={`flex items-center gap-2 text-sm ${t.direction === 'IMPORT' ? 'opacity-40' : ''}`}>
                  <Switch
                    checked={t.requiredExport}
                    label={`${t.name} إجباري في الصادر`}
                    disabled={!manage || t.direction === 'IMPORT'}
                    onChange={(requiredExport) => update(t, { requiredExport })}
                  />
                  إجباري في الصادر
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={t.isActive} label={`${t.name} نشط`} disabled={!manage} onChange={(isActive) => update(t, { isActive })} />
                  نشط
                </label>
                {manage && editing?.id !== t.id && (
                  <div className="flex">
                    <IconButton label={`تعديل ${t.name}`} onClick={() => setEditing({ id: t.id, name: t.name })}>
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton label={`حذف ${t.name}`} tone="danger" onClick={() => setDeleting(t)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </div>
                )}
              </div>
            ))}
          {adding === section && (
            <div className="flex items-end gap-2">
              <TextField label="اسم المستند" className="flex-1" value={name} onChange={(e) => setName(e.target.value)} />
              <Button onClick={() => add(section)}>إضافة</Button>
              <Button variant="ghost" onClick={() => setAdding(null)}>
                إلغاء
              </Button>
            </div>
          )}
        </section>
      ))}
      <ConfirmDialog
        open={!!deleting}
        title="حذف المستند"
        message={`سيُحذف «${deleting?.name ?? ''}» من القائمة. إن كان مرفوعاً على شحنات فلن يُحذف: أوقفه بدلاً من ذلك.`}
        confirmLabel="حذف"
        onConfirm={() => documentTypesApi.remove(deleting!.id).then(refresh)}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
