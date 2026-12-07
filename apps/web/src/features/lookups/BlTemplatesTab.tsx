import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileScan, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import { readBl, type BlResult, type Box } from '../shipments/BlReader';

interface Rule {
  box?: Box;
  page?: number;
  pattern?: string;
  labels?: string[];
}
interface Template {
  carrier: string;
  detect: string[];
  fields?: Partial<Record<string, Rule>>;
  taught: string[];
}

/** The bill's fields a template can place, with their names on the screen. */
const FIELDS: [string, string][] = [
  ['mblNumber', 'رقم البوليصة'],
  ['hblNumber', 'رقم البوليصة الفرعية'],
  ['bookingNo', 'رقم الحجز'],
  ['vesselName', 'اسم السفينة'],
  ['voyageNo', 'رقم الرحلة'],
  ['loadingPort', 'ميناء الشحن'],
  ['dischargePort', 'ميناء الوصول'],
  ['shipper', 'الشاحن'],
  ['consignee', 'المرسل إليه'],
  ['taxNumber', 'الرقم الضريبي'],
  ['commodity', 'البضاعة'],
  ['packagesCount', 'عدد الطرود'],
  ['totalWeight', 'الوزن القائم'],
  ['referenceNumber', 'رقم ACID'],
];

/**
 * «قوالب البوالص»: how the system knows each carrier's bill, and where its fields sit. The
 * employee uploads a sample, picks a field, draws its box on the page, saves and tries again.
 */
export function BlTemplatesTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const qc = useQueryClient();
  const { data: list = [], isLoading } = useQuery({
    queryKey: ['bl-templates'],
    queryFn: () => api.get<Template[]>('/bl-reader/templates'),
  });
  const [carrier, setCarrier] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState('');
  const [detect, setDetect] = useState('');
  const [own, setOwn] = useState<Record<string, Rule>>({});
  const [field, setField] = useState<string | null>(null);
  const [sample, setSample] = useState<{ file: File; result: BlResult } | null>(null);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<'read' | 'save' | null>(null);
  const pick = useRef<HTMLInputElement>(null);

  const current = list.find((t) => t.carrier === carrier) ?? null;
  // the template being edited: the carrier's fields, with what was taught here on top
  useEffect(() => {
    if (!current) return;
    setName(current.carrier);
    setDetect(current.detect.join('، '));
    setOwn(Object.fromEntries(current.taught.map((k) => [k, current.fields?.[k] ?? {}])));
  }, [current]);

  const open = (c: string | null) => {
    setCarrier(c);
    setIsNew(c === null);
    setField(null);
    setSample(null);
    setPage(0);
    if (c === null) {
      setName('');
      setDetect('');
      setOwn({});
    }
  };

  const rules: Record<string, Rule> = { ...(current?.fields ?? {}), ...own } as Record<string, Rule>;
  const words = detect
    .split(/[،,\n]/)
    .map((w) => w.trim())
    .filter(Boolean);

  const read = async (file: File) => {
    setBusy('read');
    try {
      const result = await readBl(file, carrier ?? undefined);
      setSample({ file, result });
      setPage(0);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    const carrierName = (isNew ? name : carrier ?? '').trim();
    if (carrierName.length < 2) return toast.error('اكتب اسم التوكيل');
    if (!words.length) return toast.error('اكتب كلمة واحدة على الأقل تُطبع على كل بوالص هذا التوكيل');
    const fields = Object.fromEntries(Object.entries(own).filter(([, r]) => r.box));
    setBusy('save');
    try {
      const saved = await api.put<Template>('/bl-reader/templates', { carrier: carrierName, detect: words, fields });
      await qc.invalidateQueries({ queryKey: ['bl-templates'] });
      toast.success('حُفظ القالب');
      setCarrier(saved.carrier);
      setIsNew(false);
      // try the saved template on the sample at once
      if (sample) {
        setBusy('read');
        const result = await readBl(sample.file, saved.carrier);
        setSample({ file: sample.file, result });
      }
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  // drawing a field's box on the page, in shares of the page
  const area = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; box: Box } | null>(null);
  const at = (e: PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const down = (e: PointerEvent) => {
    if (!field || !manage) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = at(e);
    setDrag({ ...p, box: [p.x, p.y, p.x, p.y] });
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const p = at(e);
    setDrag({ ...drag, box: [Math.min(drag.x, p.x), Math.min(drag.y, p.y), Math.max(drag.x, p.x), Math.max(drag.y, p.y)] });
  };
  const up = () => {
    if (!drag || !field) return;
    const [x0, y0, x1, y1] = drag.box;
    setDrag(null);
    if (x1 - x0 < 0.01 || y1 - y0 < 0.004) return;
    setOwn((o) => ({ ...o, [field]: { ...(o[field] ?? {}), box: drag.box, page: page || undefined } }));
  };

  const boxes = FIELDS.flatMap(([k]) => {
    const r = rules[k];
    return r?.box && (r.page ?? 0) === page ? [{ key: k, box: r.box }] : [];
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <div className="card h-fit p-2">
        {isLoading ? (
          <div className="p-4 text-center text-muted">
            <Loader2 className="mx-auto size-5 animate-spin" />
          </div>
        ) : (
          <ul className="space-y-0.5">
            {list.map((t) => (
              <li key={t.carrier}>
                <button
                  type="button"
                  onClick={() => open(t.carrier)}
                  className={`focus-ring flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-sm ${carrier === t.carrier ? 'bg-gold/12 text-gold' : 'hover:bg-surface-2'}`}
                >
                  <span className="font-semibold" dir="ltr">
                    {t.carrier}
                  </span>
                  {t.taught.length ? <Badge tone="gold">مُعدَّل · {t.taught.length}</Badge> : <Badge>جاهز</Badge>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {manage && (
          <Button type="button" variant="ghost" className="mt-2 w-full" icon={<Plus className="size-4" />} onClick={() => open(null)}>
            توكيل جديد
          </Button>
        )}
      </div>

      {!carrier && !isNew ? (
        <div className="card p-10 text-center text-muted">
          <FileScan className="mx-auto mb-2 size-8 text-gold" />
          اختر توكيلاً لترى قالبه، أو أضف توكيلاً جديداً
        </div>
      ) : (
        <div className="space-y-4">
          <div className="card grid gap-3 p-4 sm:grid-cols-2">
            {isNew ? (
              <TextField label="اسم التوكيل" dir="ltr" value={name} onChange={(e) => setName(e.target.value.toUpperCase())} />
            ) : (
              <div>
                <div className="text-xs text-muted">التوكيل</div>
                <div className="mt-1 text-lg font-bold" dir="ltr">
                  {carrier}
                </div>
              </div>
            )}
            <TextField
              label="كلمات تُعرَف بها بوالصه (افصل بينها بفاصلة)"
              dir="ltr"
              disabled={!manage}
              value={detect}
              onChange={(e) => setDetect(e.target.value)}
              hint="مثل اسم الخط كما يُطبع في رأس البوليصة"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
            <div className="card space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm text-muted">
                  {!sample
                    ? 'ارفع بوليصة نموذجية من هذا التوكيل'
                    : field
                      ? `ارسم مستطيلاً حول قيمة «${FIELDS.find(([k]) => k === field)?.[1]}» على البوليصة`
                      : 'اختر خانة من القائمة ثم ارسم مكانها على البوليصة'}
                </div>
                <Button type="button" variant="ghost" icon={busy === 'read' ? <Loader2 className="size-4 animate-spin" /> : <FileScan className="size-4" />} disabled={!!busy} onClick={() => pick.current?.click()}>
                  {sample ? 'بوليصة أخرى' : 'ارفع نموذجاً'}
                </Button>
                <input ref={pick} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => (e.target.files?.[0] && void read(e.target.files[0]), (e.target.value = ''))} />
              </div>
              {sample ? (
                <>
                  <div
                    ref={area}
                    className={`relative touch-none overflow-hidden rounded-lg border border-line bg-white select-none ${field && manage ? 'cursor-crosshair' : ''}`}
                    onPointerDown={down}
                    onPointerMove={move}
                    onPointerUp={up}
                  >
                    <img src={sample.result.pages[page]} alt={`النموذج صفحة ${page + 1}`} className="pointer-events-none block w-full" draggable={false} />
                    {boxes.map((b) => (
                      <Rect key={b.key} box={b.box} tone={b.key === field ? 'on' : own[b.key] ? 'taught' : 'built'} label={FIELDS.find(([k]) => k === b.key)?.[1]} />
                    ))}
                    {drag && <Rect box={drag.box} tone="on" />}
                  </div>
                  {sample.result.pages.length > 1 && (
                    <div className="flex justify-center gap-1">
                      {sample.result.pages.map((_, i) => (
                        <button key={i} type="button" onClick={() => setPage(i)} className={`focus-ring size-7 rounded-lg text-xs ${i === page ? 'gold-fill' : 'bg-surface-2 text-muted'}`}>
                          {i + 1}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-lg border-2 border-dashed border-gold/30 p-12 text-center text-sm text-muted">لم يُرفع نموذج بعد</div>
              )}
            </div>

            <div className="card h-fit p-2">
              <div className="px-2 pb-2 text-xs text-muted">الخانات · ما قُرئ من النموذج</div>
              <ul className="space-y-0.5">
                {FIELDS.map(([k, label]) => {
                  const value = sample?.result.fields[k]?.value;
                  const r = rules[k];
                  return (
                    <li key={k}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setField(field === k ? null : k);
                          if (r?.page !== undefined) setPage(r.page);
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && setField(field === k ? null : k)}
                        className={`focus-ring flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm ${field === k ? 'bg-success/12 ring-1 ring-success/40' : 'hover:bg-surface-2'}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 font-semibold">
                            {label}
                            {own[k]?.box ? (
                              <span className="text-[11px] text-gold">مُحدَّد هنا</span>
                            ) : r?.box ? (
                              <span className="text-[11px] text-muted">مكان ثابت</span>
                            ) : (
                              <span className="text-[11px] text-muted">تلقائي</span>
                            )}
                          </div>
                          {sample && (
                            <div className={`truncate text-xs ${value ? '' : 'text-muted'}`} dir="ltr">
                              {value ?? '—'}
                            </div>
                          )}
                        </div>
                        {manage && own[k] && (
                          <button
                            type="button"
                            aria-label="إلغاء المكان المحدد"
                            title="الرجوع إلى القراءة التلقائية"
                            className="focus-ring rounded p-1 text-muted hover:text-danger"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOwn((o) => Object.fromEntries(Object.entries(o).filter(([key]) => key !== k)));
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {manage && (
                <Button type="button" className="mt-3 w-full" icon={<Save className="size-4" />} disabled={!!busy} onClick={() => void save()}>
                  {sample ? 'احفظ وجرّب' : 'احفظ القالب'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const TONES = {
  on: 'border-success bg-success/20',
  taught: 'border-gold bg-gold/10',
  built: 'border-sky-500/70 bg-sky-500/5 border-dashed',
} as const;

function Rect({ box, tone, label }: { box: Box; tone: keyof typeof TONES; label?: string }) {
  return (
    <div
      className={`pointer-events-none absolute rounded-sm border-2 ${TONES[tone]}`}
      style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${(box[2] - box[0]) * 100}%`, height: `${(box[3] - box[1]) * 100}%` }}
    >
      {label && <span className="absolute -top-4 start-0 rounded bg-black/70 px-1 text-[10px] whitespace-nowrap text-white">{label}</span>}
    </div>
  );
}
