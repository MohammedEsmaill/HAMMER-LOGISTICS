import { Fragment } from 'react';
import { AR } from '@/lib/format';
import type { ReactNode } from 'react';
import type { CompanySettings } from './account-api';
import { CURRENCIES, money, STATUS, type Currency } from './api';
import { JOURNAL_TYPES, journalChargesWords, type JournalRow, type JournalTotals } from './journal-api';
import { chargeOperation, otherCharges, REPORT_KINDS, type AccountsReport, type BalanceRow, type ClientsReport, type ExpensesReport, type JournalReport, type Report } from './report-api';
import { dayTitle } from './journal-api';

const INK = '#141414';
const GOLD = '#a8791f';
const GOLD_SOFT = '#f6efdc';
const LINE = '#d9d2c3';

const day = (d: string) => new Intl.DateTimeFormat(AR, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
const stamp = (d: string) => new Intl.DateTimeFormat(AR, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d));
const num = (v: string | number) => money(v);

function SectionTitle({ n, children }: { n: number; children: ReactNode }) {
  return (
    <h2 className="mt-7 mb-3 flex items-center gap-2 text-[15px] font-bold" style={{ color: INK }}>
      <span className="grid size-6 place-items-center rounded-full text-xs text-white" style={{ background: GOLD }}>
        {n}
      </span>
      {children}
      <span className="h-px flex-1" style={{ background: LINE }} />
    </h2>
  );
}

/** widths: each column's share of the page, so long text wraps in its own column only. */
function Table({
  head,
  children,
  foot,
  widths,
  small,
}: {
  head: ReactNode[];
  children: ReactNode;
  foot?: ReactNode;
  widths?: string[];
  /** many columns: a smaller type, so the description keeps its room */
  small?: boolean;
}) {
  return (
    <table className={`w-full border-collapse ${small ? 'text-[10px]' : 'text-[11.5px]'}`} style={{ color: INK, tableLayout: widths ? 'fixed' : undefined }}>
      {widths && (
        <colgroup>
          {widths.map((w, i) => (
            <col key={i} style={{ width: w }} />
          ))}
        </colgroup>
      )}
      <thead>
        <tr style={{ background: INK, color: '#f1d27a' }}>
          {head.map((h, i) => (
            <th key={i} className={`border px-2 py-1.5 text-start font-bold ${widths ? '' : 'whitespace-nowrap'}`} style={{ borderColor: INK }}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
      {foot && <tfoot>{foot}</tfoot>}
    </table>
  );
}

function Td({
  children,
  ltr,
  strong,
  tone,
  className = '',
  style,
}: {
  children?: ReactNode;
  ltr?: boolean;
  strong?: boolean;
  tone?: 'in' | 'out';
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <td
      className={`border px-1.5 py-1 align-top ${strong ? 'font-bold' : ''} ${className}`}
      dir={ltr ? 'ltr' : undefined}
      style={{ borderColor: LINE, textAlign: ltr ? 'right' : undefined, color: tone === 'in' ? '#15803d' : tone === 'out' ? '#b91c1c' : undefined, ...style }}
    >
      {children}
    </td>
  );
}

function TotalRow({ cells }: { cells: ReactNode[] }) {
  return <tr style={{ background: GOLD_SOFT }}>{cells}</tr>;
}

function Kpis({ totals }: { totals: JournalTotals[] }) {
  if (!totals.length) return <p className="text-sm">لا توجد معاملات في هذه الفترة.</p>;
  return (
    <div className="grid grid-cols-2 gap-3">
      {totals.map((t) => (
        <div key={t.currency} className="rounded-lg border p-3" style={{ borderColor: LINE }}>
          <div className="mb-2 text-xs font-bold" style={{ color: GOLD }}>
            {CURRENCIES[t.currency].label}
          </div>
          <div className="grid grid-cols-4 gap-2 text-[11px]">
            {[
              ['وارد', money(t.in, t.currency), '#15803d'],
              ['منصرف', money(t.out, t.currency), '#b91c1c'],
              ['الصافي', money(Number(t.in) - Number(t.out), t.currency), INK],
              ['عدد المعاملات', String(t.count), INK],
            ].map(([label, value, color]) => (
              <div key={label}>
                <div style={{ color: '#6b6b6b' }}>{label}</div>
                <div className="font-bold" dir="ltr" style={{ textAlign: 'right', color }}>
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function OperationsTable({ rows, totals }: { rows: JournalRow[]; totals: JournalTotals[] }) {
  return (
    <Table
      head={['م', 'التاريخ', 'المرجع', 'النوع', 'جهة الصرف', 'البيان', 'الخزنة / الحساب', 'وارد', 'منصرف', 'الحالة']}
      widths={['4%', '10%', '9%', '9%', '11%', '15%', '11%', '11.5%', '11.5%', '8%']}
      small
      foot={totals.map((t) => (
        <TotalRow
          key={t.currency}
          cells={[
            <Td key="l" />,
            <Td key="t" strong>
              {`الإجمالي (${CURRENCIES[t.currency].label})`}
            </Td>,
            <Td key="e1" />,
            <Td key="e2" />,
            <Td key="e0" />,
            <Td key="e3">{`${t.count} معاملة`}</Td>,
            <Td key="e4" />,
            <Td key="in" ltr strong tone="in">
              {money(t.in, t.currency)}
            </Td>,
            <Td key="out" ltr strong tone="out">
              {money(t.out, t.currency)}
            </Td>,
            <Td key="e5" />,
          ]}
        />
      ))}
    >
      {rows.map((r, i) => (
        <tr key={`${r.type}-${r.id}`} style={{ background: i % 2 ? '#faf8f3' : '#fff', breakInside: 'avoid' }}>
          <Td className="text-center">{i + 1}</Td>
          <Td>{day(r.operationDate)}</Td>
          <Td ltr>
            {r.ref}
          </Td>
          <Td>{JOURNAL_TYPES[r.type].label}</Td>
          <Td strong style={{ minWidth: 80 }}>
            {r.counterparty ?? '—'}
          </Td>
          <Td style={{ minWidth: 170 }}>
            <div>{r.description}</div>
            {Number(r.bankCharges) > 0 && <div style={{ color: GOLD, fontWeight: 700 }}>{journalChargesWords(r)}</div>}
            {r.fileNo && <div style={{ color: GOLD }}>ملف {r.fileNo}</div>}
          </Td>
          <Td>
            {r.flow === 'MOVE'
              ? `${r.fromAccount?.name ?? '—'} ← ${r.toAccount?.name ?? '—'}`
              : r.flow === 'IN'
                ? `إلى ${r.toAccount?.name ?? '—'}`
                : `من ${r.fromAccount?.name ?? '—'}`}
          </Td>
          <Td ltr tone="in">
            {r.flow === 'IN' ? money(r.amount, r.currency) : r.flow === 'MOVE' ? `(${money(r.amount, r.currency)})` : ''}
          </Td>
          <Td ltr tone="out">
            {r.flow === 'OUT' ? money(r.amount, r.currency) : ''}
          </Td>
          <Td>{STATUS[r.approvalStatus].label}</Td>
        </tr>
      ))}
    </Table>
  );
}

/** The cash boxes, banks and cards: opening, in, out, closing; a total per currency. */
function BalancesTable({ rows }: { rows: BalanceRow[] }) {
  const sum = (list: BalanceRow[], k: 'opening' | 'in' | 'out' | 'closing') => list.reduce((s, a) => s + Number(a[k]), 0);
  return (
    <Table head={['الخزنة / الحساب', 'العملة', 'الرصيد الافتتاحي', 'وارد', 'منصرف', 'الرصيد الختامي']} widths={['30%', '10%', '15%', '15%', '15%', '15%']}>
      {(['EGP', 'USD'] as Currency[]).map((c) => {
        const list = rows.filter((r) => r.currency === c);
        if (!list.length) return null;
        return (
          <Fragment key={c}>
            {list.map((a) => (
              <tr key={a.accountId}>
                <Td strong>{a.name}</Td>
                <Td>{CURRENCIES[c].label}</Td>
                <Td ltr>{num(a.opening)}</Td>
                <Td ltr tone="in">
                  {Number(a.in) ? num(a.in) : '—'}
                </Td>
                <Td ltr tone="out">
                  {Number(a.out) ? num(a.out) : '—'}
                </Td>
                <Td ltr strong>
                  {num(a.closing)}
                </Td>
              </tr>
            ))}
            <TotalRow
              cells={[
                <Td key="l" strong>{`إجمالي ${CURRENCIES[c].label}`}</Td>,
                <Td key="c" />,
                <Td key="o" ltr strong>{money(sum(list, 'opening'), c)}</Td>,
                <Td key="i" ltr strong tone="in">{money(sum(list, 'in'), c)}</Td>,
                <Td key="u" ltr strong tone="out">{money(sum(list, 'out'), c)}</Td>,
                <Td key="e" ltr strong>{money(sum(list, 'closing'), c)}</Td>,
              ]}
            />
          </Fragment>
        );
      })}
    </Table>
  );
}

function JournalBody({ report }: { report: JournalReport }) {
  const { periods, by } = report.balances;
  return (
    <>
      <SectionTitle n={1}>أرصدة الخزن والبنوك</SectionTitle>
      {by === 'day' ? (
        <div className="space-y-4">
          {periods.map((p) => (
            <div key={p.from} style={{ breakInside: 'avoid' }}>
              <div className="mb-1 text-[12px] font-bold" style={{ color: GOLD }}>
                {dayTitle(p.from)}
              </div>
              <BalancesTable rows={p.accounts} />
            </div>
          ))}
        </div>
      ) : (
        periods[0] && <BalancesTable rows={periods[0].accounts} />
      )}
      <SectionTitle n={2}>ملخص التقرير</SectionTitle>
      <Kpis totals={report.summary.totals} />
      {report.summary.byType.length > 0 && (
        <div className="mt-3">
          <Table head={['النوع', 'العملة', 'عدد', 'وارد', 'منصرف', 'تحويلات بين الحسابات']} widths={['26%', '10%', '8%', '18%', '18%', '20%']}>
            {report.summary.byType.map((t) => (
              <tr key={`${t.type}-${t.currency}`}>
                <Td strong>{JOURNAL_TYPES[t.type].label}</Td>
                <Td>{CURRENCIES[t.currency].label}</Td>
                <Td>{t.count}</Td>
                <Td ltr tone="in">
                  {Number(t.in) ? money(t.in, t.currency) : '—'}
                </Td>
                <Td ltr tone="out">
                  {Number(t.out) ? money(t.out, t.currency) : '—'}
                </Td>
                <Td ltr>{Number(t.moved) ? money(t.moved, t.currency) : '—'}</Td>
              </tr>
            ))}
          </Table>
        </div>
      )}
      <SectionTitle n={3}>التفاصيل</SectionTitle>
      <OperationsTable rows={report.rows} totals={report.summary.totals} />
      <p className="mt-2 text-[10px]" style={{ color: '#6b6b6b' }}>
        المبالغ بين قوسين تحويلات بين حسابات المكتب، ولا تدخل في الوارد والمنصرف.
      </p>
    </>
  );
}

function ExpensesBody({ report }: { report: ExpensesReport }) {
  // with the bank charges the company bore on its other operations
  const totals = new Map(report.summary.totals.map((t) => [t.currency, Number(t.out) + otherCharges(report, t.currency)]));
  const charges = report.bankCharges ?? { lines: [], totals: [] };
  return (
    <>
      <SectionTitle n={1}>ملخص التقرير بالبنود</SectionTitle>
      <Table head={['البند', 'العملة', 'عدد', 'الإجمالي', 'النسبة']} widths={['44%', '12%', '10%', '22%', '12%']}>
        {[...report.summary.byItem]
          .sort((x, y) => x.currency.localeCompare(y.currency) || Number(y.total) - Number(x.total))
          .map((b) => (
            <tr key={`${b.name}-${b.currency}`}>
              <Td strong>{b.name}</Td>
              <Td>{CURRENCIES[b.currency].label}</Td>
              <Td>{b.count}</Td>
              <Td ltr>{money(b.total, b.currency)}</Td>
              <Td ltr>{totals.get(b.currency) ? `${((Number(b.total) / totals.get(b.currency)!) * 100).toFixed(1)}%` : '—'}</Td>
            </tr>
          ))}
        {charges.totals
          .filter((t) => Number(t.total) > 0)
          .map((t) => (
            <tr key={`charges-${t.currency}`}>
              <Td strong>المصاريف البنكية</Td>
              <Td>{CURRENCIES[t.currency].label}</Td>
              <Td>{charges.lines.filter((l) => l.currency === t.currency).length}</Td>
              <Td ltr strong>
                {money(t.total, t.currency)}
              </Td>
              <Td ltr>{totals.get(t.currency) ? `${((Number(t.total) / totals.get(t.currency)!) * 100).toFixed(1)}%` : '—'}</Td>
            </tr>
          ))}
        {report.summary.totals.map((t) => (
          <TotalRow
            key={t.currency}
            cells={[
              <Td key="l" strong>
                {`الإجمالي (${CURRENCIES[t.currency].label})`}
              </Td>,
              <Td key="c" />,
              <Td key="n" strong>
                {t.count}
              </Td>,
              <Td key="v" ltr strong>
                {money(totals.get(t.currency) ?? t.out, t.currency)}
              </Td>,
              <Td key="p" ltr>
                100%
              </Td>,
            ]}
          />
        ))}
      </Table>
      {report.summary.byItem.length === 0 && <p className="mt-2 text-sm">لا توجد مصاريف في هذه الفترة.</p>}
      <SectionTitle n={2}>المصاريف البنكية</SectionTitle>
      {charges.lines.length ? (
        <Table head={['التاريخ', 'العملية', 'البيان', 'الملف', 'الحساب', 'العمولة']} widths={['12%', '16%', '26%', '14%', '17%', '15%']}>
          {charges.lines.map((l, i) => (
            <tr key={`${l.type}-${l.id}-${i}`} style={{ background: i % 2 ? '#faf8f3' : '#fff', breakInside: 'avoid' }}>
              <Td>{day(l.date)}</Td>
              <Td strong>{chargeOperation(l)}</Td>
              <Td>{l.description ?? ''}</Td>
              <Td ltr>
                {l.fileNo ?? '—'}
              </Td>
              <Td>{l.account ?? '—'}</Td>
              <Td ltr tone="out">
                {money(l.amount, l.currency)}
              </Td>
            </tr>
          ))}
          {charges.totals.map((t) => (
            <TotalRow
              key={t.currency}
              cells={[
                <Td key="l" strong>{`إجمالي المصاريف البنكية (${CURRENCIES[t.currency].label})`}</Td>,
                <Td key="a" />,
                <Td key="b" />,
                <Td key="c" />,
                <Td key="d" />,
                <Td key="v" ltr strong>
                  {money(t.total, t.currency)}
                </Td>,
              ]}
            />
          ))}
        </Table>
      ) : (
        <p className="mt-2 text-sm">لا توجد مصاريف بنكية على الشركة في هذه الفترة.</p>
      )}
      <p className="mt-2 text-[10px]" style={{ color: '#6b6b6b' }}>
        عمولة البنك على كل العمليات المحسوبة على الشركة، ومنها عمولة المصروفات العمومية. أما العمولة المحسوبة على العميل مع الإيصال فلا تدخل هنا.
      </p>
      <SectionTitle n={3}>التفاصيل</SectionTitle>
      <OperationsTable rows={report.rows} totals={report.summary.totals} />
    </>
  );
}

function AccountsBody({ report }: { report: AccountsReport }) {
  const byCurrency = (['EGP', 'USD'] as Currency[])
    .map((c) => ({ c, list: report.summary.accounts.filter((a) => a.account.currency === c) }))
    .filter((g) => g.list.length);
  const sum = (list: AccountsReport['summary']['accounts'], k: 'opening' | 'in' | 'out' | 'closing') => list.reduce((s, a) => s + Number(a[k]), 0);
  return (
    <>
      <SectionTitle n={1}>ملخص التقرير</SectionTitle>
      <Table head={['الخزنة / الحساب', 'العملة', 'رصيد أول المدة', 'وارد', 'منصرف', 'رصيد آخر المدة']} widths={['30%', '10%', '15%', '15%', '15%', '15%']}>
        {byCurrency.map(({ c, list }) => (
          <AccountsGroup key={c} currency={c} list={list} sum={sum} />
        ))}
      </Table>
      <SectionTitle n={2}>التفاصيل</SectionTitle>
      <div className="space-y-5">
        {report.accounts.map((a) => (
          <div key={a.account.id} style={{ breakInside: 'auto' }}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 border-b-2 pb-1" style={{ borderColor: GOLD }}>
              <span className="font-bold">
                {a.account.name}
                {a.account.bankName && (
                  <span className="ms-2 text-[11px] font-normal" style={{ color: '#6b6b6b' }}>
                    {a.account.bankName} · <span dir="ltr">{a.account.accountNumber}</span>
                  </span>
                )}
              </span>
              <span className="text-[11px]">
                رصيد أول المدة: <b dir="ltr">{money(a.opening, a.account.currency)}</b>
              </span>
            </div>
            {a.lines.length === 0 ? (
              <p className="text-[11px]" style={{ color: '#6b6b6b' }}>
                لا توجد حركة في هذه الفترة.
              </p>
            ) : (
              <Table
                head={['التاريخ', 'المرجع', 'جهة الصرف', 'البيان', 'وارد', 'منصرف', 'الرصيد']}
                widths={['11%', '11%', '15%', '23%', '13%', '13%', '14%']}
                foot={
                  <TotalRow
                    cells={[
                      <Td key="l" strong>
                        الإجمالي
                      </Td>,
                      <Td key="e" />,
                      <Td key="p" />,
                      <Td key="n">{`${a.lines.length} حركة`}</Td>,
                      <Td key="i" ltr strong tone="in">
                        {num(a.in)}
                      </Td>,
                      <Td key="o" ltr strong tone="out">
                        {num(a.out)}
                      </Td>,
                      <Td key="b" ltr strong>
                        {money(a.closing, a.account.currency)}
                      </Td>,
                    ]}
                  />
                }
              >
                {a.lines.map((l, i) => (
                  <tr key={l.id} style={{ background: i % 2 ? '#faf8f3' : '#fff', breakInside: 'avoid' }}>
                    <Td>{day(l.date)}</Td>
                    <Td ltr>
                      {l.ref ?? '—'}
                    </Td>
                    <Td strong>{l.counterparty ?? '—'}</Td>
                    <Td>
                      {l.reversal && <b style={{ color: '#b45309' }}>قيد عكسي · </b>}
                      {JOURNAL_TYPES[l.source]?.label}
                      {l.description && <div style={{ color: '#555' }}>{l.description}</div>}
                      {Number(l.bankCharges) > 0 && <div style={{ color: GOLD, fontWeight: 700 }}>منها عمولة البنك {num(l.bankCharges!)}</div>}
                      {l.bankCharge && <div style={{ color: GOLD, fontWeight: 700 }}>عمولة البنك</div>}
                    </Td>
                    <Td ltr tone="in">
                      {l.direction === 'IN' ? num(l.amount) : ''}
                    </Td>
                    <Td ltr tone="out">
                      {l.direction === 'OUT' ? num(l.amount) : ''}
                    </Td>
                    <Td ltr strong>
                      {num(l.balance)}
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function AccountsGroup({
  currency,
  list,
  sum,
}: {
  currency: Currency;
  list: AccountsReport['summary']['accounts'];
  sum: (list: AccountsReport['summary']['accounts'], k: 'opening' | 'in' | 'out' | 'closing') => number;
}) {
  return (
    <>
      {list.map((a) => (
        <tr key={a.account.id}>
          <Td strong>{a.account.name}</Td>
          <Td>{CURRENCIES[currency].label}</Td>
          <Td ltr>{num(a.opening)}</Td>
          <Td ltr tone="in">
            {num(a.in)}
          </Td>
          <Td ltr tone="out">
            {num(a.out)}
          </Td>
          <Td ltr strong>
            {num(a.closing)}
          </Td>
        </tr>
      ))}
      <TotalRow
        cells={[
          <Td key="l" strong>
            {`إجمالي ${CURRENCIES[currency].label}`}
          </Td>,
          <Td key="c" />,
          <Td key="o" ltr strong>
            {money(sum(list, 'opening'), currency)}
          </Td>,
          <Td key="i" ltr strong tone="in">
            {money(sum(list, 'in'), currency)}
          </Td>,
          <Td key="u" ltr strong tone="out">
            {money(sum(list, 'out'), currency)}
          </Td>,
          <Td key="c2" ltr strong>
            {money(sum(list, 'closing'), currency)}
          </Td>,
        ]}
      />
    </>
  );
}

const pct = (m: number | null) => (m === null ? '—' : `${m}%`);
const toneOf = (v: string) => (Number(v) < 0 ? 'out' : 'in');

/** The clients' profit and loss: one client's shipments, or a line per client and the company's. */
function ClientsBody({ report }: { report: ClientsReport }) {
  const one = !!report.client;
  let n = 0;
  return (
    <>
      {one && (
        <div className="mt-3 text-[14px]">
          العميل: <b>{report.client!.name}</b>
        </div>
      )}
      {report.open > 0 && (
        <div className="mt-2 rounded border px-2 py-1 text-[11px]" style={{ borderColor: '#b45309', color: '#b45309' }}>
          شحنات تحت التشغيل: {report.open}
        </div>
      )}
      {report.currencies.map((c) => {
        const label = CURRENCIES[c.currency].label;
        return (
          <Fragment key={c.currency}>
            <SectionTitle n={++n}>{one ? `شحنات العميل — ${label}` : `أرباح العملاء — ${label}`}</SectionTitle>
            {c.totals.shipments === 0 ? (
              <div className="text-[12px]" style={{ color: '#555' }}>
                لا توجد شحنات مُقفلة في الفترة.
              </div>
            ) : one ? (
              <Table
                head={['رقم الملف', 'البوليصة', 'تاريخ الإقفال', 'الحاويات', 'الإيرادات', 'التكاليف', 'مجمل الربح', 'الهامش']}
                widths={['12%', '14%', '11%', '11%', '14%', '14%', '14%', '10%']}
                foot={
                  <TotalRow
                    cells={[
                      <Td key="l" strong>
                        الإجمالي
                      </Td>,
                      <Td key="a" />,
                      <Td key="b" />,
                      <Td key="c" />,
                      <Td key="r" ltr strong>{num(c.totals.revenue)}</Td>,
                      <Td key="k" ltr strong>{num(c.totals.cost)}</Td>,
                      <Td key="n" ltr strong tone={toneOf(c.totals.net)}>{num(c.totals.net)}</Td>,
                      <Td key="m" ltr strong>{pct(c.totals.margin)}</Td>,
                    ]}
                  />
                }
              >
                {c.shipments.map((r) => (
                  <tr key={r.shipmentId} style={{ background: Number(r.net) < 0 ? '#fdf0f0' : undefined }}>
                    <Td ltr>{r.fileNo}</Td>
                    <Td ltr>{r.bl ?? '—'}</Td>
                    <Td>{day(r.finishedAt)}</Td>
                    <Td ltr>{r.containers}</Td>
                    <Td ltr>{num(r.revenue)}</Td>
                    <Td ltr>{num(r.cost)}</Td>
                    <Td ltr strong tone={toneOf(r.net)}>{num(r.net)}</Td>
                    <Td ltr>{pct(r.margin)}</Td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Table
                head={['م', 'العميل', 'الشحنات', 'الإيرادات', 'التكاليف', 'مجمل الربح', 'الهامش', 'نسبة المساهمة']}
                widths={['5%', '23%', '9%', '14%', '14%', '14%', '9%', '12%']}
                foot={
                  <TotalRow
                    cells={[
                      <Td key="i" />,
                      <Td key="l" strong>
                        الإجمالي
                      </Td>,
                      <Td key="s" ltr strong>{c.totals.shipments}</Td>,
                      <Td key="r" ltr strong>{num(c.totals.revenue)}</Td>,
                      <Td key="k" ltr strong>{num(c.totals.cost)}</Td>,
                      <Td key="n" ltr strong tone={toneOf(c.totals.net)}>{num(c.totals.net)}</Td>,
                      <Td key="m" ltr strong>{pct(c.totals.margin)}</Td>,
                      <Td key="p" />,
                    ]}
                  />
                }
              >
                {c.clients.map((r, i) => (
                  <tr key={r.clientId} style={{ background: Number(r.net) < 0 ? '#fdf0f0' : undefined }}>
                    <Td ltr>{i + 1}</Td>
                    <Td strong>{r.name}</Td>
                    <Td ltr>{r.shipments}</Td>
                    <Td ltr>{num(r.revenue)}</Td>
                    <Td ltr>{num(r.cost)}</Td>
                    <Td ltr strong tone={toneOf(r.net)}>{num(r.net)}</Td>
                    <Td ltr>{pct(r.margin)}</Td>
                    <Td ltr>{r.share === null ? '—' : `${r.share}%`}</Td>
                  </tr>
                ))}
              </Table>
            )}
            {c.general && (
              <table className="mt-3 w-[60%] border-collapse text-[12px]" style={{ color: INK, breakInside: 'avoid' }}>
                <tbody>
                  <tr>
                    <Td strong>مجمل الربح</Td>
                    <Td ltr strong tone={toneOf(c.totals.net)}>{num(c.totals.net)}</Td>
                  </tr>
                  {c.general.lines.map((l) => (
                    <tr key={l.code}>
                      <Td>يُخصم: {l.name}</Td>
                      <Td ltr tone="out">{num(l.amount)}</Td>
                    </tr>
                  ))}
                  {c.general.lines.length === 0 && (
                    <tr>
                      <Td>يُخصم: المصروفات العمومية والإدارية</Td>
                      <Td ltr>{num(0)}</Td>
                    </tr>
                  )}
                  <TotalRow
                    cells={[
                      <Td key="l" strong>صافي الربح</Td>,
                      <Td key="v" ltr strong tone={toneOf(c.companyNet ?? '0')}>{num(c.companyNet ?? '0')}</Td>,
                    ]}
                  />
                </tbody>
              </table>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

/**
 * A finance report on the company's letterhead (A4, right to left): the company, the
 * report and its period, the summary, the detail, then the signatures.
 */
export function ReportDocument({
  report,
  company,
  filters,
  generatedBy,
}: {
  report: Report;
  company: CompanySettings;
  filters: string[];
  generatedBy: string;
}) {
  return (
    <div className="report-page mx-auto bg-white px-9 py-8 text-[12px] leading-relaxed" dir="rtl" style={{ width: '210mm', minHeight: '297mm', color: INK }}>
      <header className="flex items-start justify-between gap-6 border-b-4 pb-4" style={{ borderColor: GOLD }}>
        <div className="space-y-0.5">
          <div className="text-[19px] font-extrabold" style={{ color: INK }}>
            {company.name}
          </div>
          <div>{company.address}</div>
          <div>
            الرقم الضريبي: <span dir="ltr">{company.taxNumber}</span> · السجل التجاري: <span dir="ltr">{company.crNumber}</span>
          </div>
          {company.emails.length > 0 && (
            <div dir="ltr" style={{ textAlign: 'right' }}>
              {company.emails.join(' · ')}
            </div>
          )}
        </div>
        <img src="/logo-full.png" alt="" className="h-20 w-auto object-contain" />
      </header>

      <div className="mt-5 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-extrabold" style={{ color: INK }}>
            {report.kind === 'clients' && report.client ? `أرباح وخسائر العميل` : REPORT_KINDS[report.kind].title}
          </h1>
          <div className="mt-1 text-[13px]">
            الفترة: من <b>{day(report.from)}</b> إلى <b>{day(report.to)}</b>
          </div>
        </div>
        <div className="rounded-lg px-3 py-2 text-[11px]" style={{ background: GOLD_SOFT }}>
          <div>
            طلّعه: <b>{generatedBy}</b>
          </div>
          <div>في: {stamp(report.generatedAt)}</div>
        </div>
      </div>
      {filters.length > 0 && <div className="mt-2 text-[11px]" style={{ color: '#555' }}>{filters.join(' · ')}</div>}
      {report.truncated && (
        <div className="mt-2 rounded border px-2 py-1 text-[11px]" style={{ borderColor: '#b45309', color: '#b45309' }}>
          التقرير كبير، وعُرض أول 20,000 سطر فقط. قسّم الفترة لعرض الباقي.
        </div>
      )}

      {report.kind === 'journal' && <JournalBody report={report} />}
      {report.kind === 'expenses' && <ExpensesBody report={report} />}
      {report.kind === 'accounts' && <AccountsBody report={report} />}
      {report.kind === 'clients' && <ClientsBody report={report} />}

      <table className="mt-10 w-full border-collapse text-center text-[12px]" style={{ breakInside: 'avoid' }}>
        <thead>
          <tr>
            {['مراجعة', 'مدير الحسابات', 'الاعتماد'].map((h) => (
              <th key={h} className="w-1/3 border py-1.5 font-bold" style={{ borderColor: INK, background: GOLD_SOFT }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {[0, 1, 2].map((i) => (
              <td key={i} className="h-16 border" style={{ borderColor: INK }} />
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

