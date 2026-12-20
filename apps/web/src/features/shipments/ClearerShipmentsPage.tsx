import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, PageHeader } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { money } from '../finance/api';
import { FormTabs } from './FormTabs';
import { CONTAINER_TYPES, REGIMES, type ContainerType, type CustomsRegime } from './rules';

interface Ends {
  date: string;
  daysLeft: number;
}
interface ClearerCard {
  id: number;
  fileNo: string;
  direction: 'IMPORT' | 'EXPORT';
  mode: 'SEA' | 'AIR' | 'FREE_ZONE';
  client: string;
  factory: string;
  customsRegime: CustomsRegime | null;
  certificateNo: string | null;
  certificateDate: string | null;
  daysSinceCertificate: number | null;
  stageLabel: string;
  steps: { stage: string; label: string }[];
  stepIndex: number;
  released: boolean;
  releaseDate: string | null;
  port: string | null;
  yard: string | null;
  containers: { type: ContainerType; count: number }[];
  containersCount: number | null;
  examinationDate: string | null;
  inspectionDate: string | null;
  noInspection: boolean;
  inspectionNote: string | null;
  storageEnds: Ends | null;
  demurrageEnds: Ends | null;
  custody: { open: string; total: string };
  settlement: { state: 'NOT_YET' | 'OPEN' | 'REVIEW' | 'CLOSED'; difference: string | null };
  holds: { name: string; overdue: boolean }[];
  followUp: { text: string; at: string; by: string } | null;
  offers: { authority: string; requestedAt: string | null; result: string | null; resultDate: string | null }[];
  docs: { name: string; received: boolean; uploaded: boolean }[];
  agreement: { name: string | null; originCertificate: string | null } | null;
  operation: string;
}

type Tab = 'WORKING' | 'RELEASED' | 'ALL';
const KIND: Record<string, string> = { IMPORT_SEA: 'وارد بحري', IMPORT_AIR: 'وارد جوي', IMPORT_FREE_ZONE: 'وارد منطقة حرة', EXPORT_SEA: 'صادر بحري', EXPORT_AIR: 'صادر جوي' };

/** «بعد يومين»، «اليوم»، «انتهت منذ 3 أيام» */
const left = (n: number) =>
  n < 0 ? `انتهت منذ ${-n === 1 ? 'يوم' : -n === 2 ? 'يومين' : `${-n} ${-n <= 10 ? 'أيام' : 'يوماً'}`}` : n === 0 ? 'تنتهي اليوم' : n === 1 ? 'بعد يوم' : n === 2 ? 'بعد يومين' : `بعد ${n} ${n <= 10 ? 'أيام' : 'يوماً'}`;
const since = (n: number) => (n === 0 ? 'من اليوم' : n === 1 ? 'منذ يوم' : n === 2 ? 'منذ يومين' : `منذ ${n} ${n <= 10 ? 'أيام' : 'يوماً'}`);

/**
 * «شحناتي»: the clearer's shipments from their certificate, as cards; «تحت التشغيل» first
 * (certificate in, not released), then «تم الصرف» and «الكل».
 */
export default function ClearerShipmentsPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['shipments', 'mine', 'cards'], queryFn: () => api.get<ClearerCard[]>('/shipments/mine/cards') });
  const [tab, setTab] = useState<Tab>('WORKING');
  const [search, setSearch] = useState('');
  const all = useMemo(() => data ?? [], [data]);
  const working = all.filter((s) => s.certificateNo && !s.released);
  const released = all.filter((s) => s.released).sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
  const shown = (tab === 'WORKING' ? working : tab === 'RELEASED' ? released : all).filter((s) => {
    const q = search.trim().toLowerCase();
    return !q || [s.fileNo, s.certificateNo, s.client, s.factory].some((v) => v?.toLowerCase().includes(q));
  });
  return (
    <>
      <PageHeader title="شحناتي" />
      <FormTabs
        layoutId="clearer-tab"
        tabs={[
          { key: 'WORKING' as Tab, label: 'تحت التشغيل', count: working.length },
          { key: 'RELEASED' as Tab, label: 'تم الصرف', count: released.length },
          { key: 'ALL' as Tab, label: 'الكل', count: all.length },
        ]}
        active={tab}
        onChange={setTab}
      />
      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="رقم الملف، الشهادة، العميل، المصنع" />
      </div>
      {error ? <ErrorBox error={error} /> : null}
      {isLoading && <div className="h-40 rounded-2xl shimmer" />}
      {!isLoading && !shown.length && <EmptyState text={tab === 'WORKING' ? 'لا توجد شحنات تحت التشغيل الآن' : 'لا توجد شحنات'} />}
      <div className="space-y-3">
        {shown.map((s) => (
          <ShipmentCard key={s.id} s={s} />
        ))}
      </div>
    </>
  );
}

function Field({ label, value, tone = '' }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={`mt-0.5 text-sm font-semibold ${tone}`}>{value}</div>
    </div>
  );
}

const SETTLEMENT = {
  NOT_YET: { label: 'لم تبدأ', tone: 'muted' },
  OPEN: { label: 'مفتوحة', tone: 'gold' },
  REVIEW: { label: 'قيد المراجعة', tone: 'info' },
  CLOSED: { label: 'أُغلقت', tone: 'success' },
} as const;

function ShipmentCard({ s }: { s: ClearerCard }) {
  const navigate = useNavigate();
  const kind = KIND[`${s.direction}_${s.mode}`] ?? '';
  const containers = s.containers.length ? s.containers.map((c) => `${c.count} × ${CONTAINER_TYPES[c.type]}`).join('، ') : s.containersCount ? `${s.containersCount}` : '—';
  const ends = s.storageEnds ?? s.demurrageEnds;
  const st = SETTLEMENT[s.settlement.state];
  const missingDocs = s.docs.filter((d) => !d.uploaded);
  return (
    <article
      role="link"
      tabIndex={0}
      onClick={() => navigate(`/shipments/${s.id}?tab=mine`)}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/shipments/${s.id}?tab=mine`)}
      className="card focus-ring cursor-pointer space-y-3 p-4 transition-colors hover:border-gold/50"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-lg font-extrabold">{s.fileNo}</div>
          <div className="text-xs text-muted">
            {kind} · {s.client} · {s.factory}
          </div>
          <div className="mt-1 text-sm">
            {s.certificateNo ? (
              <>
                شهادة <bdi className="font-mono font-bold">{s.certificateNo}</bdi>
                {s.certificateDate && ` · ${formatDate(s.certificateDate)}`}
                {s.customsRegime && ` · ${REGIMES[s.customsRegime]}`}
              </>
            ) : (
              <span className="text-warning">بدون شهادة بعد</span>
            )}
          </div>
        </div>
        <div className="text-end">
          <Badge tone={s.released ? 'success' : 'gold'}>{s.stageLabel}</Badge>
          <div className="mt-1 text-xs text-muted">
            {s.released && s.releaseDate ? `${s.direction === 'IMPORT' ? 'صُرفت' : 'شُحنت'} ${formatDate(s.releaseDate)}` : s.daysSinceCertificate !== null ? `${since(s.daysSinceCertificate)} من الشهادة` : ''}
          </div>
        </div>
      </div>

      <ol className="flex items-start">
        {[{ stage: 'CERT', label: 'الشهادة' }, ...s.steps].map((x, i) => {
          const at = i - 1; // the certificate comes first
          const done = i === 0 ? !!s.certificateNo : at < s.stepIndex || (s.released && at <= s.stepIndex);
          const now = i > 0 && at === s.stepIndex && !s.released;
          return (
            <li key={x.stage} className={`flex-1 text-center text-[11px] ${done ? 'text-success' : now ? 'font-bold text-gold' : 'text-muted'}`}>
              <span className={`mx-auto mb-1 block size-3 rounded-full ${done ? 'bg-success' : now ? 'bg-gold ring-4 ring-gold/15' : 'bg-line'}`} />
              <span className="hidden sm:inline">{x.label}</span>
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Field label="الميناء / الساحة" value={[s.port, s.yard].filter(Boolean).join(' · ') || '—'} />
        <Field label="الحاويات" value={<bdi>{containers}</bdi>} />
        <Field
          label="الكشف / المعاينة"
          value={[s.examinationDate && `كشف ${formatDate(s.examinationDate)}`, s.noInspection ? 'بدون معاينة' : s.inspectionDate && `معاينة ${formatDate(s.inspectionDate)}`].filter(Boolean).join(' · ') || 'لم يتحدد'}
        />
        <Field label={s.storageEnds ? 'الحراسة تنتهي' : s.demurrageEnds ? 'الغرامة تنتهي' : 'الأرضيات'} value={ends ? left(ends.daysLeft) : '—'} tone={ends && ends.daysLeft <= 2 ? 'text-danger' : ''} />
        <Field label="عهدتي على الشحنة" value={Number(s.custody.open) > 0 ? `${money(s.custody.open, 'EGP')} · مفتوحة` : Number(s.custody.total) > 0 ? `${money(s.custody.total, 'EGP')} · صُفّيت` : '—'} />
        <Field
          label="التصفية"
          value={
            <Badge tone={st.tone}>
              {st.label}
              {s.settlement.difference !== null && ` · ${money(s.settlement.difference, 'EGP')}`}
            </Badge>
          }
        />
        <Field label="عوائق النافذة" value={s.holds.length ? s.holds.map((h) => h.name).join('، ') : '—'} tone={s.holds.some((h) => h.overdue) ? 'text-danger' : s.holds.length ? 'text-warning' : ''} />
        <Field label="الأوبريشن" value={s.operation} />
      </div>

      {(s.followUp || s.offers.length > 0 || s.docs.length > 0 || s.agreement || s.inspectionNote) && (
        <div className="space-y-1 border-t border-dashed border-line pt-2 text-xs text-muted">
          {s.followUp && (
            <p>
              <b className="text-ink">آخر متابعة:</b> {s.followUp.text} <span className="whitespace-nowrap">({s.followUp.by} · {formatDate(s.followUp.at)})</span>
            </p>
          )}
          {s.offers.length > 0 && (
            <p>
              <b className="text-ink">العروض الرقابية:</b> {s.offers.map((o) => `${o.authority}${o.result ? `: ${o.result}` : o.requestedAt ? ` (طُلب ${formatDate(o.requestedAt)})` : ''}`).join(' · ')}
            </p>
          )}
          {s.docs.length > 0 && (
            <p>
              <b className="text-ink">مستندات التشغيل:</b>{' '}
              {missingDocs.length ? (
                <span className="text-warning">لم تُرفع: {missingDocs.map((d) => d.name).join('، ')}</span>
              ) : (
                <span className="text-success">كلها مرفوعة ({s.docs.length})</span>
              )}
            </p>
          )}
          {s.agreement && (
            <p>
              <b className="text-ink">اتفاقية الإعفاء:</b> {s.agreement.name ?? 'لم تُحدد'}
              {s.agreement.originCertificate && ` · شهادة المنشأ: ${s.agreement.originCertificate}`}
            </p>
          )}
          {s.inspectionNote && (
            <p>
              <b className="text-ink">وصف كشف المعاينة:</b> {s.inspectionNote}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
