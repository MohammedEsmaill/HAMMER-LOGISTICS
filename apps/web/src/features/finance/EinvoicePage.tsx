import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ExternalLink, RefreshCw, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { TextField } from '@/components/ui/TextField';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, PageHeader } from '@/components/ui/misc';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { money } from './api';
import { InvoiceDrawer } from './InvoiceDrawer';
import { downloadSigner, localSigner, SignError, signLocally, type LocalToken, type Signed, type ToSign } from './local-signer';

type EtaStatus = 'SUBMITTED' | 'VALID' | 'INVALID' | 'REJECTED' | 'CANCELLED';

interface Row {
  /** an invoice, or a credit/debit note on one (an adjustment made after it was sent) */
  kind: 'INVOICE' | 'NOTE';
  id: number;
  /** a note's invoice, and whether it is a credit (less) or a debit (more) note */
  of: string | null;
  credit: boolean | null;
  type: 'CLEARANCE' | 'TRUCKING';
  invoiceNo: string;
  invoiceDate: string;
  total: string;
  shipment: { id: number; fileNo: string };
  /** the invoice a click opens (a note's: its invoice) */
  invoiceId: number;
  client: string;
  clientId: number;
  factory: string;
  issuer: string | null;
  etaStatus: EtaStatus | null;
  etaSubmittedAt: string | null;
  etaError: string | null;
  url: string | null;
  /** the e-invoice serial: the portal's uuid, written when it is valid */
  taxSerial: string | null;
  /** a valid invoice changed after it was sent: resent within the portal's cancel days, or notes */
  changedAfterSending: { change: string; resendUntil: string; canResend: boolean; why: string | null } | null;
  /** not sent yet, and its date nearly too old for the portal */
  ageWarning: string | null;
  problems: string[];
  ready: boolean;
  unavailable: string | null;
}
interface Overview {
  env: 'preprod' | 'prod';
  version: '1.0' | '0.9';
  /** who signs: the signing service by the server, or the program on the user's computer */
  signing: 'server' | 'browser';
  /** the signing service on the computer the tokens are in */
  signer: { configured: boolean; ok: boolean; companies: { taxNumber: string; found: boolean; subject: string | null; notAfter: string | null; pin?: 'saved' | 'ask' | 'refused' | 'unreadable' }[] };
  counts: { notSent: number; ready: number; submitted: number; refused: number; valid: number };
  invoices: Row[];
}
interface SendResult {
  kind: 'INVOICE' | 'NOTE';
  id: number;
  invoiceNo: string;
  ok: boolean;
  message?: string;
  /** the sending it went in: its request and the portal's answer, as JSON */
  exchangeId?: string;
}

/** Downloads a sending to the portal as it went (request and answer) as a JSON file. */
async function downloadExchange(id: string, invoiceNo: string) {
  const x = await api.get<{ sentAt: string }>(`/finance/einvoice/exchanges/${id}`);
  const url = URL.createObjectURL(new Blob([JSON.stringify(x, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `eta-${invoiceNo}-${x.sentAt.slice(0, 19).replace(/[:T]/g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function JsonButton({ r }: { r: SendResult }) {
  if (!r.exchangeId) return null;
  return (
    <button
      type="button"
      className="ms-2 rounded-md border border-line px-1.5 py-0.5 text-xs font-semibold text-gold hover:bg-surface-2"
      onClick={() => void downloadExchange(r.exchangeId!, r.invoiceNo).catch((e: unknown) => alert(e instanceof Error ? e.message : String(e)))}
    >
      JSON
    </button>
  );
}

const KEY = ['einvoice'];

/**
 * Signs the prepared documents one by one with the program on this computer: those it
 * signed, and those it did not (with why).
 */
async function signHere(docs: ToSign[]): Promise<{ signed: Signed[]; failed: SendResult[] }> {
  const signed: Signed[] = [];
  const failed: SendResult[] = [];
  // a company whose token refused the PIN, or the program not answering: the rest are not tried
  const stopped = new Map<string, string>();
  for (const d of docs) {
    const why = stopped.get(d.taxNumber) ?? stopped.get('*');
    if (why) {
      failed.push({ kind: d.kind, id: d.id, invoiceNo: d.invoiceNo, ok: false, message: why });
      continue;
    }
    try {
      signed.push({ kind: d.kind, id: d.id, hash: d.hash, signature: await signLocally(d.taxNumber, d.data) });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      failed.push({ kind: d.kind, id: d.id, invoiceNo: d.invoiceNo, ok: false, message });
      const code = e instanceof SignError ? e.code : undefined;
      if (code === 'PIN_REFUSED') stopped.set(d.taxNumber, 'لم تُوقَّع: رفض التوكن الرقم السري في فاتورة قبلها، فلم يُجرَّب مرة أخرى');
      if (code === 'NO_ANSWER' || code === 'ORIGIN' || code === 'SWITCHING' || code === 'PROVIDER') stopped.set('*', message);
    }
  }
  return { signed, failed };
}

function TokenBadge({ c }: { c: LocalToken }) {
  return (
    <Badge tone={!c.found || c.pin === 'refused' ? 'danger' : c.pin === 'unreadable' ? 'warning' : 'success'}>
      {c.found ? `توكن ${c.taxNumber} متصل · حتى ${c.notAfter}` : `توكن ${c.taxNumber} غير متصل`}
      {c.pin && PIN_STATE[c.pin] ? ` · ${PIN_STATE[c.pin]}` : ''}
    </Badge>
  );
}
const STATUS: Record<EtaStatus, { label: string; tone: 'gold' | 'success' | 'danger' | 'muted' | 'warning' }> = {
  SUBMITTED: { label: 'مُرسَلة · بانتظار الفحص', tone: 'warning' },
  VALID: { label: 'صحيحة', tone: 'success' },
  INVALID: { label: 'غير صحيحة', tone: 'danger' },
  REJECTED: { label: 'مرفوضة', tone: 'danger' },
  CANCELLED: { label: 'ملغاة', tone: 'muted' },
};
type Filter = 'todo' | 'submitted' | 'refused' | 'valid' | 'all';
/** the token's PIN, as the signing service keeps it */
const PIN_STATE: Record<string, string> = {
  saved: 'الرقم السري محفوظ',
  refused: 'رفض التوكن الرقم السري المحفوظ: شغّل setup.bat',
  unreadable: 'الرقم السري المحفوظ لا يُقرأ بهذا المستخدم: شغّل setup.bat',
};

const FILTERS: { key: Filter; label: string; of: (r: Row) => boolean }[] = [
  { key: 'todo', label: 'لم تُرسَل', of: (r) => !r.etaStatus },
  { key: 'submitted', label: 'بانتظار الفحص', of: (r) => r.etaStatus === 'SUBMITTED' },
  { key: 'refused', label: 'مرفوضة', of: (r) => r.etaStatus === 'REJECTED' || r.etaStatus === 'INVALID' },
  { key: 'valid', label: 'صحيحة', of: (r) => r.etaStatus === 'VALID' },
  { key: 'all', label: 'الكل', of: () => true },
];

/** The approved CLEARANCE and TRUCKING invoices on the tax portal: send them, follow their state. */
export default function EinvoicePage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: KEY, queryFn: () => api.get<Overview>('/finance/einvoice') });
  const [filter, setFilter] = useState<Filter>('todo');
  // picked by key: INVOICE-5, NOTE-3
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [cancelling, setCancelling] = useState<Row | null>(null);
  const [resending, setResending] = useState<Row | null>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [results, setResults] = useState<SendResult[]>([]);
  const rows = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (data?.invoices ?? [])
      .filter(FILTERS.find((f) => f.key === filter)!.of)
      .filter((r) => (!from || r.invoiceDate.slice(0, 10) >= from) && (!to || r.invoiceDate.slice(0, 10) <= to))
      .filter((r) => !words || [r.invoiceNo, r.taxSerial ?? '', r.of ?? '', r.shipment.fileNo, r.factory, r.client, r.issuer ?? ''].some((t) => t.toLowerCase().includes(words)));
  }, [data, filter, search, from, to]);
  const ready = rows.filter((r) => r.ready);

  // the signing program on this computer (when each user signs with his own token)
  const inBrowser = data?.signing === 'browser';
  const local = useQuery({ queryKey: ['local-signer'], queryFn: localSigner, enabled: inBrowser, refetchInterval: 10_000, retry: false });
  const signsHere = inBrowser && !!local.data;
  // the real portal takes only signed documents
  const cannotSend = inBrowser && !signsHere && data?.env === 'prod';

  const send = useAction(
    async (keys: string[]) => {
      const ids = (kind: string) => keys.filter((k) => k.startsWith(`${kind}-`)).map((k) => Number(k.split('-')[1]));
      const chosen = { invoiceIds: ids('INVOICE'), noteIds: ids('NOTE') };
      // signed by the server's service, or unsigned to the test portal
      if (!signsHere) return api.post<SendResult[]>('/finance/einvoice/submit', chosen);
      const prepared = await api.post<{ documents: ToSign[]; refused: SendResult[] }>('/finance/einvoice/prepare', chosen);
      const { signed, failed } = await signHere(prepared.documents);
      const sent = signed.length
        ? await api.post<SendResult[]>('/finance/einvoice/submit', {
            invoiceIds: signed.filter((s) => s.kind === 'INVOICE').map((s) => s.id),
            noteIds: signed.filter((s) => s.kind === 'NOTE').map((s) => s.id),
            signatures: signed,
          })
        : [];
      return [...prepared.refused, ...failed, ...sent];
    },
    { success: 'تم الإرسال إلى منظومة الضرائب' },
  );
  const cancel = useAction(
    (r: Row) => api.post('/finance/einvoice/cancel', { kind: r.kind, id: r.id, reason: reason.trim() }),
    { success: 'أُلغي المستند على منظومة الضرائب' },
  );
  const resend = useAction(
    async (r: Row) => {
      if (!signsHere) return api.post<SendResult>(`/finance/einvoice/invoices/${r.id}/resend`, { reason: reason.trim() });
      // signed first: once cancelled on the portal, it must go again at once
      const prepared = await api.post<{ documents: ToSign[]; refused: SendResult[] }>('/finance/einvoice/prepare', { invoiceIds: [r.id], resend: true });
      if (!prepared.documents.length) throw new Error(prepared.refused[0]?.message ?? 'لا يمكن إعادة إرسالها');
      const { signed, failed } = await signHere(prepared.documents);
      if (!signed.length) throw new Error(failed[0]?.message ?? 'لم تُوقَّع');
      return api.post<SendResult>(`/finance/einvoice/invoices/${r.id}/resend`, { reason: reason.trim(), signatures: signed });
    },
    { success: 'أُلغيت الفاتورة على المنظومة وأُرسلت معدّلة' },
  );
  const refresh = useAction(() => api.post<{ checked: number; changed: number }>('/finance/einvoice/refresh', {}), {
    success: 'تم تحديث حالة الفواتير',
  });
  const after = () => {
    setPicked(new Set());
    void queryClient.invalidateQueries({ queryKey: KEY });
  };
  const keyOf = (r: Row) => `${r.kind}-${r.id}`;
  const toggle = (key: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  // the ready rows on screen: all picked, some, or none
  const pickedReady = ready.filter((r) => picked.has(keyOf(r))).length;
  const columns: Column<Row>[] = [
    {
      header: '',
      headerCell: ready.length ? (
        <input
          type="checkbox"
          aria-label="تحديد كل الجاهز"
          title="تحديد كل الجاهز"
          className="size-4 accent-[var(--gold)]"
          checked={pickedReady === ready.length}
          ref={(el) => {
            if (el) el.indeterminate = pickedReady > 0 && pickedReady < ready.length;
          }}
          onChange={() => setPicked(pickedReady === ready.length ? new Set() : new Set(ready.map(keyOf)))}
        />
      ) : null,
      className: 'w-0',
      cell: (r) =>
        r.ready ? (
          <input type="checkbox" aria-label={`تحديد ${r.invoiceNo}`} className="size-4 accent-[var(--gold)]" checked={picked.has(keyOf(r))} onChange={() => toggle(keyOf(r))} />
        ) : null,
    },
    {
      header: 'الفاتورة',
      cell: (r) =>
        r.kind === 'NOTE' ? (
          <button type="button" onClick={() => setOpened(r.invoiceId)} className="space-y-1 text-start hover:opacity-80">
            <Badge tone={r.credit ? 'info' : 'gold'}>{r.credit ? 'إشعار دائن (خصم)' : 'إشعار مدين (زيادة)'}</Badge>
            <div dir="ltr" className="text-xs whitespace-nowrap text-muted underline-offset-2 hover:underline">
              {r.type} {r.of}
            </div>
          </button>
        ) : (
          <button type="button" dir="ltr" onClick={() => setOpened(r.invoiceId)} className="font-semibold whitespace-nowrap text-gold hover:underline">
            {r.type} {r.invoiceNo}
          </button>
        ),
    },
    { header: 'التاريخ', className: 'whitespace-nowrap', cell: (r) => formatDate(r.invoiceDate) },
    {
      header: 'الشحنة',
      cell: (r) => (
        <Link to={`/shipment-accounts/${r.shipment.id}`} className="whitespace-nowrap text-gold hover:underline" dir="ltr">
          {r.shipment.fileNo}
        </Link>
      ),
    },
    {
      header: 'المصنع',
      cell: (r) => (
        <Link to={`/clients?client=${r.clientId}`} className="hover:text-gold hover:underline" title="فتح بيانات العميل ومصانعه">
          {r.factory}
        </Link>
      ),
    },
    { header: 'تُصدَر باسم', cell: (r) => <span dir="ltr">{r.issuer ?? '—'}</span> },
    { header: 'الإجمالي', className: 'whitespace-nowrap', cell: (r) => <span dir="ltr">{money(r.total, 'EGP')}</span> },
    {
      header: 'سيريال الضرائب',
      cell: (r) =>
        r.taxSerial ? (
          <span dir="ltr" className="font-mono text-xs" title={r.taxSerial}>
            {r.taxSerial.length > 12 ? `${r.taxSerial.slice(0, 6)}…${r.taxSerial.slice(-4)}` : r.taxSerial}
          </span>
        ) : (
          '—'
        ),
    },
    {
      header: 'الحالة',
      cell: (r) => (
        <div className="space-y-1">
          {r.etaStatus ? <Badge tone={STATUS[r.etaStatus].tone}>{STATUS[r.etaStatus].label}</Badge> : <Badge>لم تُرسَل</Badge>}
          {r.etaError && <p className="max-w-md text-xs text-danger">{r.etaError}</p>}
          {r.ageWarning && <p className="max-w-md text-xs font-semibold text-warning">{r.ageWarning}</p>}
          {r.changedAfterSending && (
            <div className="max-w-md space-y-1 text-xs">
              <p className="text-warning">
                عُدِّلت بعد الإرسال ({Number(r.changedAfterSending.change) < 0 ? 'خصم' : 'زيادة'} <span dir="ltr">{money(Math.abs(Number(r.changedAfterSending.change)), 'EGP')}</span>)
              </p>
              {r.changedAfterSending.canResend ? (
                <button
                  className="font-semibold text-gold hover:underline"
                  onClick={() => {
                    setReason('');
                    resend.reset();
                    setResending(r);
                  }}
                >
                  إلغاء وإعادة إرسال · متاح حتى {formatDate(r.changedAfterSending.resendUntil)}
                </button>
              ) : (
                <p className="text-muted">{r.changedAfterSending.why}</p>
              )}
            </div>
          )}
          {!r.etaStatus && r.problems.length > 0 && <p className="max-w-md text-xs text-warning">{r.problems.join('، ')}</p>}
          {r.unavailable && !r.etaStatus && !r.problems.length && <p className="max-w-md text-xs text-muted">{r.unavailable}</p>}
          {r.url && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold hover:underline">
                عرضها على المنظومة <ExternalLink className="size-3" />
              </a>
              <button
                className="text-danger hover:underline"
                onClick={() => {
                  setReason('');
                  cancel.reset();
                  setCancelling(r);
                }}
              >
                إلغاء على المنظومة
              </button>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="الفاتورة الإلكترونية"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" loading={refresh.isPending} onClick={() => refresh.mutateAsync(undefined).then(after, () => undefined)}>
              <RefreshCw className="size-4" /> تحديث الحالة
            </Button>
            <Button
              disabled={!picked.size || cannotSend}
              loading={send.isPending}
              onClick={() =>
                send.mutateAsync([...picked]).then(
                  (r) => {
                    setResults(r);
                    after();
                  },
                  () => undefined,
                )
              }
            >
              <Send className="size-4" /> إرسال المحدَّد ({picked.size})
            </Button>
          </div>
        }
      />
      {data && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={data.env === 'prod' ? 'success' : 'info'}>{data.env === 'prod' ? 'المنظومة الحقيقية' : 'المنظومة التجريبية'}</Badge>
          {inBrowser ? (
            <>
              {signsHere ? (
                <Badge tone="success">برنامج التوقيع على جهازك: متصل · موقَّعة (1.0)</Badge>
              ) : (
                <Badge tone={data.env === 'prod' ? 'danger' : 'warning'}>
                  {data.env === 'prod'
                    ? 'برنامج التوقيع غير متصل على هذا الجهاز: لا يُرسَل بدون توقيع. ركّب التوكن، أو نزّل البرنامج وثبّته'
                    : 'برنامج التوقيع غير متصل على هذا الجهاز: تُرسَل بدون توقيع (0.9) إلى المنظومة التجريبية'}
                </Badge>
              )}
              {local.data?.companies.map((c) => <TokenBadge key={c.taxNumber} c={c} />)}
              <Button variant="ghost" className="h-8 px-3 text-xs" onClick={downloadSigner}>
                <Download className="size-3.5" /> تنزيل برنامج التوقيع
              </Button>
            </>
          ) : (
            <Badge tone={data.version === '1.0' ? 'success' : 'warning'}>{data.version === '1.0' ? 'موقَّعة (1.0)' : 'بدون توقيع (0.9)'}</Badge>
          )}
          {!inBrowser &&
            data.signer.configured &&
            (data.signer.ok ? (
              data.signer.companies.map((c) => <TokenBadge key={c.taxNumber} c={c} />)
            ) : (
              <Badge tone="danger">خدمة التوقيع لا تستجيب: شغّلها من start.bat</Badge>
            ))}
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {FILTERS.map((f) => {
          const n = f.key === 'todo' ? data?.counts.notSent : f.key === 'submitted' ? data?.counts.submitted : f.key === 'refused' ? data?.counts.refused : f.key === 'valid' ? data?.counts.valid : data?.invoices.length;
          return (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-xl border px-3 py-1.5 text-sm ${filter === f.key ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:text-ink'}`}
            >
              {f.label} {n !== undefined && <span className="ms-1 font-semibold">{n}</span>}
            </button>
          );
        })}
        {ready.length > 0 && (
          <button className="ms-auto text-sm text-gold hover:underline" onClick={() => setPicked(new Set(ready.map(keyOf)))}>
            تحديد كل الجاهز ({ready.length})
          </button>
        )}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <TextField label="بحث" placeholder="رقم الفاتورة أو سيريال الضرائب أو الشحنة أو المصنع أو العميل" value={search} onChange={(e) => setSearch(e.target.value)} />
        <TextField label="من تاريخ" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="إلى تاريخ" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {results.some((r) => !r.ok) && (
        <div className="mb-4 space-y-1 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">
          {results
            .filter((r) => !r.ok)
            .map((r) => (
              <p key={`${r.kind}-${r.id}`}>
                <span dir="ltr" className="font-semibold">
                  {r.invoiceNo}
                </span>
                : {r.message}
                <JsonButton r={r} />
              </p>
            ))}
        </div>
      )}
      {results.some((r) => r.ok && r.exchangeId) && (
        <div className="mb-4 space-y-1 rounded-xl border border-success/40 bg-success/10 p-3 text-sm">
          {results
            .filter((r) => r.ok && r.exchangeId)
            .map((r) => (
              <p key={`${r.kind}-${r.id}`}>
                <span dir="ltr" className="font-semibold">
                  {r.invoiceNo}
                </span>
                : أُرسلت، بانتظار فحص المنظومة
                <JsonButton r={r} />
              </p>
            ))}
        </div>
      )}
      {error ? <ErrorBox error={error} /> : null}
      {send.error ? <ErrorBox error={send.error} /> : null}
      {refresh.error ? <ErrorBox error={refresh.error} /> : null}
      <div className="card p-2">
        <DataTable columns={columns} rows={rows} rowKey={keyOf} loading={isLoading} empty="لا توجد فواتير هنا" />
      </div>
      <InvoiceDrawer invoiceId={opened} onClose={() => setOpened(null)} />
      <Drawer
        open={!!resending}
        onClose={() => setResending(null)}
        title={`إلغاء ${resending?.invoiceNo ?? ''} وإعادة إرسالها`}
        subtitle={resending ? `تُلغى الفاتورة على المنظومة، ثم تُرسَل معدّلة بالرقم نفسه وتاريخها الأصلي ${formatDate(resending.invoiceDate)}. يتغير سيريال الضرائب تلقائيًا.` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setResending(null)}>
              تراجع
            </Button>
            <Button
              disabled={reason.trim().length < 3}
              loading={resend.isPending}
              onClick={() =>
                resending &&
                resend.mutateAsync(resending).then(
                  (r) => {
                    setResending(null);
                    setResults([r]);
                    after();
                  },
                  () => undefined,
                )
              }
            >
              إلغاء وإعادة إرسال
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <TextField label="سبب الإلغاء (يظهر على المنظومة)" value={reason} onChange={(e) => setReason(e.target.value)} />
          {resend.error ? <ErrorBox error={resend.error} /> : null}
        </div>
      </Drawer>
      <Drawer
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        title={`إلغاء ${cancelling?.invoiceNo ?? ''} على منظومة الضرائب`}
        subtitle="تسمح المنظومة بالإلغاء خلال أيام قليلة من الإصدار فقط. لا يُلغي هذا الفاتورة في النظام."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelling(null)}>
              تراجع
            </Button>
            <Button
              variant="danger"
              disabled={reason.trim().length < 3}
              loading={cancel.isPending}
              onClick={() =>
                cancelling &&
                cancel.mutateAsync(cancelling).then(
                  () => {
                    setCancelling(null);
                    after();
                  },
                  () => undefined,
                )
              }
            >
              إلغاء على المنظومة
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <TextField label="سبب الإلغاء" value={reason} onChange={(e) => setReason(e.target.value)} />
          {cancel.error ? <ErrorBox error={cancel.error} /> : null}
        </div>
      </Drawer>
    </>
  );
}
