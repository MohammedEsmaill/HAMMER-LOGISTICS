import { Camera, FileScan, Loader2, Maximize2, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/SelectField';
import type { Mark } from '@/components/ui/field-mark';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import type { TypeRules } from './rules';
import type { ShipmentForm } from './ShipmentFields';

export type Box = [number, number, number, number];
interface Found {
  value: string;
  page: number;
  box: Box;
  sure: boolean;
}
export interface BlResult {
  carrier: string | null;
  source: 'text' | 'ocr';
  quality: 'good' | 'fair' | 'poor';
  fields: Partial<Record<string, Found>>;
  containers: { containerNo: string; repaired: boolean; type: string | null; seal: string | null; weight: number | null; page: number; box: Box }[];
  packagesUnit: string | null;
  carriers: string[];
  matches: {
    carrierId: number | null;
    loadingPortId: number | null;
    dischargePortId: number | null;
    countryId: number | null;
    factoryId: number | null;
    clientId: number | null;
    /** the factory by its tax number (sure), or by the nearest name (to be checked) */
    factoryBy: 'tax' | 'name' | null;
  };
  pages: string[];
}

/** Where on the bill a form field was read: its page and its box (shares of the page). */
export type Sources = Record<string, { page: number; box: Box }>;

export const readBl = (file: File, carrier?: string) => {
  const form = new FormData();
  form.append('file', file);
  if (carrier) form.append('carrier', carrier);
  return api.upload<BlResult>('/bl-reader/read', form);
};

/**
 * Puts what the bill says into the form: each value marked as sure (the PDF's own text, a
 * check digit, a record matched) or to be checked; the rest is left for the employee.
 */
export function applyBl(form: ShipmentForm, rules: TypeRules, r: BlResult, mayClient: (id: number) => boolean): { marks: Record<string, Mark>; sources: Sources; filled: number } {
  const marks: Record<string, Mark> = {};
  const sources: Sources = {};
  const set = (name: string, value: unknown, mark: Mark, from?: { page: number; box: Box }) => {
    if (value === undefined || value === null || value === '') return;
    form.setValue(name as never, value as never, { shouldDirty: true });
    marks[name] = mark;
    if (from) sources[name] = from;
  };
  const text: [string, string, boolean][] = [
    ['mblNumber', 'mblNumber', rules.masterBill !== 'none'],
    ['hblNumber', 'hblNumber', rules.masterBill !== 'none'],
    ['bookingNo', 'bookingNo', !!rules.voyageAndBooking],
    ['voyageNo', 'voyageNo', !!rules.voyageAndBooking],
    ['referenceNumber', 'referenceNumber', !!rules.reference],
    ['vesselName', 'vesselName', !!rules.route],
    ['foreignPartyName', 'shipper', true],
    ['consignee', 'consignee', true],
    ['commodity', 'commodity', true],
    ['packagesCount', 'packagesCount', true],
    ['totalWeight', 'totalWeight', !rules.containers],
  ];
  for (const [name, key, shown] of text) {
    const f = r.fields[key];
    if (!shown || !f) continue;
    // ACID: 19 digits, the form's own check; the rest sure only from the PDF's own text
    const sure = key === 'referenceNumber' ? /^\d{19}$/.test(f.value) : f.sure;
    set(name, f.value, sure ? 'ok' : 'review', f);
  }
  const m = r.matches;
  if (rules.carrierKind === 'SEA') set('carrierId', m.carrierId, 'ok');
  if (rules.route) {
    set('loadingPortId', m.loadingPortId, 'ok', r.fields.loadingPort);
    set('dischargePortId', m.dischargePortId, 'ok', r.fields.dischargePort);
  }
  // the origin from the loading port's country: likely, not certain
  set('countryId', m.countryId, 'review');
  // the factory by the importer's tax number (on the bill or in the ACID), else by the nearest
  // name to the consignee's: then to be checked; its client with it, when the user works on it
  if (m.factoryId && m.clientId && mayClient(m.clientId)) {
    const mark: Mark = m.factoryBy === 'tax' ? 'ok' : 'review';
    set('clientId', m.clientId, mark);
    set('factoryId', m.factoryId, mark, m.factoryBy === 'tax' ? (r.fields.taxNumber ?? r.fields.referenceNumber) : r.fields.consignee);
  }
  if (rules.containers && r.containers.length) {
    const lcl = r.fields.loadType?.value === 'LCL';
    set('loadType', lcl ? 'LCL' : 'FCL', r.fields.loadType ? 'ok' : 'review');
    const total = Number(r.fields.totalWeight?.value) || null;
    const rows = (lcl ? r.containers.slice(0, 1) : r.containers.slice(0, 10)).map((c, _i, all) => ({
      containerNo: c.containerNo,
      type: lcl ? 'LCL' : (c.type ?? 'HQ40'),
      // one container: the bill's gross weight is its weight
      weight: c.weight ?? (all.length === 1 && total ? total : ''),
    }));
    form.setValue('containers', rows as never, { shouldDirty: true });
    r.containers.slice(0, rows.length).forEach((c, i) => {
      marks[`containers.${i}.containerNo`] = c.repaired ? 'review' : 'ok';
      sources[`containers.${i}.containerNo`] = c;
      marks[`containers.${i}.type`] = c.type ? 'ok' : 'review';
      if (rows[i].weight !== '') {
        marks[`containers.${i}.weight`] = 'review';
        sources[`containers.${i}.weight`] = c;
      }
    });
  }
  return { marks, sources, filled: Object.keys(marks).length };
}

/** «املأ من البوليصة»: a PDF or a photo of the bill fills the new shipment's form. */
export function BlUpload({ onRead }: { onRead: (r: BlResult, file: File) => void }) {
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState<{ file: File; carriers: string[] } | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  const run = async (file: File, carrier?: string) => {
    setBusy(true);
    try {
      const r = await readBl(file, carrier);
      if (!r.carrier && !carrier) setUnknown({ file, carriers: r.carriers });
      else setUnknown(null);
      onRead(r, file);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  const take = (files: FileList | null) => {
    const file = files?.[0];
    if (file) void run(file);
  };

  return (
    <div
      className="card border-2 border-dashed border-gold/40 p-5 text-center"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        take(e.dataTransfer.files);
      }}
    >
      {busy ? (
        <div className="flex flex-col items-center gap-2 py-3 text-sm text-muted">
          <Loader2 className="size-7 animate-spin text-gold" />
          جارٍ قراءة البوليصة… (قد تستغرق الصور والنسخ الممسوحة حتى 20 ثانية)
        </div>
      ) : (
        <>
          <FileScan className="mx-auto size-8 text-gold" />
          <div className="mt-1 font-bold">املأ من البوليصة</div>
          <div className="mt-1 text-sm text-muted">اسحب ملف PDF أو صورة هنا، أو التقط صورتها بالهاتف، وراجع الخانات قبل التسجيل</div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={() => pick.current?.click()}>
              اختر ملفاً
            </Button>
            <Button type="button" variant="ghost" icon={<Camera className="size-4" />} onClick={() => camera.current?.click()}>
              التقط صورة
            </Button>
          </div>
        </>
      )}
      {unknown && !busy && (
        <div className="mx-auto mt-4 max-w-sm text-start">
          <SelectField
            label="لم يتعرّف النظام على التوكيل: اختره لتُقرأ البوليصة بقالبه"
            options={unknown.carriers.map((c) => ({ value: c, label: c }))}
            value=""
            onChange={(e) => e.target.value && void run(unknown.file, e.target.value)}
          />
        </div>
      )}
      <input ref={pick} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => (take(e.target.files), (e.target.value = ''))} />
      <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={(e) => (take(e.target.files), (e.target.value = ''))} />
    </div>
  );
}

/** After reading: what was filled, and the way back to another bill. */
export function BlBanner({ result, filled, onAgain }: { result: BlResult; filled: number; onAgain: () => void }) {
  const review = result.quality !== 'good';
  return (
    <div className={`card flex flex-wrap items-center gap-3 p-4 ${review ? 'border-warning/60' : 'border-success/50'}`}>
      <div className="min-w-0 flex-1 text-sm">
        <b>{result.carrier ? `قُرئت بقالب ${result.carrier}` : 'قُرئت دون قالب'}</b>
        <span className="text-muted"> · {filled} خانة مُلئت</span>
        {result.quality === 'poor' && <div className="mt-1 text-warning">الصورة غير واضحة بما يكفي: راجع كل الخانات، أو التقطها مرة أخرى في إضاءة جيدة.</div>}
        {result.quality === 'fair' && <div className="mt-1 text-warning">النسخة الممسوحة ليست واضحة تماماً: راجع الخانات المعلَّمة.</div>}
      </div>
      <Button type="button" variant="ghost" icon={<RotateCcw className="size-4" />} onClick={onAgain}>
        بوليصة أخرى
      </Button>
    </div>
  );
}

/** The bill beside the form: the box of the field being edited lit on it. */
export function BlPreview({ result, focus }: { result: BlResult; focus: { page: number; box: Box } | null }) {
  const [page, setPage] = useState(0);
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (focus) setPage(focus.page);
  }, [focus]);
  const lit = focus && focus.page === page && focus.box[2] > 0 ? focus.box : null;
  const view = (w: string) => (
    <div className="relative overflow-hidden rounded-lg border border-line bg-white" style={{ width: w }}>
      <img src={result.pages[page]} alt={`البوليصة صفحة ${page + 1}`} className="block w-full" />
      {lit && (
        <div
          className="pointer-events-none absolute rounded border-2 border-success bg-success/20 shadow-[0_0_0_3px_rgba(63,191,116,0.35)]"
          style={{
            left: `${lit[0] * 100 - 0.5}%`,
            top: `${lit[1] * 100 - 0.4}%`,
            width: `${(lit[2] - lit[0]) * 100 + 1}%`,
            height: `${(lit[3] - lit[1]) * 100 + 0.8}%`,
          }}
        />
      )}
    </div>
  );
  return (
    <div className="card space-y-2 p-3">
      <div className="flex items-center justify-between text-xs text-muted">
        <span>البوليصة · اضغط على خانة ليظهر مكانها</span>
        <button type="button" className="focus-ring flex items-center gap-1 rounded hover:text-gold" onClick={() => setBig(true)}>
          <Maximize2 className="size-3.5" /> تكبير
        </button>
      </div>
      {view('100%')}
      {result.pages.length > 1 && (
        <div className="flex justify-center gap-1">
          {result.pages.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPage(i)}
              className={`focus-ring size-7 rounded-lg text-xs ${i === page ? 'gold-fill' : 'bg-surface-2 text-muted'}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
      {big &&
        createPortal(
          <div className="fixed inset-0 z-[70] overflow-auto bg-black/80 p-4" onClick={() => setBig(false)}>
            <button type="button" aria-label="إغلاق" className="fixed end-4 top-4 rounded-full bg-surface p-2" onClick={() => setBig(false)}>
              <X className="size-5" />
            </button>
            <div className="mx-auto" onClick={(e) => e.stopPropagation()}>
              {view('min(1000px, 100%)')}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
