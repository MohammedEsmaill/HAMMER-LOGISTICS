import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CloudDownload, CloudUpload, DatabaseBackup, Download, FileArchive, History, KeyRound, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { toastError, useAction } from '@/lib/mutations';
import { IntegrityCard } from './IntegrityCard';

type Kind = 'AUTO' | 'MANUAL' | 'PRE_RESTORE' | 'PRE_UPDATE' | 'UPLOADED';

interface Backup {
  name: string;
  kind: Kind;
  createdAt: string;
  size: number;
  by: string | null;
}

interface OffsiteBackup {
  name: string;
  size: number;
  createdAt: string;
}

interface ExportFile {
  name: string;
  createdAt: string;
  by: string;
  period: string;
  size: number;
  missingFiles: number;
}

interface Status {
  dir: string;
  copyDir: string | null;
  keep: number;
  mode: 'local' | 'docker' | null;
  busy: string | null;
  lastError: string | null;
  lastAuto: string | null;
  offsite: {
    ready: boolean;
    missing: string | null;
    where: string | null;
    lastOk: string | null;
    lastError: string | null;
    failingSince: string | null;
    files: number;
    busy: boolean;
  };
  verify: { at: string; name: string | null; ok: boolean; counts: Record<string, number> | null; error: string | null } | null;
  export: { progress: string | null; lastError: string | null; files: ExportFile[] };
  backups: Backup[];
}

const KINDS: Record<Kind, { label: string; tone: 'gold' | 'muted' | 'success' | 'danger' }> = {
  AUTO: { label: 'تلقائية', tone: 'success' },
  MANUAL: { label: 'يدوية', tone: 'gold' },
  PRE_RESTORE: { label: 'قبل الاسترجاع', tone: 'muted' },
  PRE_UPDATE: { label: 'قبل التحديث', tone: 'muted' },
  UPLOADED: { label: 'مرفوعة', tone: 'muted' },
};

const KEY = ['backups'] as const;
const OFFSITE_KEY = ['backups', 'offsite'] as const;

const dateTime = (v: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Africa/Cairo',
  })
    .format(new Date(v))
    .replace(',', '');
const size = (b: number) =>
  b < 1024 * 1024
    ? `${Math.ceil(b / 1024)} كيلوبايت`
    : b < 1024 ** 3
      ? `${(b / 1024 / 1024).toFixed(1)} ميجابايت`
      : `${(b / 1024 ** 3).toFixed(2)} جيجابايت`;
/** hammer_2026-12-13_20-11-34_auto.dump → 13/12/2026 20:11 (Cairo time, as named). */
const nameDate = (name: string) => {
  const m = /_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})/.exec(name);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : name;
};
const kindOf = (name: string): Kind => (name.split('_').pop()!.replace('.dump', '').toUpperCase() as Kind) ?? 'MANUAL';

async function download(name: string) {
  try {
    const blob = await api.download(`/backups/${encodeURIComponent(name)}/download`);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  } catch (e) {
    toastError(e);
  }
}

/** A full copy: a one-time link the browser saves straight to disk (it may be large). */
async function downloadExport(name: string) {
  try {
    const { url } = await api.post<{ url: string }>(`/backups/exports/${encodeURIComponent(name)}/ticket`);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
  } catch (e) {
    toastError(e);
  }
}

function StatusCard({ title, tone, children }: { title: string; tone: 'ok' | 'bad' | 'off'; children: React.ReactNode }) {
  const dot = tone === 'ok' ? 'bg-success' : tone === 'bad' ? 'bg-danger' : 'bg-muted';
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className={`size-2 rounded-full ${dot}`} aria-hidden />
        {title}
      </div>
      <div className="mt-1 space-y-1 text-sm">{children}</div>
    </div>
  );
}

/** The full copy's form: its password (twice) and, if wanted, a period. */
function ExportDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [problem, setProblem] = useState('');
  const start = useAction(() => api.post('/backups/export', { password, ...(from ? { from } : {}), ...(to ? { to } : {}) }), {
    success: 'بدأ تجهيز النسخة الكاملة، وستظهر في القائمة عند انتهائها',
    invalidate: [KEY],
  });
  const close = () => {
    setPassword('');
    setAgain('');
    setProblem('');
    onClose();
  };
  const submit = () => {
    if (password.length < 8) return setProblem('كلمة سر الملف ثمانية أحرف على الأقل');
    if (password !== again) return setProblem('كلمتا السر غير متطابقتين');
    if (from && to && from > to) return setProblem('تاريخ البداية بعد تاريخ النهاية');
    setProblem('');
    start.mutateAsync(undefined).then(close, () => undefined);
  };
  return (
    <Drawer
      open={open}
      onClose={close}
      title="تنزيل نسخة كاملة"
      subtitle="ملف مضغوط واحد محمي بكلمة سر، تحتفظ به على جهازك"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            إلغاء
          </Button>
          <Button loading={start.isPending} onClick={submit}>
            تجهيز النسخة
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-line bg-surface-2 p-3 text-sm leading-7">
          <div className="font-semibold">يحتوي الملف على:</div>
          <ul className="list-inside list-disc text-muted">
            <li>صفحة «افتحني»: تُفتح بالمتصفح، وتتصفح منها الشحنات ومستنداتها وفواتيرها والعملاء بدون النظام وبدون إنترنت</li>
            <li>جداول إكسل: العملاء والمصانع، والشحنات، والفواتير، والتحصيلات، وحركات الخزن والبنوك</li>
            <li>جميع المستندات في مجلدات باسم رقم ملف الشحنة</li>
            <li>قاعدة البيانات كاملة، لاسترجاعها في النظام عند الحاجة</li>
          </ul>
        </div>
        <TextField label="كلمة سر الملف" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="ثمانية أحرف على الأقل. لا تُحفظ في النظام، ولا يمكن فتح الملف بدونها." />
        <TextField label="تأكيد كلمة السر" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="من تاريخ (اختياري)" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <TextField label="إلى تاريخ (اختياري)" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <p className="text-xs text-muted">
          إذا لم تحدد فترة تُنزَّل جميع البيانات. وتحدد الفترة الشحنات والفواتير والتحصيلات والحركات ومستنداتها، أما قاعدة البيانات فتُنزَّل كاملة دائماً.
        </p>
        <p className="text-xs text-muted">الملف مشفّر تشفيراً قوياً، ويُفتح ببرنامج فك ضغط يدعم كلمات السر مثل «7-Zip» أو «WinRAR»، ويُحذف من الخادم تلقائياً بعد ثلاثة أيام.</p>
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
      </div>
    </Drawer>
  );
}

/** CEO: the backups — on this server, off it (encrypted), the weekly check, and full copies to keep. */
export default function BackupsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: KEY,
    queryFn: () => api.get<Status>('/backups'),
    refetchInterval: (q) => (q.state.data?.busy || q.state.data?.export.progress || q.state.data?.offsite.busy ? 2000 : 30_000),
  });
  const ready = !!data?.offsite.ready;
  const { data: offsite = [], isLoading: offsiteLoading } = useQuery({
    queryKey: OFFSITE_KEY,
    queryFn: () => api.get<OffsiteBackup[]>('/backups/offsite'),
    enabled: ready,
  });
  const input = useRef<HTMLInputElement>(null);
  const [restoring, setRestoring] = useState<Backup | null>(null);
  const [removing, setRemoving] = useState<Backup | null>(null);
  const [removingExport, setRemovingExport] = useState<ExportFile | null>(null);
  const [exporting, setExporting] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  const create = useAction(() => api.post<Backup>('/backups'), { success: 'تم إنشاء نسخة احتياطية', invalidate: [KEY] });
  const verify = useAction(() => api.post('/backups/verify'), { success: 'تم فحص آخر نسخة', invalidate: [KEY] });
  const sync = useAction(() => api.post('/backups/offsite/sync'), { success: 'تم رفع النسخ خارج الخادم', invalidate: [KEY, OFFSITE_KEY] });
  const fetchBack = useAction((name: string) => api.post(`/backups/offsite/${encodeURIComponent(name)}/fetch`), {
    success: 'تم إحضار النسخة إلى الخادم، ويمكنك استرجاعها من جدول النسخ',
    invalidate: [KEY],
  });
  const upload = useAction(
    (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api.upload<Backup>('/backups/upload', form);
    },
    { success: 'تم رفع النسخة، ويمكنك استرجاعها من الجدول', invalidate: [KEY] },
  );

  const up = new Set(offsite.map((o) => o.name));
  const columns: Column<Backup>[] = [
    { header: 'التاريخ', cell: (b) => <span dir="ltr">{dateTime(b.createdAt)}</span> },
    { header: 'النوع', cell: (b) => <Badge tone={KINDS[b.kind].tone}>{KINDS[b.kind].label}</Badge> },
    { header: 'الحجم', cell: (b) => <span>{size(b.size)}</span> },
    { header: 'بواسطة', cell: (b) => b.by ?? 'النظام' },
    ...(ready
      ? [{ header: 'خارج الخادم', cell: (b: Backup) => (up.has(b.name) ? <span className="text-success">✓</span> : <span className="text-muted">—</span>) }]
      : []),
    {
      header: '',
      cell: (b) => (
        <div className="flex items-center gap-1">
          <IconButton label="تنزيل" onClick={() => void download(b.name)}>
            <Download className="size-4" />
          </IconButton>
          <IconButton label="استرجاع" onClick={() => setRestoring(b)}>
            <History className="size-4" />
          </IconButton>
          <IconButton label="حذف" tone="danger" onClick={() => setRemoving(b)}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      ),
    },
  ];
  const local = new Set(data?.backups.map((b) => b.name));
  const offsiteColumns: Column<OffsiteBackup>[] = [
    { header: 'التاريخ', cell: (b) => <span dir="ltr">{nameDate(b.name)}</span> },
    { header: 'النوع', cell: (b) => <Badge tone={KINDS[kindOf(b.name)]?.tone ?? 'muted'}>{KINDS[kindOf(b.name)]?.label ?? '—'}</Badge> },
    { header: 'الحجم', cell: (b) => <span>{size(b.size)}</span> },
    {
      header: '',
      cell: (b) =>
        local.has(b.name) ? (
          <span className="text-xs text-muted">موجودة على الخادم</span>
        ) : (
          <Button variant="ghost" className="mt-1 !h-8 !px-3 text-xs" icon={<CloudDownload className="size-4" />} onClick={() => fetchBack.mutateAsync(b.name).catch(toastError)}>
            إحضار إلى الخادم
          </Button>
        ),
    },
  ];
  const exportColumns: Column<ExportFile>[] = [
    { header: 'التاريخ', cell: (e) => <span dir="ltr">{dateTime(e.createdAt)}</span> },
    { header: 'الفترة', cell: (e) => e.period },
    { header: 'الحجم', cell: (e) => <span>{size(e.size)}</span> },
    {
      header: 'ملاحظات',
      cell: (e) => (e.missingFiles ? <span className="text-danger">{e.missingFiles} ملف تعذّر إحضاره (مذكورة في «اقرأني»)</span> : <span className="text-success">كاملة</span>),
    },
    {
      header: '',
      cell: (e) => (
        <div className="flex items-center gap-1">
          <IconButton label="تنزيل" onClick={() => void downloadExport(e.name)}>
            <Download className="size-4" />
          </IconButton>
          <IconButton label="حذف" tone="danger" onClick={() => setRemovingExport(e)}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      ),
    },
  ];

  if (error) return <ErrorBox error={error} />;
  const stale = data && (!data.lastAuto || Date.now() - new Date(data.lastAuto).getTime() > 36 * 3600_000);
  const o = data?.offsite;
  const v = data?.verify;

  return (
    <>
      <PageHeader
        title="النسخ الاحتياطي"
        actions={
          <>
            <input
              ref={input}
              type="file"
              accept=".dump"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) upload.mutateAsync(file).catch(toastError);
              }}
            />
            <Button variant="ghost" icon={<Upload className="size-4" />} loading={upload.isPending} onClick={() => input.current?.click()}>
              رفع نسخة للاسترجاع
            </Button>
            <Button variant="ghost" icon={<FileArchive className="size-4" />} loading={!!data?.export.progress} onClick={() => setExporting(true)}>
              تنزيل نسخة كاملة
            </Button>
            <Button icon={<DatabaseBackup className="size-4" />} loading={create.isPending || !!data?.busy} onClick={() => create.mutateAsync(undefined).catch(toastError)}>
              نسخة الآن
            </Button>
          </>
        }
      />

      {data && o && (
        <>
          <div className="mb-3 grid gap-3 lg:grid-cols-3">
            <StatusCard title="على الخادم" tone={stale || data.lastError ? 'bad' : 'ok'}>
              <div className={`font-semibold ${stale ? 'text-danger' : ''}`}>
                آخر نسخة تلقائية: <span dir="ltr">{data.lastAuto ? dateTime(data.lastAuto) : 'لم تُنشأ بعد'}</span>
              </div>
              <div className="text-xs text-muted">نسخة كل يوم، ويُحتفظ بآخر {data.keep} نسخة</div>
              {data.busy && <div className="text-xs text-gold">جارٍ: {data.busy}…</div>}
              {data.lastError && <div className="text-xs text-danger">{data.lastError}</div>}
            </StatusCard>
            <StatusCard title="خارج الخادم (مشفّرة)" tone={!o.ready ? 'off' : o.lastError ? 'bad' : 'ok'}>
              {o.ready ? (
                <>
                  <div className="font-semibold">
                    آخر رفع: <span dir="ltr">{o.lastOk ? dateTime(o.lastOk) : 'لم يتم بعد'}</span>
                  </div>
                  <div className="text-xs text-muted">
                    {o.files} مستنداً · نسخة يومية لمدة شهر، وأسبوعية لثلاثة أشهر، وشهرية لسنة
                  </div>
                  {o.lastError && <div className="text-xs text-danger">متوقف منذ {o.failingSince ? dateTime(o.failingSince) : '—'}: {o.lastError}</div>}
                  <Button variant="ghost" className="mt-1 !h-8 !px-3 text-xs" icon={<CloudUpload className="size-4" />} loading={sync.isPending || o.busy} onClick={() => sync.mutateAsync(undefined).catch(toastError)}>
                    رفع الآن
                  </Button>
                </>
              ) : (
                <div className="text-sm text-danger">{o.missing}</div>
              )}
            </StatusCard>
            <StatusCard title="فحص الاسترجاع (أسبوعي)" tone={!v ? 'off' : v.ok ? 'ok' : 'bad'}>
              {v ? (
                <>
                  <div className="font-semibold">
                    {v.ok ? <span className="text-success">النسخة سليمة</span> : <span className="text-danger">فشل الفحص</span>} · <span dir="ltr">{dateTime(v.at)}</span>
                  </div>
                  {v.counts && (
                    <div className="text-xs text-muted">
                      {Object.entries(v.counts)
                        .map(([k, n]) => `${k} ${n.toLocaleString('en')}`)
                        .join(' · ')}
                    </div>
                  )}
                  {v.error && <div className="text-xs text-danger">{v.error}</div>}
                </>
              ) : (
                <div className="text-sm text-muted">لم يتم فحص بعد</div>
              )}
              <Button variant="ghost" className="mt-1 !h-8 !px-3 text-xs" icon={<ShieldCheck className="size-4" />} loading={verify.isPending} onClick={() => verify.mutateAsync(undefined).catch(toastError)}>
                افحص الآن
              </Button>
            </StatusCard>
          </div>
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm">
            <KeyRound className="mt-0.5 size-4 shrink-0 text-gold" />
            <span>
              احتفظ بنسخة من مفتاحَي التشفير المحفوظين في ملف إعدادات النظام (مفتاح تشفير النسخ ومفتاح تشفير البيانات) في مكان آمن بعيداً عن الخادم: فبدون الأول لا يمكن فك النسخ المحفوظة خارج الخادم، وبدون الثاني لا تُقرأ الأرقام القومية وأرقام الهواتف.
            </span>
          </div>
        </>
      )}

      <h2 className="mb-2 font-semibold">النسخ على الخادم</h2>
      <DataTable columns={columns} rows={data?.backups} rowKey={(b) => b.name} loading={isLoading} empty="لا توجد نسخ احتياطية بعد" />

      {ready && (
        <>
          <h2 className="mb-2 mt-6 font-semibold">النسخ خارج الخادم</h2>
          <DataTable columns={offsiteColumns} rows={offsite} rowKey={(b) => b.name} loading={offsiteLoading} empty="لم تُرفع نسخ بعد" />
        </>
      )}

      <h2 className="mb-2 mt-6 font-semibold">النسخ الكاملة للتنزيل</h2>
      {data?.export.progress && <p className="mb-2 text-sm text-gold">جارٍ تجهيز نسخة كاملة: {data.export.progress}…</p>}
      {data?.export.lastError && <p className="mb-2 text-sm text-danger">تعذّر تجهيز آخر نسخة كاملة: {data.export.lastError}</p>}
      <DataTable columns={exportColumns} rows={data?.export.files} rowKey={(e) => e.name} loading={isLoading} empty="لا توجد نسخ كاملة. استخدم «تنزيل نسخة كاملة»." />

      <IntegrityCard />

      <ExportDrawer open={exporting} onClose={() => setExporting(false)} />
      <ConfirmDialog
        open={!!restoring}
        title="استرجاع نسخة احتياطية"
        message={
          restoring && (
            <>
              ستعود كل البيانات كما كانت يوم <b dir="ltr">{dateTime(restoring.createdAt)}</b>، وسيُحذف كل ما سُجّل بعدها.
              <br />
              قبل الاسترجاع تُنشأ نسخة من البيانات الحالية تلقائياً.
            </>
          )
        }
        confirmLabel="استرجاع"
        onConfirm={async () => {
          const r = await api.post<{ savedFirst: string }>(`/backups/${encodeURIComponent(restoring!.name)}/restore`);
          toast.success('تم استرجاع النسخة', { description: `البيانات السابقة محفوظة في ${r.savedFirst}` });
          await queryClient.invalidateQueries();
        }}
        onClose={() => setRestoring(null)}
      />
      <ConfirmDialog
        open={!!removing}
        title="حذف نسخة احتياطية"
        message="ستُحذف النسخة نهائياً من الخادم (تبقى نسختها خارج الخادم إن وُجدت)."
        confirmLabel="حذف"
        onConfirm={() => api.delete(`/backups/${encodeURIComponent(removing!.name)}`).then(refresh)}
        onClose={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={!!removingExport}
        title="حذف نسخة كاملة"
        message="سيُحذف الملف من الخادم. تأكد أنك نزّلته واحتفظت به إن كنت تحتاجه."
        confirmLabel="حذف"
        onConfirm={() => api.delete(`/backups/exports/${encodeURIComponent(removingExport!.name)}`).then(refresh)}
        onClose={() => setRemovingExport(null)}
      />
    </>
  );
}
