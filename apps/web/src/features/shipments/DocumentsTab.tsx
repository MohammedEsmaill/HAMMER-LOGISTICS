import { personName } from '@/lib/format';
import { ExternalLink, FileText, Plus, FolderInput, Images, Landmark, Ship, Trash2, Truck, UploadCloud, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { openFileLink } from '@/lib/open-file';
import { inParallel, shrinkPhoto } from '@/lib/shrink-photo';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Badge, IconButton } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { SelectField } from '@/components/ui/SelectField';
import {
  DOCUMENT_SECTIONS,
  shipmentKeys,
  shipmentsApi,
  useDocumentChecklist,
  useDocumentTypes,
  type DocumentSection,
  type Shipment,
  type ShipmentDocument,
} from './api';
import { useShipmentAction } from './use-shipment-action';
import { useOwnOnly } from './may-work-on';
import { ShipmentInvoicesCard } from './ShipmentInvoicesCard';

const MAX_BYTES = 50 * 1024 * 1024;

const sizeLabel = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

const SECTIONS: { key: DocumentSection; icon: LucideIcon }[] = [
  { key: 'SHIPPING_AGENCY', icon: Ship },
  { key: 'CUSTOMS', icon: Landmark },
  { key: 'TRANSPORT', icon: Truck },
  { key: 'SCANS', icon: Images },
];

const countLabel = (n: number) => (n === 0 ? 'فارغة' : n === 1 ? 'ملف' : n === 2 ? 'ملفان' : n <= 10 ? `${n} ملفات` : `${n} ملف`);

function SectionChips({ value, onChange }: { value: DocumentSection | ''; onChange: (s: DocumentSection) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {SECTIONS.map(({ key }) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={`focus-ring rounded-full border px-4 py-2 text-sm transition-colors ${value === key ? 'border-gold bg-gold/15 font-semibold text-gold' : 'border-line text-muted hover:text-ink'}`}
        >
          {DOCUMENT_SECTIONS[key]}
        </button>
      ))}
    </div>
  );
}

/** A shipment's PDF files in four sections (pick one, upload into it, open, move, delete), and its approved invoices. */
export function DocumentsTab({ shipment }: { shipment: Shipment }) {
  const { can, user } = useAuth();
  // TESTER: moves and deletes the files it uploaded only
  const ownOnly = useOwnOnly();
  const mineDoc = (d: ShipmentDocument) => !ownOnly || d.uploadedBy.id === user?.id;
  const [section, setSection] = useState<DocumentSection>(shipment.client.specialCase ? 'TRANSPORT' : 'SHIPPING_AGENCY');
  const [uploading, setUploading] = useState(false);
  // opened from a part's own button: that part's papers only
  const [onlyPart, setOnlyPart] = useState(false);
  const [uploadType, setUploadType] = useState<number | undefined>(undefined);
  const { data: checklist = [] } = useDocumentChecklist(shipment.id);
  const missing = checklist.filter((c) => !c.present);
  const [moving, setMoving] = useState<ShipmentDocument | null>(null);
  const [deleting, setDeleting] = useState<ShipmentDocument | null>(null);
  const qc = useQueryClient();
  const remove = useShipmentAction(
    shipment.id,
    (id: number) => shipmentsApi.removeDocument(shipment.id, id).then((r) => (void qc.invalidateQueries({ queryKey: ['shipments', 'checklist', shipment.id] }), r)),
    'تم حذف المستند',
  );
  const move = useShipmentAction(shipment.id, (to: DocumentSection) => shipmentsApi.moveDocument(shipment.id, moving!.id, to), 'تم نقل الملف');
  // the parts this shipment's papers must have (transport: a sea import only); one file each
  // a special-case client's (حالة خاصة): its transport papers only
  const special = !!shipment.client.specialCase;
  const applicable = SECTIONS.map((x) => x.key).filter((k) => (special ? k === 'TRANSPORT' : k !== 'TRANSPORT' || (shipment.direction === 'IMPORT' && shipment.mode === 'SEA')));
  const lacking = applicable.filter((k) => !shipment.documents.some((d) => d.section === k));

  return (
    <div className="space-y-4">
      {checklist.length > 0 && (
        <div className={`rounded-2xl border p-3 ${missing.length ? 'border-warning/50 bg-warning/5' : 'border-success/40 bg-success/5'}`}>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            {missing.length ? <AlertTriangle className="size-4 text-warning" /> : <CheckCircle2 className="size-4 text-success" />}
            {missing.length ? `مستندات إجبارية ناقصة (${missing.length}): لن تصدر الفواتير قبل استكمالها` : 'المستندات الإجبارية كاملة'}
          </div>
          <div className="flex flex-wrap gap-2">
            {checklist.map((c) =>
              c.present ? (
                <span key={c.id} className="rounded-full border border-success/40 px-3 py-1 text-xs text-success">
                  ✓ {c.name}
                </span>
              ) : (
                <button
                  key={c.id}
                  type="button"
                  disabled={!can('shipments.documents.upload')}
                  onClick={() => {
                    setSection(c.section);
                    setUploadType(c.id);
                    setOnlyPart(false);
                    setUploading(true);
                  }}
                  className="rounded-full border border-warning/50 px-3 py-1 text-xs text-warning hover:bg-warning/10"
                >
                  + {c.name}
                </button>
              ),
            )}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-bold">
          المستندات
          {lacking.length ? <Badge tone="warning">ناقص: {lacking.map((k) => DOCUMENT_SECTIONS[k]).join('، ')}</Badge> : <Badge tone="success">✓ مكتملة</Badge>}
        </h3>
        {can('shipments.documents.upload') && (
          <Button
            icon={<UploadCloud className="size-4" />}
            onClick={() => {
              setSection(lacking[0] ?? 'SHIPPING_AGENCY');
              setUploadType(undefined);
              setOnlyPart(false);
              setUploading(true);
            }}
          >
            رفع ملفات
          </Button>
        )}
      </div>

      {/* the four parts: each file in its own; a part of the shipment's with no file is missing */}
      <div className="grid gap-3 lg:grid-cols-2">
        {SECTIONS.filter(({ key }) => !special || key === 'TRANSPORT').map(({ key, icon: Icon }) => {
          const files = shipment.documents.filter((d) => d.section === key);
          const applies = applicable.includes(key);
          const missingHere = applies && files.length === 0;
          return (
            <section
              key={key}
              className={`rounded-2xl border p-3 ${missingHere ? 'border-warning/50 bg-warning/5' : files.length ? 'border-success/40' : 'border-line'}`}
            >
              <div className="mb-2 flex items-center gap-2">
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${missingHere ? 'bg-warning/15 text-warning' : 'bg-gold/10 text-gold'}`}>
                  <Icon className="size-4" />
                </span>
                <h4 className="font-bold">{DOCUMENT_SECTIONS[key]}</h4>
                {files.length > 0 && <CheckCircle2 className="size-4 text-success" />}
                <span className="ms-auto text-xs text-muted">{applies ? countLabel(files.length) : 'لا ينطبق على هذا النوع'}</span>
              </div>
              {files.length === 0 ? (
                applies ? (
                  <div className="rounded-xl border-2 border-dashed border-warning/40 p-4 text-center text-sm text-warning">
                    لم يُرفع ملف لهذا الجزء بعد
                    {can('shipments.documents.upload') && (
                      <div className="mt-2">
                        <Button
                          variant="ghost"
                          className="h-9 px-4 text-sm"
                          icon={<UploadCloud className="size-4" />}
                          onClick={() => {
                            setSection(key);
                            setUploadType(undefined);
                            setOnlyPart(true);
                            setUploading(true);
                          }}
                        >
                          رفع ملف {DOCUMENT_SECTIONS[key]}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-2 text-center text-sm text-muted">لا توجد ملفات</div>
                )
              ) : (
                <div className="space-y-2">
                  {files.map((d) => (
                    <div key={d.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/40 p-2.5">
                      {/* the file's icon opens it, like the open button */}
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => openFileLink(e, d.url)}
                        className="focus-ring grid size-9 shrink-0 place-items-center rounded-lg bg-danger/10 text-danger hover:bg-danger/20"
                        title="فتح الملف"
                        aria-label={`فتح ${d.name}`}
                        tabIndex={-1}
                      >
                        <FileText className="size-4" />
                      </a>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{d.name}</div>
                        <div className="truncate text-xs text-muted">
                          <bdi>{sizeLabel(d.size)}</bdi> · <bdi>{formatDate(d.createdAt)}</bdi> · <bdi>{personName(d.uploadedBy)}</bdi>
                        </div>
                      </div>
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => openFileLink(e, d.url)}
                        className="focus-ring rounded-lg p-3 text-muted hover:bg-gold/10 hover:text-gold sm:p-2"
                        title="فتح"
                        aria-label={`فتح ${d.name}`}
                      >
                        <ExternalLink className="size-4" />
                      </a>
                      {can('shipments.documents.upload') && mineDoc(d) && (
                        <IconButton label={`نقل ${d.name} إلى خانة أخرى`} onClick={() => setMoving(d)}>
                          <FolderInput className="size-4" />
                        </IconButton>
                      )}
                      {can('shipments.documents.delete') && mineDoc(d) && (
                        <IconButton label={`حذف ${d.name}`} tone="danger" onClick={() => setDeleting(d)}>
                          <Trash2 className="size-4" />
                        </IconButton>
                      )}
                    </div>
                  ))}
                  {/* another file for the same part */}
                  {can('shipments.documents.upload') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSection(key);
                        setUploadType(undefined);
                        setOnlyPart(true);
                        setUploading(true);
                      }}
                      className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-gold/50 py-2 text-sm font-semibold text-gold hover:bg-gold/5"
                    >
                      <Plus className="size-4" /> إضافة ملف {DOCUMENT_SECTIONS[key]}
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
        {/* the fifth: its invoices through their whole approval, for whom it is given */}
        {can('shipments.invoices.view') && <ShipmentInvoicesCard shipmentId={shipment.id} />}
      </div>

      <UploadDrawer shipment={shipment} open={uploading} section={section} onlyPart={onlyPart} typeId={uploadType} onClose={() => setUploading(false)} onUploaded={setSection} />
      <Drawer open={!!moving} onClose={() => setMoving(null)} title={`نقل «${moving?.name ?? ''}»`}>
        <SectionChips
          value={moving?.section ?? ''}
          onChange={(to) => {
            if (!moving || to === moving.section) return;
            move.mutateAsync(to).then(() => setMoving(null), () => undefined);
          }}
        />
      </Drawer>
      <ConfirmDialog
        open={!!deleting}
        title="حذف المستند"
        message={`سيُحذف «${deleting?.name}» من الشحنة.`}
        confirmLabel="حذف"
        onConfirm={() => remove.mutateAsync(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

/** One file waiting to go up, with what it is: a type of the list, or «أخرى» with a name. */
interface Row {
  key: string;
  file: File;
  /** a type's id, or 'OTHER' */
  type: number | 'OTHER' | '';
  name: string;
  section: DocumentSection;
  state: 'waiting' | 'preparing' | 'sending' | 'processing' | 'done' | 'failed';
  /** how much of it went (0 to 1), while sending */
  progress?: number;
  /** the photo made print-sized here: its size as sent */
  sentSize?: number;
  error?: string;
}

const STATE_TEXT: Record<Row['state'], string> = {
  waiting: 'في الانتظار…',
  preparing: 'جارٍ تجهيز الصورة…',
  sending: 'جارٍ الرفع…',
  processing: 'جارٍ الحفظ…',
  done: 'تم الرفع',
  failed: 'لم يُرفع',
};

/** Files sent side by side: three at a time. */
const AT_ONCE = 3;

const OTHER = 'OTHER';
const isAccepted = (f: File) => /\.(pdf|jpe?g|png)$/i.test(f.name) || ['application/pdf', 'image/jpeg', 'image/png'].includes(f.type);

/**
 * Several files at once, each with its own type (or «أخرى» with its own name). A phone
 * photo (JPG / PNG) goes up as a PDF. They go up one by one; a failed one stays to retry.
 */
function UploadDrawer({
  shipment,
  open,
  section: initial,
  onlyPart = false,
  typeId,
  onClose,
  onUploaded,
}: {
  shipment: Shipment;
  open: boolean;
  section: DocumentSection;
  /** the papers of this part only (opened from the part's own button) */
  onlyPart?: boolean;
  /** a required paper picked from the checklist */
  typeId?: number;
  onClose: () => void;
  onUploaded: (s: DocumentSection) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { data: types = [] } = useDocumentTypes();
  const live = types.filter((t) => t.isActive && (!t.direction || t.direction === shipment.direction));
  const [rows, setRows] = useState<Row[]>([]);
  const [problem, setProblem] = useState('');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    if (!open) return;
    setRows([]);
    setProblem('');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);

  const add = (files: FileList | null | undefined) => {
    if (!files) return;
    const next: Row[] = [];
    const bad: string[] = [];
    for (const f of Array.from(files)) {
      if (!isAccepted(f)) bad.push(`${f.name}: المسموح PDF أو صورة`);
      else if (f.size > MAX_BYTES) bad.push(`${f.name}: ${sizeLabel(f.size)} والحد الأقصى 50 MB`);
      else
        next.push({
          key: `${f.name}-${f.size}-${Math.random()}`,
          file: f,
          type: typeId ?? '',
          name: f.name.replace(/\.(pdf|jpe?g|png)$/i, ''),
          section: initial,
          state: 'waiting',
        });
    }
    setProblem(bad.join(' · '));
    setRows((r) => [...r, ...next]);
  };
  const patch = (key: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const submit = async () => {
    const waiting = rows.filter((r) => r.state !== 'done');
    if (!waiting.length) return setProblem('اختر ملفاً أو أكثر');
    if (waiting.some((r) => r.type === '')) return setProblem('اختر نوع كل ملف');
    if (waiting.some((r) => r.type === OTHER && r.name.trim().length < 2)) return setProblem('أدخل اسم كل ملف «أخرى»');
    setProblem('');
    setBusy(true);
    let last: DocumentSection | null = null;
    let failed = false;
    await inParallel(waiting, AT_ONCE, async (r) => {
      try {
        patch(r.key, { state: 'preparing', error: undefined, progress: 0 });
        const file = await shrinkPhoto(r.file);
        patch(r.key, { state: 'sending', sentSize: file !== r.file ? file.size : undefined });
        const doc = await shipmentsApi.uploadDocument(
          shipment.id,
          r.type === OTHER ? { name: r.name.trim(), section: r.section } : { typeId: Number(r.type) },
          file,
          (sent) => patch(r.key, sent >= 1 ? { state: 'processing', progress: 1 } : { progress: sent }),
        );
        last = doc.section;
        patch(r.key, { state: 'done', error: undefined });
      } catch (e) {
        failed = true;
        patch(r.key, { state: 'failed', error: e instanceof Error ? e.message : 'لم يُرفع' });
      }
    });
    setBusy(false);
    await qc.invalidateQueries({ queryKey: shipmentKeys.one(shipment.id) });
    void qc.invalidateQueries({ queryKey: ['shipments', 'checklist', shipment.id] });
    if (last) {
      toast.success('تم رفع الملفات');
      onUploaded(last);
    }
    if (!failed && last) onClose();
  };

  const typeOptions = (onlyPart ? [initial] : (Object.keys(DOCUMENT_SECTIONS) as DocumentSection[])).flatMap((sec) =>
    live.filter((t) => t.section === sec).map((t) => ({ value: t.id, label: `${onlyPart ? "" : `${DOCUMENT_SECTIONS[sec]} · `}${t.name}${(shipment.direction === 'IMPORT' ? t.requiredImport : t.requiredExport) ? ' (إجباري)' : ''}` })),
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={onlyPart ? `رفع ملفات · ${DOCUMENT_SECTIONS[initial]}` : 'رفع ملفات'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={busy} onClick={submit}>
            رفع {rows.filter((r) => r.state !== 'done').length || ''}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => input.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            add(e.dataTransfer.files);
          }}
          className={`focus-ring flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            dragging ? 'border-gold bg-gold/5' : 'border-line hover:border-gold/50'
          }`}
        >
          <UploadCloud className="size-8 text-gold" />
          <span className="text-muted">PDF أو صورة · حتى 50 MB للملف · عدة ملفات دفعة واحدة</span>
          <input
            ref={input}
            type="file"
            multiple
            accept="application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png"
            className="hidden"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {rows.map((r) => (
          <div key={r.key} className={`space-y-3 rounded-xl border p-3 ${r.state === 'done' ? 'border-success/40 opacity-60' : r.state === 'failed' ? 'border-danger/50' : 'border-line'}`}>
            <div className="flex items-center gap-2 text-sm">
              <FileText className="size-4 shrink-0 text-gold" />
              <span className="min-w-0 flex-1 truncate font-semibold">{r.file.name}</span>
              <span className="text-muted">
                {r.sentSize ? (
                  <>
                    {sizeLabel(r.file.size)} ← <span className="text-success">{sizeLabel(r.sentSize)}</span>
                  </>
                ) : (
                  sizeLabel(r.file.size)
                )}
              </span>
              {r.state === 'done' ? (
                <span className="text-success">تم الرفع</span>
              ) : busy && r.state !== 'failed' ? (
                <span className="text-muted">
                  {STATE_TEXT[r.state]}
                  {r.state === 'sending' && ` ${Math.round((r.progress ?? 0) * 100)}%`}
                </span>
              ) : (
                <IconButton label={`إزالة ${r.file.name}`} tone="danger" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                  <Trash2 className="size-4" />
                </IconButton>
              )}
            </div>
            {(r.state === 'sending' || r.state === 'processing') && (
              <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((r.progress ?? 0) * 100)}>
                <div
                  className={`h-full rounded-full bg-gold transition-[width] ${r.state === 'processing' ? 'animate-pulse' : ''}`}
                  style={{ width: `${Math.round((r.progress ?? 0) * 100)}%` }}
                />
              </div>
            )}
            {r.state !== 'done' && !(busy && r.state !== 'failed' && r.state !== 'waiting') && (
              <>
                <SelectField
                  label="نوع المستند"
                  options={[...typeOptions, { value: OTHER, label: 'أخرى (أدخل الاسم)' }]}
                  value={r.type}
                  onChange={(e) => patch(r.key, { type: e.target.value === OTHER ? OTHER : e.target.value ? Number(e.target.value) : '' })}
                />
                {r.type === OTHER && (
                  <>
                    <TextField label="اسم الملف" maxLength={120} value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} />
                    {!onlyPart && <SectionChips value={r.section} onChange={(sec) => patch(r.key, { section: sec })} />}
                  </>
                )}
              </>
            )}
            {r.error && <p className="text-sm text-danger">{r.error}</p>}
          </div>
        ))}
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
      </div>
    </Drawer>
  );
}
