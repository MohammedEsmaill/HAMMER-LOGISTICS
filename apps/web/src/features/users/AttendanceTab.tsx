import { FileSpreadsheet } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { toastError } from '@/lib/mutations';
import { useCompany } from '../finance/account-api';
import { FormTabs } from '../shipments/FormTabs';
import { clock, hm, useAttendanceDay, useAttendanceMonth, type AttendanceDayRow, type AttendanceMonthRow } from './attendance-api';
import { downloadAttendanceExcel } from './attendance-excel';

const HOUR = 3_600_000;
/** The bar shows the working day: 8 AM to 8 PM (Cairo). */
const BAR_FROM = 8;
const BAR_HOURS = 12;

const todayCairo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

/** The day's work as a bar: gold while working, pale in the gaps between. */
function DayBar({ row, dayFrom }: { row: AttendanceDayRow; dayFrom: string }) {
  const start = new Date(dayFrom).getTime() + BAR_FROM * HOUR;
  const span = BAR_HOURS * HOUR;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - start) / span) * 100));
  if (!row.spans.length) return row.firstAt ? <span className="text-xs text-muted">دخل بلا نشاط</span> : <Badge tone="warning">لم يدخل اليوم</Badge>;
  return (
    <div className="relative h-3.5 w-64 overflow-hidden rounded-full bg-surface-2" title="من 8 صباحًا إلى 8 مساءً">
      {row.spans.map((s, i) => {
        const a = pct(new Date(s.from).getTime());
        const b = pct(new Date(s.to).getTime());
        return b > a ? <span key={i} className="absolute inset-y-0 rounded-sm bg-gold" style={{ insetInlineStart: `${a}%`, width: `${Math.max(b - a, 0.6)}%` }} /> : null;
      })}
    </div>
  );
}

/** One user's day, in order: sign-in, the stretches of work, the gaps, sign-out. */
function DayDrawer({ row, day, onClose }: { row: AttendanceDayRow | null; day: string; onClose: () => void }) {
  type Event = { at: number; text: string; muted?: boolean };
  const events: Event[] = [];
  if (row) {
    for (const s of row.signs) events.push({ at: new Date(s.at).getTime(), text: s.action === 'LOGIN' ? `دخول${s.ip ? ` (${s.ip})` : ''}` : 'خروج' });
    row.spans.forEach((s, i) => {
      const from = new Date(s.from).getTime();
      const to = new Date(s.to).getTime();
      events.push({ at: from, text: `نشاط متصل حتى ${clock(s.to)} (${hm(Math.round((to - from) / 60_000))})` });
      const next = row.spans[i + 1];
      if (next) {
        const gap = Math.round((new Date(next.from).getTime() - to) / 60_000);
        if (gap > 0) events.push({ at: to, text: `بلا نشاط ${hm(gap)} (لم تُحسب)`, muted: true });
      }
    });
    events.sort((a, b) => a.at - b.at);
  }
  return (
    <Drawer open={!!row} onClose={onClose} title={row ? `${row.user.name} · ${day}` : ''} subtitle={row ? `${row.user.role} · ${row.user.email}` : undefined}>
      {row && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['أول دخول', clock(row.firstAt)],
              ['آخر نشاط', row.online ? 'متصل الآن' : clock(row.lastAt)],
              ['مدة الحضور', hm(row.presenceMin)],
              ['العمل الفعلي', hm(row.activeMin)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-surface-2 px-3 py-2">
                <div className="text-xs text-muted">{l}</div>
                <div className="font-bold">{v}</div>
              </div>
            ))}
          </div>
          <ol className="space-y-2 text-sm">
            {events.map((e, i) => (
              <li key={i} className={`flex gap-3 ${e.muted ? 'text-muted' : ''}`}>
                <b className="w-14 shrink-0" dir="ltr">
                  {clock(new Date(e.at).toISOString())}
                </b>
                <span>{e.text}</span>
              </li>
            ))}
            {!events.length && <li className="text-muted">لا يوجد شيء مسجل في هذا اليوم</li>}
          </ol>
          <p className="text-xs text-muted">العمليات المسجلة في اليوم: {row.operations}. يُحسب العمل الفعلي ما دامت الصفحة ظاهرة وتحرّك المستخدم خلال آخر 10 دقائق.</p>
        </div>
      )}
    </Drawer>
  );
}

/**
 * الحضور وساعات العمل: each user's day (first sign-in, last activity, presence, actual
 * work on the system, what they recorded) and the month's totals.
 */
export function AttendanceTab() {
  const [view, setView] = useState<'day' | 'month'>('day');
  const [date, setDate] = useState(todayCairo());
  const [month, setMonth] = useState(todayCairo().slice(0, 7));
  const [open, setOpen] = useState<AttendanceDayRow | null>(null);
  const { data: company } = useCompany();
  const dayQ = useAttendanceDay(date);
  const monthQ = useAttendanceMonth(month, view === 'month');
  const dayRows = (dayQ.data?.rows ?? []).filter((r) => r.user.isActive || r.activeMin > 0).sort((a, b) => b.activeMin - a.activeMin);
  const monthRows = (monthQ.data?.rows ?? []).filter((r) => r.user.isActive || r.totalMin > 0).sort((a, b) => b.totalMin - a.totalMin);

  const dayColumns: Column<AttendanceDayRow>[] = [
    {
      header: 'المستخدم',
      cell: (r) => (
        <div>
          <div className="font-semibold">{r.user.name}</div>
          <div className="text-xs text-muted">{r.user.role}</div>
        </div>
      ),
    },
    { header: 'أول دخول', cell: (r) => <span dir="ltr">{clock(r.firstAt)}</span> },
    { header: 'آخر نشاط', cell: (r) => (r.online ? <Badge tone="success">متصل الآن</Badge> : <span dir="ltr">{clock(r.lastAt)}</span>) },
    { header: 'مدة الحضور', cell: (r) => hm(r.presenceMin) },
    { header: 'العمل الفعلي', cell: (r) => <b>{hm(r.activeMin)}</b> },
    { header: 'العمليات', cell: (r) => r.operations },
    { header: 'اليوم (8 ص – 8 م)', cell: (r) => <DayBar row={r} dayFrom={dayQ.data!.from} /> },
  ];
  const monthColumns: Column<AttendanceMonthRow>[] = [
    {
      header: 'المستخدم',
      cell: (r) => (
        <div>
          <div className="font-semibold">{r.user.name}</div>
          <div className="text-xs text-muted">{r.user.role}</div>
        </div>
      ),
    },
    { header: 'أيام الحضور', cell: (r) => r.days },
    { header: 'إجمالي العمل الفعلي', cell: (r) => <b>{hm(r.totalMin)}</b> },
    { header: 'المتوسط في اليوم', cell: (r) => hm(r.averageMin) },
    { header: 'العمليات', cell: (r) => r.operations },
  ];

  const excel = () => {
    if (!company) return;
    const job =
      view === 'day'
        ? downloadAttendanceExcel(company, `الحضور ${date}`, ['المستخدم', 'الدور', 'أول دخول', 'آخر نشاط', 'مدة الحضور', 'العمل الفعلي', 'العمليات'], dayRows.map((r) => [r.user.name, r.user.role, clock(r.firstAt), r.online ? 'متصل الآن' : clock(r.lastAt), hm(r.presenceMin), hm(r.activeMin), r.operations]))
        : downloadAttendanceExcel(company, `ساعات العمل ${month}`, ['المستخدم', 'الدور', 'أيام الحضور', 'إجمالي العمل الفعلي', 'المتوسط في اليوم', 'العمليات'], monthRows.map((r) => [r.user.name, r.user.role, r.days, hm(r.totalMin), hm(r.averageMin), r.operations]));
    job.catch(toastError);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <FormTabs
          tabs={[
            { key: 'day', label: 'اليوم' },
            { key: 'month', label: 'الشهر' },
          ]}
          active={view}
          onChange={setView}
          layoutId="attendance-view"
        />
        {view === 'day' ? (
          <TextField label="اليوم" type="date" className="w-48" value={date} max={todayCairo()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        ) : (
          <TextField label="الشهر" type="month" className="w-48" value={month} max={todayCairo().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        )}
        <Button variant="ghost" icon={<FileSpreadsheet className="size-4" />} onClick={excel} disabled={!company}>
          تصدير Excel
        </Button>
      </div>
      {view === 'day' ? (
        <DataTable columns={dayColumns} rows={dayQ.data ? dayRows : undefined} rowKey={(r) => r.user.id} loading={dayQ.isLoading} error={dayQ.error} empty="لا يوجد مستخدمون" onRowClick={setOpen} minWidth={900} />
      ) : (
        <DataTable columns={monthColumns} rows={monthQ.data ? monthRows : undefined} rowKey={(r) => r.user.id} loading={monthQ.isLoading} error={monthQ.error} empty="لا يوجد مستخدمون" />
      )}
      <p className="text-xs text-muted">العمل الفعلي: الوقت الذي كانت فيه صفحة السيستم ظاهرة وتحرّك فيه المستخدم خلال آخر 10 دقائق. مدة الحضور: من أول دخول إلى آخر نشاط. الشغل خارج السيستم (تليفون، ورق، مشوار) لا يُحسب.</p>
      <DayDrawer row={open} day={date} onClose={() => setOpen(null)} />
    </div>
  );
}
