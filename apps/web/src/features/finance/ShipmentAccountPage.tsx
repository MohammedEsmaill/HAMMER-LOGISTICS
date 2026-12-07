import { DocumentDrawers } from './DocumentDrawers';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, FileText, Lock, Pencil, Plus, RotateCcw, Trash2, Unlock, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { toastError, useAction } from '@/lib/mutations';
import { Drawer } from '@/components/ui/Drawer';
import { FormTabs } from '../shipments/FormTabs';
import { ACCOUNT_STATUS, accountApi, accountKeys, PAYMENT_STATUS, useShipmentAccount, type Collection, type DraftLine, type ExcludableSource, type Invoice, type ShipmentAccountView } from './account-api';
import { CollectionDrawer, FinishDrawer, ReopenDrawer } from './AccountActionDrawers';
import { CURRENCIES, financeApi, financeKeys, money, STATUS, type Currency } from './api';
import { ClearanceTab } from './ClearanceTab';
import { ShipmentProfitTab, useShipmentProfit } from './ShipmentProfitTab';
import { useShipment, type Shipment } from '../shipments/api';
import { OverviewTab } from '../shipments/OverviewTab';
import { InspectionsTab } from '../shipments/InspectionsTab';
import { DocumentsTab } from '../shipments/DocumentsTab';
import { SHIPMENT_TYPES, type ShipmentKind } from '../shipments/rules';
import { TransportTab } from '../transport/TransportTab';
import { transportApi } from '../transport/api';

type Tab = 'data' | 'clearance' | 'statement' | 'transport' | 'invoices' | 'profit' | 'documents';

function useApply(shipmentId: number) {
  const queryClient = useQueryClient();
  return async (fn: () => Promise<ShipmentAccountView>) => {
    try {
      const v = await fn();
      queryClient.setQueryData(accountKeys.one(shipmentId), v);
      void queryClient.invalidateQueries({ queryKey: [...financeKeys.all, 'shipment-accounts'] });
      return true;
    } catch (e) {
      toastError(e);
      return false;
    }
  };
}

/** One client statement line: include / exclude, re-word, re-price; the actual amount stays beside it. */
function LineRow({ line, editable, shipmentId, onOpenCard }: { line: DraftLine; editable: boolean; shipmentId: number; onOpenCard: (id: number) => void }) {
  const apply = useApply(shipmentId);
  const [description, setDescription] = useState(line.description);
  const [amount, setAmount] = useState(line.amount);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDescription(line.description);
    setAmount(line.amount);
  }, [line.description, line.amount]);
  const changed = description !== line.description || Number(amount) !== Number(line.amount);
  const run = async (fn: () => Promise<ShipmentAccountView>) => {
    setBusy(true);
    await apply(fn);
    setBusy(false);
  };
  // the transport supplier's بياتات: the client's accountant sets their price
  const queryClient = useQueryClient();
  const transportDemurrage = line.source === 'T_DEMURRAGE';
  const billDemurrage = async (value: number | null) => {
    setBusy(true);
    try {
      await transportApi.setDemurrageBilled(line.id, value);
      await queryClient.invalidateQueries({ queryKey: accountKeys.one(shipmentId) });
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr className={`border-t border-line ${line.excluded ? 'opacity-45' : ''}`}>
      <td className="px-2 py-2">
        {line.source === 'EXTRA' ? (
          <Badge tone="gold">إضافي</Badge>
        ) : (
          // every line goes on the client's account unless the client accountant takes it off
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label="على العميل"
              title="على العميل"
              checked={!line.excluded}
              disabled={!editable || busy}
              onChange={(e) =>
                run(() =>
                  line.source === 'ITEM'
                    ? accountApi.override(line.id, { excluded: !e.target.checked })
                    : accountApi.exclude(shipmentId, { source: line.source as ExcludableSource, id: line.id, excluded: !e.target.checked }),
                )
              }
              className="size-4 accent-[var(--gold)]"
            />
            {line.source === 'PERMIT' ? (
              <Badge tone="muted">نسخة سماح</Badge>
            ) : line.source === 'T_DEMURRAGE' || line.source === 'T_ITEM' ? (
              <Badge tone="muted">نقل</Badge>
            ) : line.source === 'CARD' || line.source === 'CARD_FEE' ? (
              <Badge tone="info">فيزا</Badge>
            ) : null}
          </div>
        )}
      </td>
      <td className="px-2 py-2">
        {editable && !line.excluded ? (
          <input
            dir="ltr"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="h-9 w-full rounded-lg border border-line bg-surface-2 px-2 text-sm outline-none focus:border-gold"
            disabled={line.source !== 'ITEM'}
          />
        ) : (
          <span dir="ltr" className={line.excluded ? 'line-through' : ''}>
            {line.description}
          </span>
        )}
        {line.source === 'ITEM' && (
          <div className="text-xs text-muted">
            {line.expenseType} · {line.custodyNo}
          </div>
        )}
        {(line.source === 'T_DEMURRAGE' || line.source === 'T_ITEM') && <div className="text-xs text-muted">{line.expenseType}</div>}
        {(line.source === 'CARD' || line.source === 'CARD_FEE') && (
          <button type="button" onClick={() => onOpenCard(line.id)} className="text-xs text-muted hover:text-gold hover:underline">
            {line.expenseType} · إيصال فيزا VC-{line.id} (فتح)
          </button>
        )}
      </td>
      <td className="w-32 px-2 py-2">
        {editable && !line.excluded && (line.source === 'ITEM' || transportDemurrage) ? (
          <input
            type="number"
            step="0.01"
            min="0.01"
            dir="ltr"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-9 w-full rounded-lg border border-line bg-surface-2 px-2 text-sm outline-none focus:border-gold"
          />
        ) : (
          <b dir="ltr">{money(line.amount)}</b>
        )}
      </td>
      <td className="px-2 py-2 text-sm text-muted" dir="ltr">
        {line.actualAmount !== undefined && Number(line.actualAmount) !== Number(line.amount) ? money(line.actualAmount) : ''}
      </td>
      <td className="w-0 px-2 py-2 whitespace-nowrap">
        {editable && changed && transportDemurrage && (
          <Button
            className="h-8 px-3 text-xs"
            loading={busy}
            onClick={() => {
              if (!(Number(amount) >= 0) || amount === '') return toastError(new Error('أدخل مبلغاً صحيحاً'));
              void billDemurrage(Number(amount));
            }}
          >
            حفظ
          </Button>
        )}
        {editable && transportDemurrage && line.overridden && !changed && (
          <IconButton label="الإعادة كما في فاتورة المورد" onClick={() => void billDemurrage(null)}>
            <RotateCcw className="size-4" />
          </IconButton>
        )}
        {editable && changed && line.source === 'ITEM' && (
          <Button
            className="h-8 px-3 text-xs"
            loading={busy}
            onClick={() => {
              if (!(Number(amount) > 0)) return toastError(new Error('يجب أن يكون المبلغ أكبر من صفر'));
              void run(() => accountApi.override(line.id, { description: description.trim(), amount: Number(amount) }));
            }}
          >
            حفظ
          </Button>
        )}
        {editable && line.source === 'ITEM' && line.overridden && !line.excluded && !changed && (
          <IconButton label="الإعادة كما في المصروف" onClick={() => run(() => accountApi.override(line.id, { description: null, amount: null }))}>
            <RotateCcw className="size-4" />
          </IconButton>
        )}
        {editable && line.source === 'EXTRA' && (
          <IconButton label="حذف البند" tone="danger" onClick={() => run(() => accountApi.removeExtra(line.id))}>
            <Trash2 className="size-4" />
          </IconButton>
        )}
      </td>
    </tr>
  );
}

/**
 * While the invoices wait: where they stand, and the step of whoever's turn it is. The
 * general auditor reviews; the accounts manager's approval finishes the shipment; a
 * rejection (with a reason) gives the account back to the client accountant.
 */
function InvoiceApprovalBar({ view }: { view: ShipmentAccountView }) {
  const { can, user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const live = view.invoices.filter((i) => !i.voidedAt);
  const first = live[0];
  if (!first) return null;
  const reviewed = first.approvalStatus === 'REVIEWED';
  const step = reviewed
    ? { label: 'إنهاء الشحنة', action: 'approve' as const, permission: 'finance.approve' as const, who: 'مدير الحسابات' }
    : { label: 'مراجعة', action: 'review' as const, permission: 'finance.review' as const, who: 'المراجع العام' };
  const mine = can(step.permission) && first.createdBy.id !== user?.id;
  const refresh = () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: accountKeys.one(view.shipment.id) }), queryClient.invalidateQueries({ queryKey: financeKeys.all })]);
  const act = async (action: 'review' | 'approve' | 'reject') => {
    if (action === 'reject' && reason.trim().length < 3) return;
    setBusy(true);
    try {
      await financeApi.act('INVOICE', first.id, action, first.version, action === 'reject' ? reason.trim() : undefined);
      setRejecting(false);
      setReason('');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
      await refresh();
    }
  };
  const done = (label: string, ok: boolean) => (
    <span className={`flex items-center gap-1.5 ${ok ? '' : 'text-muted'}`}>
      <span className={`size-2.5 rounded-full ${ok ? 'bg-gold' : 'bg-line'}`} />
      {label}
    </span>
  );
  return (
    <section className="space-y-3 rounded-xl border border-warning/40 bg-warning/5 p-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <b>الفواتير قيد الاعتماد ({live.length})</b>
        {done('الإصدار', true)}
        <span className="text-muted">←</span>
        {done('مراجعة المراجع العام', reviewed)}
        <span className="text-muted">←</span>
        {done('إنهاء الشحنة · مدير الحسابات', false)}
        <span className="ms-auto">
          <Badge tone="warning">{mine ? 'قيد الانتظار' : `قيد الانتظار عند ${step.who}`}</Badge>
        </span>
      </div>
      {mine && (
        <div className="flex flex-wrap items-end gap-2">
          {rejecting ? (
            <>
              <TextField label="سبب الرفض" className="min-w-64 flex-1" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
              <Button variant="ghost" onClick={() => setRejecting(false)}>
                إلغاء
              </Button>
              <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => act('reject')}>
                رفض وإرجاع للمحاسب
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" className="text-danger" onClick={() => setRejecting(true)}>
                رفض
              </Button>
              <Button loading={busy} onClick={() => act(step.action)}>
                {step.label}
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function StatementTab({ view, editable }: { view: ShipmentAccountView; editable: boolean }) {
  // a line paid with the visa card opens its payment, with its receipts
  const [cardId, setCardId] = useState<number | null>(null);
  const apply = useApply(view.shipment.id);
  const [adding, setAdding] = useState<Currency | null>(null);
  const [desc, setDesc] = useState('');
  const [amt, setAmt] = useState('');
  return (
    <div className="space-y-6">
      {!editable && view.account.status !== 'OPEN' && (
        <p className="flex items-center gap-2 rounded-xl bg-surface-2 p-3 text-sm text-muted">
          <Lock className="size-4" />
          {view.account.status === 'ISSUED'
            ? 'الكشف مغلق: صدرت الفواتير وهي بانتظار الاعتماد. إذا رُفضت، يُعاد فتح الحساب للتعديل.'
            : 'الكشف مغلق. صدرت منه الفواتير، وأي تعديل يتطلب إعادة فتح الحساب.'}
        </p>
      )}
      {(['EGP', 'USD'] as Currency[]).map((c) => {
        const d = view.draft[c];
        if (!d.lines.length && adding !== c && !editable) return null;
        return (
          <section key={c} className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold text-gold">كشف العميل بال{CURRENCIES[c].label}</h3>
              <div className="text-sm">
                للعميل <b dir="ltr" className="text-gold">{money(d.total, c)}</b>
                <span className="text-muted"> · المصروف الفعلي {money(d.actualTotal, c)}</span>
              </div>
            </div>
            {d.lines.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-surface-2 text-muted">
                    <tr>
                      <th className="w-28 px-2 py-2 text-start font-medium">على العميل</th>
                      <th className="px-2 py-2 text-start font-medium">السطر في الكشف</th>
                      <th className="px-2 py-2 text-start font-medium">المبلغ للعميل</th>
                      <th className="px-2 py-2 text-start font-medium">الفعلي</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {d.lines.map((l) => (
                      <LineRow key={`${l.source}-${l.id}`} line={l} editable={editable} shipmentId={view.shipment.id} onOpenCard={setCardId} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {editable &&
              (adding === c ? (
                <div className="grid items-end gap-2 rounded-xl border border-dashed border-gold/40 p-3 sm:grid-cols-[1fr_9rem_auto_auto]">
                  <TextField label="الوصف" value={desc} onChange={(e) => setDesc(e.target.value)} />
                  <TextField label="المبلغ" type="number" step="0.01" min="0.01" dir="ltr" value={amt} onChange={(e) => setAmt(e.target.value)} />
                  <Button
                    onClick={async () => {
                      if (desc.trim().length < 2 || !(Number(amt) > 0)) return toastError(new Error('أدخل الوصف والمبلغ'));
                      if (await apply(() => accountApi.addExtra(view.shipment.id, { currency: c, description: desc.trim(), amount: Number(amt) }))) {
                        setAdding(null);
                        setDesc('');
                        setAmt('');
                      }
                    }}
                  >
                    إضافة
                  </Button>
                  <Button variant="ghost" onClick={() => setAdding(null)}>
                    إلغاء
                  </Button>
                </div>
              ) : (
                <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setAdding(c)}>
                  بند ليس من العهد ({CURRENCIES[c].label})
                </Button>
              ))}
          </section>
        );
      })}
      <DocumentDrawers open={cardId ? { type: 'CARD', id: cardId } : null} onClose={() => setCardId(null)} />
    </div>
  );
}

/** A VAT invoice's e-invoice serial: shown, and set or changed by the client accountant. */
function TaxSerial({ invoice, onEdit }: { invoice: Invoice; onEdit: () => void }) {
  const { can } = useAuth();
  if (invoice.voidedAt || !(Number(invoice.vatRate) > 0)) return null;
  const mayEdit = can('finance.statement.manage');
  if (invoice.taxSerial)
    return (
      <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-1.5 text-sm">
        <span className="text-muted">سيريال الضرايب:</span>
        <b dir="ltr">{invoice.taxSerial}</b>
        {mayEdit && <IconButton label="تعديل السيريال" onClick={onEdit}><Pencil className="size-3.5" /></IconButton>}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2 rounded-xl border border-warning/50 px-3 py-1.5 text-sm text-warning">
      <AlertTriangle className="size-4" /> بدون سيريال
      {mayEdit && (
        <Button className="h-8 px-3 text-xs" onClick={onEdit}>
          إضافة
        </Button>
      )}
    </span>
  );
}

function TaxSerialDrawer({ invoice, onClose }: { invoice: Invoice | null; onClose: () => void }) {
  const [serial, setSerial] = useState('');
  useEffect(() => {
    if (invoice) setSerial(invoice.taxSerial ?? '');
  }, [invoice]);
  const save = useAction(() => accountApi.setTaxSerial(invoice!.id, serial.trim() || null), {
    success: 'تم حفظ السيريال',
    invalidate: [financeKeys.all],
  });
  return (
    <Drawer
      open={!!invoice}
      onClose={onClose}
      title={invoice ? `سيريال الضرايب · ${invoice.invoiceNo}` : ''}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="serial-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form
        id="serial-form"
        noValidate
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutateAsync(undefined).then(onClose, () => undefined);
        }}
      >
        <TextField label="السيريال الذي سترفع به الفاتورة على منظومة الضرائب" dir="ltr" autoFocus value={serial} onChange={(e) => setSerial(e.target.value)} />
        <p className="text-xs text-muted">لا يتكرر على فاتورتين. ويمكن تعديله بعد الاعتماد أيضاً دون أن تعود الفاتورة للمراجعة. تركه فارغاً يحذفه.</p>
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

function InvoicesTab({ view }: { view: ShipmentAccountView }) {
  const [serialOf, setSerialOf] = useState<Invoice | null>(null);
  if (!view.invoices.length) return <p className="py-6 text-center text-muted">تصدر الفواتير عند إنهاء الحساب.</p>;
  return (
    <div className="space-y-2">
      {view.invoices.map((i) => (
        <div key={i.id} className={`flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 hover:border-gold/50 ${i.voidedAt ? 'opacity-55' : ''}`}>
          <Link to={`/print/invoices/${i.id}`} className="flex min-w-40 flex-1 items-center gap-3">
            <FileText className="size-5 text-gold" />
            <div className="flex-1">
              <div className="font-bold">
                {i.type} <span dir="ltr">{i.invoiceNo}</span>
              </div>
              <div className="text-xs text-muted">
                {formatDate(i.invoiceDate)}
                {Number(i.vatRate) > 0 ? ` · بالضريبة ${Number(i.vatRate)}%` : ' · بدون ضريبة'}
                {i.voidedAt && ` · اتلغت ${formatDate(i.voidedAt)}`}
              </div>
            </div>
          </Link>
          <TaxSerial invoice={i} onEdit={() => setSerialOf(i)} />
          <b dir="ltr">{money(i.total, i.currency)}</b>
          {i.voidedAt ? <Badge tone="danger">ملغية</Badge> : <Badge tone={STATUS[i.approvalStatus].tone}>{i.approvalStatus === 'APPROVED' ? 'APPROVED' : `DRAFT · ${STATUS[i.approvalStatus].label}`}</Badge>}
        </div>
      ))}
      <TaxSerialDrawer invoice={serialOf} onClose={() => setSerialOf(null)} />
    </div>
  );
}

function CollectionsTab({ view, onOpen }: { view: ShipmentAccountView; onOpen: (c: Collection) => void }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {view.totals
          .filter((t) => Number(t.billed) > 0 || Number(t.collected) > 0)
          .map((t) => (
            <div key={t.currency} className="space-y-1 rounded-xl bg-surface-2 p-3 text-sm">
              <div className="font-semibold">{CURRENCIES[t.currency].label}</div>
              <div className="flex justify-between">
                <span className="text-muted">الفواتير</span>
                <span dir="ltr">{money(t.billed, t.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">المُحصَّل</span>
                <span dir="ltr" className="text-success">
                  {money(t.collected, t.currency)}
                </span>
              </div>
              <div className="flex justify-between font-bold">
                <span>المتبقي</span>
                <span dir="ltr" className={Number(t.outstanding) > 0 ? 'text-warning' : ''}>
                  {money(t.outstanding, t.currency)}
                </span>
              </div>
            </div>
          ))}
      </div>
      {view.collections.map((c) => (
        <button key={c.id} type="button" onClick={() => onOpen(c)} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-start hover:border-gold/50">
          <Wallet className="size-5 text-success" />
          <div className="flex-1">
            <div className="font-semibold">
              {c.method === 'CASH' ? 'كاش' : 'تحويل'} · {c.account.name}
            </div>
            <div className="text-xs text-muted">
              {formatDate(c.collectionDate)}
              {c.reference && ` · ${c.reference}`}
              {c.notes && ` · ${c.notes}`}
            </div>
          </div>
          <b dir="ltr">{money(c.amount, c.currency)}</b>
          <Badge tone={STATUS[c.approvalStatus].tone}>{STATUS[c.approvalStatus].label}</Badge>
        </button>
      ))}
      {view.collections.length === 0 && <EmptyState compact text="لا يوجد تحصيل بعد." />}
    </div>
  );
}

/** «النقل»: the trips and the suppliers' invoices (purchase), and the TRUCKING invoice (sale). */
function TransportAccountTab({ view, shipment, billing }: { view: ShipmentAccountView; shipment: Shipment; billing: boolean }) {
  const t = view.trucking;
  const sales = view.invoices.filter((i) => i.type === 'TRUCKING' && !i.voidedAt);
  const importSea = shipment.direction === 'IMPORT' && shipment.mode === 'SEA';
  if (importSea) return <TransportTab shipment={shipment} billing={billing} />;
  if (!sales.length && !t.claims) return <EmptyState compact text="لا يوجد نقل على هذه الشحنة." />;
  return (
    <section className="space-y-2">
      <h3 className="font-bold text-gold">فواتير البيع</h3>
      {sales.map((i) => (
        <Link key={i.id} to={`/print/invoices/${i.id}`} className="flex items-center gap-3 rounded-xl border border-line p-3 hover:border-gold/50">
          <FileText className="size-5 text-gold" />
          <span className="flex-1">
            <bdi>TRUCKING {i.invoiceNo}</bdi> · <bdi>{formatDate(i.invoiceDate)}</bdi>
          </span>
          <b dir="ltr">{money(i.total, i.currency)}</b>
          <Badge tone={STATUS[i.approvalStatus].tone}>{STATUS[i.approvalStatus].label}</Badge>
        </Link>
      ))}
    </section>
  );
}

/** One piece of the shipment's data under its number: a small title, then the value. */
function Chip({ label, children, ltr }: { label: string; children: React.ReactNode; ltr?: boolean }) {
  const empty = children === null || children === undefined || children === '';
  return (
    <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm">
      <span className="text-xs text-muted">{label}</span>
      {empty ? <span className="text-muted">لم تُسجَّل بعد</span> : <b dir={ltr ? 'ltr' : undefined}>{children}</b>}
    </span>
  );
}

const containersText = (c: { HQ40: number; HQ20: number; LCL: number }) =>
  [c.HQ40 && `${c.HQ40} × 40HQ`, c.HQ20 && `${c.HQ20} × 20`, c.LCL && `${c.LCL} LCL`].filter(Boolean).join(' · ');

function Figure({ label, value, tone, onClick }: { label: string; value: string; tone?: string; onClick?: () => void }) {
  const body = (
    <>
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-lg font-bold ${tone ?? ''}`} dir="ltr" style={{ textAlign: 'right' }}>
        {value}
      </div>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="focus-ring rounded-xl border border-line bg-surface-2/60 p-3 text-start transition hover:border-gold/50">
      {body}
    </button>
  ) : (
    <div className="rounded-xl border border-line bg-surface-2/60 p-3">{body}</div>
  );
}

export default function ShipmentAccountPage() {
  const id = Number(useParams().id);
  const { can } = useAuth();
  const { data: view, error, isLoading } = useShipmentAccount(id);
  const { data: shipment } = useShipment(id);
  const seesMoney = can('finance.profit.view');
  const { data: profit } = useShipmentProfit(id, seesMoney);
  const [tab, setTab] = useState<Tab>('clearance');
  const [finishing, setFinishing] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [collection, setCollection] = useState<Collection | null>(null);

  if (isLoading) {
    return (
      <div className="grid h-64 place-items-center text-gold">
        <Spinner className="size-8" />
      </div>
    );
  }
  if (error || !view) return <ErrorBox error={error} />;

  const open = view.account.status === 'OPEN';
  const issued = view.account.status === 'ISSUED';
  const finished = view.account.status === 'FINISHED';
  const editable = open && can('finance.statement.manage');
  const pay = PAYMENT_STATUS[view.account.paymentStatus];
  const status = ACCOUNT_STATUS[view.account.status];
  const canReopen = finished && (view.account.paymentStatus === 'UNPAID' ? can('finance.statement.manage') : can('finance.collections.manage'));
  const owes = view.totals.some((t) => Number(t.outstanding) > 0);
  const egp = view.totals.find((t) => t.currency === 'EGP');
  const egpProfit = profit?.currencies.find((c) => c.currency === 'EGP');
  const kind = SHIPMENT_TYPES[`${view.shipment.direction}_${view.shipment.mode}` as ShipmentKind]?.label;
  const invoices = view.invoices.filter((i) => !i.voidedAt).length;
  // the client's side (statement, invoices, collections): not for the auditor or the treasury manager
  const billing = view.billing !== false;

  const allTabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'data', label: 'بيانات الشحنة' },
    { key: 'documents', label: 'المستندات', count: shipment?.documents.length || undefined },
    { key: 'clearance', label: 'مصاريف التخليص' },
    { key: 'transport', label: 'النقل' },
    { key: 'statement', label: 'كشف العميل' },
    { key: 'invoices', label: 'فواتير العميل', count: invoices || undefined },
    // the CEO, the accounts manager and financial relations
    ...(seesMoney ? [{ key: 'profit' as const, label: 'الربحية' }] : []),
  ];
  const tabs = billing ? allTabs : allTabs.filter((t) => t.key !== 'statement' && t.key !== 'invoices');

  return (
    <div className="space-y-5">
      <Link to="/shipment-accounts" className="inline-flex items-center gap-1 text-sm text-muted hover:text-gold">
        <ArrowRight className="size-4" /> حسابات الشحنات
      </Link>
      <header className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold" dir="ltr">
              {view.shipment.fileNo}
            </h1>
            {kind && <Badge tone={view.shipment.direction === 'IMPORT' ? 'info' : 'muted'}>{kind}</Badge>}
            <Badge tone={view.release.released ? 'success' : 'gold'}>{view.release.stage}</Badge>
          </div>
        </div>
        <Badge tone={status.tone}>{finished ? `${status.label} ${formatDate(view.account.finishedAt)}` : status.label}</Badge>
        {finished && <Badge tone={pay.tone}>{pay.label}</Badge>}
        <Link to={`/shipments/${view.shipment.id}`} className="text-sm text-gold hover:underline">
          ملف الشحنة
        </Link>
        {open && can('finance.statement.manage') && (
          <Button icon={<Lock className="size-4" />} onClick={() => setFinishing(true)}>
            إصدار الفواتير
          </Button>
        )}
        {canReopen && (
          <Button variant="ghost" icon={<Unlock className="size-4" />} onClick={() => setReopening(true)}>
            إعادة فتح
          </Button>
        )}
        {finished && owes && can('finance.collections.manage') && (
          <Link to={`/client-ledgers/${view.shipment.client.id}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-line px-4 hover:border-gold/60 hover:text-gold">
            <Wallet className="size-4" /> تحصيل من حساب العميل
          </Link>
        )}
      </header>

      <div className="-mt-2 flex flex-wrap gap-2">
        <Chip label="العميل">{view.shipment.client.name}</Chip>
        <Chip label="البضاعة">{view.shipment.commodity}</Chip>
        <Chip label="البوليصة" ltr>
          {view.shipment.hblNumber ?? view.shipment.mblNumber}
        </Chip>
        <Chip label="رقم الشهادة" ltr>
          {view.shipment.certificateNo}
        </Chip>
        <Chip label="المستخلص">{view.opening.clearer?.fullName}</Chip>
        {containersText(view.shipment.containers) && <Chip label="الحاويات">{containersText(view.shipment.containers)}</Chip>}
      </div>

      {issued && <InvoiceApprovalBar view={view} />}

      <div className={`grid gap-3 ${seesMoney && billing ? 'sm:grid-cols-5' : 'sm:grid-cols-3'}`}>
        <Figure label="المصروف الفعلي" value={money(egp?.actual ?? 0, 'EGP')} />
        {billing && <Figure label="كشف العميل" value={money(egp?.statement ?? 0, 'EGP')} />}
        {billing && <Figure label="الفواتير" value={money(egp?.billed ?? 0, 'EGP')} />}
        {seesMoney && <Figure label="المحصّل" value={money(egp?.collected ?? 0, 'EGP')} />}
        {seesMoney && (
          <Figure
            label={profit?.status === 'FINAL' ? 'الربح' : 'الربح المتوقع'}
            value={egpProfit ? money(egpProfit.net, 'EGP') : '—'}
            tone={egpProfit && Number(egpProfit.net) < 0 ? 'text-danger' : 'text-success'}
            onClick={() => setTab('profit')}
          />
        )}
      </div>

      <FormTabs tabs={tabs} active={tab} onChange={setTab} layoutId="account-tab" />
      <div className="card p-5">
        {tab === 'data' &&
          (shipment ? (
            <div className="space-y-6">
              <OverviewTab shipment={shipment} readOnly />
              <section className="space-y-3">
                <h3 className="font-semibold text-gold">العروض الرقابية ({shipment.inspections.length})</h3>
                <InspectionsTab shipment={shipment} readOnly />
              </section>
            </div>
          ) : (
            <Spinner className="size-6" />
          ))}
        {tab === 'clearance' && <ClearanceTab view={view} />}
        {tab === 'statement' && <StatementTab view={view} editable={editable} />}
        {tab === 'transport' && (shipment ? <TransportAccountTab view={view} shipment={shipment} billing={billing} /> : <Spinner className="size-6" />)}
        {tab === 'invoices' && (
          <div className="space-y-6">
            <InvoicesTab view={view} />
            {seesMoney && (
              <section className="space-y-3 border-t border-line pt-5">
                <h3 className="font-bold text-gold">التحصيل</h3>
                <CollectionsTab view={view} onOpen={setCollection} />
              </section>
            )}
          </div>
        )}
        {tab === 'profit' && seesMoney && <ShipmentProfitTab shipmentId={id} />}
        {tab === 'documents' && (shipment ? <DocumentsTab shipment={shipment} /> : <Spinner className="size-6" />)}
      </div>

      <FinishDrawer view={view} open={finishing} onClose={() => setFinishing(false)} />
      <ReopenDrawer view={view} open={reopening} onClose={() => setReopening(false)} />
      <CollectionDrawer collection={collection} open={!!collection} onClose={() => setCollection(null)} />
    </div>
  );
}
