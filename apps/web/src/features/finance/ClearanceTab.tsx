import { ChargesBreakdown, withClientCharges } from './BankChargesAmount';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { formatDate } from '@/lib/format';
import type { ShipmentAccountView } from './account-api';
import { api } from '@/lib/api-client';
import { financeKeys, money, STATUS } from './api';
import { CardPaymentDrawer } from './CardDrawers';
import { CustodyDrawer, IssueCustodyDrawer, type PickedShipment } from './CustodyDrawers';
import { DUTY_LABEL } from './custody-api';
import { DocumentDrawers } from './DocumentDrawers';
import { SettlementDrawer } from './SettlementDrawer';
import { usePermitCopies } from './permit-api';
import { PermitCopyDrawer, ReleaseTipsDrawer } from './PermitDrawers';
import { dueTone, sideOf, useSettlementForm } from './settlement-api';
import { useDirectClearerCustody } from './account-api';

const HOLDER_LABEL: Record<string, string> = { AGENT: 'عهدة مندوب', BANK_TRANSFER: 'تحويل بنكي', WAY_OUT: 'معاملة دولاري' };

/**
 * «مصاريف التخليص»: the clearer's custody settlement (تصفية العهدة), open from the
 * permit until the accountant closes it: its custodies, the visa receipts (added any
 * time before), the cash receipts and the fee; beside it the shipment's other costs.
 */
export function ClearanceTab({ view }: { view: ShipmentAccountView }) {
  // a clearer's custody given straight here only when the CEO allows it (else «طلب عهدة»)
  const direct = useDirectClearerCustody();
  const { can, canAny } = useAuth();
  const qc = useQueryClient();
  const [unsettling, setUnsettling] = useState(false);
  const id = view.shipment.id;
  const { data: form, error } = useSettlementForm(id);
  const [issuing, setIssuing] = useState(false);
  const [carding, setCarding] = useState(false);
  const [settling, setSettling] = useState(false);
  const [cardId, setCardId] = useState<number | null>(null);
  const [custodyId, setCustodyId] = useState<number | null>(null);
  const [copying, setCopying] = useState(false);
  const [copyId, setCopyId] = useState<number | null>(null);
  const [tipping, setTipping] = useState(false);
  const { data: permits } = usePermitCopies(id);

  if (error) return <ErrorBox error={error} />;
  if (!form) return <div className="h-48 rounded-2xl shimmer" />;

  const saved = form.settlement?.status === 'SAVED' ? form.settlement : null;
  // given back (rejected, or «فك التصفية»): nothing of it counts until saved again
  const returned = form.settlement?.status === 'DRAFT' && !form.settlement.draft ? form.settlement : null;
  const finished = view.account.status !== 'OPEN';
  const clearer = view.opening.clearer;
  const picked: PickedShipment = { id, fileNo: view.shipment.fileNo, client: { name: view.shipment.client.name }, clearer };
  const custodies = form.custodies;
  const cards = form.cardPayments;
  // a settlement given back shows its lines as they were, until saved again
  const lines = saved ?? returned;
  const cash = lines?.items ?? [];
  const fee = lines ? Number(lines.fee) : Number(form.defaultFee.amount);
  const custodyTotal = custodies.filter((c) => c.status === 'OPEN' || (saved && c.settlementId === saved.id)).reduce((t, c) => t + Number(c.amount), 0);
  const cashTotal = cash.reduce((t, i) => t + Number(i.amount), 0);
  const cardTotal = cards.reduce((t, c) => t + Number(c.amount) + Number(c.commission), 0);
  // رسوم مدفوعة: once on the shipment, its own card
  const duty = view.custodies.find((c) => c.holderType === 'CUSTOMS_DUTY' && !c.cancelledAt);
  // what it cost: the client's bank charges with it
  const dutyTotal = duty ? withClientCharges(duty.spentAmount, duty.bankCharges, duty.chargesOnClient) : 0;
  const others = view.custodies.filter((c) => c.holderType !== 'CLEARER' && c.holderType !== 'CUSTOMS_DUTY');
  const othersTotal = others.reduce((t, c) => t + otherCost(c), 0);
  const copies = permits?.items ?? [];
  // إكراميات الصرف are kept with the copies (no copy, the tips only)
  const realCopies = copies.filter((c) => c.kind !== 'TIPS');
  const releaseTips = copies.filter((c) => c.kind === 'TIPS');
  const copiesTotal = copies.reduce((t, c) => t + Number(c.amount) + Number(c.tip), 0);
  const temporary = view.shipment.customsRegime === 'TEMPORARY';

  const mayIssue = direct && !saved && !finished && canAny('finance.custody.manage', 'finance.bank.record');
  // visa receipts are recorded here only, before or after the settlement closes
  const mayCard = !finished && canAny('finance.custody.manage', 'finance.bank.record');
  const maySettle = !finished && canAny('finance.custody.settle', 'finance.approved.edit', 'finance.edit.approved');

  const mayUnsettle = !!saved && !finished && saved.approvalStatus !== 'CANCELLED' && can('finance.settlement.unsettle');

  const state = returned ? (
    <span className="flex items-center gap-2">
      <Badge tone="danger">{returned.approvalStatus === 'REJECTED' ? 'مرفوضة: أُعيدت للمحاسب' : 'مفكوكة: بانتظار المحاسب'}</Badge>
    </span>
  ) : saved ? (
    <span className="flex items-center gap-2">
      <Badge tone="success">مغلقة {formatDate(saved.settlementDate)}</Badge>
      <Badge tone={STATUS[saved.approvalStatus].tone}>{STATUS[saved.approvalStatus].label}</Badge>
    </span>
  ) : view.account.noSettlement ? (
    <Badge tone="muted">بدون تصفية</Badge>
  ) : view.opening.open ? (
    <Badge tone="gold">مفتوحة{view.opening.since ? ` من ${formatDate(view.opening.since)}` : ''}</Badge>
  ) : (
    <Badge tone="muted">تُفتح عند وصول الشحنة إلى «سحب الإذن»</Badge>
  );

  return (
    <div className="@container">
    <div className="grid gap-4 @5xl:grid-cols-[1.45fr_1fr]">
      <section className="min-w-0 space-y-4 rounded-2xl border border-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-gold">
              تصفية العهدة {saved && <span dir="ltr">{saved.settlementNo}</span>}
            </h3>
            <div className="text-xs text-muted">المستخلص: {clearer?.fullName ?? '—'}</div>
          </div>
          {state}
        </div>

        <Part
          title={`العهد (${custodies.length})`}
          badge={custodies.length === 0 && <Badge tone="gold">مدفوعة مقدماً من المستخلص</Badge>}
          action={
            mayIssue && (
              <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setIssuing(true)}>
                صرف عهدة
              </Button>
            )
          }
        >
          {custodies.length === 0 ? null : (
            <Rows
              head={['العهدة', 'التاريخ', 'المبلغ']}
              rows={custodies.map((c) => ({
                key: c.id,
                onClick: () => setCustodyId(c.id),
                cells: [
                  <span key="n">
                    <b dir="ltr">{c.custodyNo}</b> {c.prior && <Badge tone="muted">سابقة</Badge>}
                  </span>,
                  formatDate(c.issueDate),
                  <b key="a" dir="ltr">
                    {money(c.amount, 'EGP')}
                  </b>,
                ],
              }))}
            />
          )}
        </Part>

        <Part
          title={`إيصالات الفيزا (${cards.length})`}
          action={
            mayCard && (
              <Button className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setCarding(true)}>
                إيصال فيزا
              </Button>
            )
          }
        >
          {cards.length === 0 ? (
            <p className="text-sm text-muted">لا يوجد</p>
          ) : (
            <Rows
              head={['التاريخ', 'البند', 'الإيصال', 'الكارت', 'المبلغ', 'العمولة']}
              rows={cards.map((c) => ({
                key: c.id,
                onClick: () => setCardId(c.id),
                cells: [
                  formatDate(c.paymentDate),
                  c.expenseType.name,
                  c.reference ? <span dir="ltr">{c.reference}</span> : <span className="text-muted">بدون رقم</span>,
                  c.account ? (
                    c.account.name
                  ) : (
                    <span key="k" className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-700">
                      debit · {c.debitCard?.clearer?.fullName ?? c.debitCard?.name}
                    </span>
                  ),
                  <b key="a" dir="ltr">
                    {money(c.amount, 'EGP')}
                  </b>,
                  <span key="c" dir="ltr">
                    {money(c.commission, 'EGP')}
                  </span>,
                ],
              }))}
            />
          )}
        </Part>

        <Part title={`إيصالات نقدي (${cash.length})`}>
          {cash.length === 0 ? (
            <p className="text-sm text-muted">لا يوجد</p>
          ) : (
            <Rows
              head={['البند', 'الإيصال', 'المبلغ']}
              rows={cash.map((i) => ({
                key: i.id,
                cells: [
                  i.expenseType.name,
                  i.receiptNo ? <span dir="ltr">{i.receiptNo}</span> : <span className="text-muted">بدون رقم</span>,
                  <b key="a" dir="ltr">
                    {money(i.amount, 'EGP')}
                  </b>,
                ],
              }))}
            />
          )}
        </Part>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Fig label="الفئة" value={money(fee, 'EGP')} />
          <Fig label="نقدي" value={money(cashTotal, 'EGP')} />
          <Fig label="العهد" value={money(custodyTotal, 'EGP')} />
          {saved ? (
            <Fig label="الفرق" value={money(saved.difference, 'EGP')} side={sideOf(saved.difference)} tone={dueTone(saved.difference)} />
          ) : (
            <Fig label="المستحقات" value={money(form.position.balance, 'EGP')} side={sideOf(form.position.balance)} tone={dueTone(form.position.balance)} />
          )}
        </div>
        {returned && (
          <p className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm">
            {returned.approvalStatus === 'REJECTED' && returned.rejectionReason ? <>سبب الرفض: {returned.rejectionReason}. </> : null}
            لا تُحتسب التصفية ولا تُغلق عهدها حتى يعدّلها المحاسب ويحفظها من جديد.
          </p>
        )}
        {(maySettle || mayUnsettle) && (
          <div className="flex justify-end gap-2">
            {mayUnsettle && (
              <Button variant="ghost" onClick={() => setUnsettling(true)}>
                فك التصفية
              </Button>
            )}
            {maySettle && (
              <Button variant={saved ? 'ghost' : 'primary'} onClick={() => setSettling(true)}>
                {saved ? 'افتح التصفية' : returned ? 'تعديل التصفية' : 'تصفية العهدة'}
              </Button>
            )}
          </div>
        )}
        {saved && (
          <ConfirmDialog
            open={unsettling}
            title="فك التصفية"
            confirmLabel="فك التصفية"
            message={
              <>
                <div>
                  تصفية <span dir="ltr">{saved.settlementNo}</span>
                </div>
                <p className="mt-2">تعود العهد مفتوحة ويُلغى أثر التصفية على رصيد المستخلص، وتعود إلى المحاسب ليعدّلها ويحفظها من جديد ثم تُراجع.</p>
              </>
            }
            onConfirm={async () => {
              await api.post(`/finance/settlements/${saved.id}/unsettle`, { version: saved.version });
              await qc.invalidateQueries({ queryKey: financeKeys.all });
              toast.success('فُكّت التصفية');
            }}
            onClose={() => setUnsettling(false)}
          />
        )}
      </section>

      <div className="min-w-0 space-y-4">
        {/* نسخ السماح (temporary admission) and إكراميات الصرف (every shipment), one card */}
        <section className="space-y-2 rounded-2xl border border-line p-4">
          <h3 className="font-bold text-gold">{temporary || realCopies.length > 0 ? 'نسخ السماح & إكراميات الصرف' : 'إكراميات الصرف'}</h3>
          {(temporary || realCopies.length > 0) && (
            <>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold">نسخ السماح</h4>
                {mayCard && temporary && (
                  <Button className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setCopying(true)}>
                    نسخة سماح
                  </Button>
                )}
              </div>
              {realCopies.length === 0 ? (
                <p className="text-sm text-muted">لا يوجد.</p>
              ) : (
                <Rows
                  head={['المستخلص', 'الإيصال', 'النسخة', 'الإكرامية']}
                  rows={realCopies.map((c) => ({
                    key: c.id,
                    onClick: () => setCopyId(c.id),
                    cells: [
                      <span key="n">
                        {c.clearer.fullName} {c.approvalStatus !== 'PENDING' && <Badge tone={STATUS[c.approvalStatus].tone}>{STATUS[c.approvalStatus].label}</Badge>}
                      </span>,
                      c.reference ? <span dir="ltr">{c.reference}</span> : <span className="text-muted">بدون رقم</span>,
                      <b key="a" dir="ltr">
                        {money(c.amount, 'EGP')}
                      </b>,
                      <span key="t" dir="ltr">
                        {money(c.tip, 'EGP')}
                      </span>,
                    ],
                  }))}
                />
              )}
            </>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            {(temporary || realCopies.length > 0) ? <h4 className="text-sm font-bold">إكراميات الصرف</h4> : <span />}
            {mayCard && (
              <Button className="h-9 px-3 text-sm" icon={<Plus className="size-4" />} onClick={() => setTipping(true)}>
                إكراميات صرف
              </Button>
            )}
          </div>
          {releaseTips.length === 0 ? (
            <p className="text-sm text-muted">لا يوجد.</p>
          ) : (
            <div className="space-y-2">
              {releaseTips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCopyId(c.id)}
                  className="focus-ring w-full rounded-xl border border-line p-3 text-start text-sm transition-colors hover:border-gold/50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span>
                      {formatDate(c.copyDate)} · {c.clearer.fullName} {c.approvalStatus !== 'PENDING' && <Badge tone={STATUS[c.approvalStatus].tone}>{STATUS[c.approvalStatus].label}</Badge>}
                    </span>
                    <b dir="ltr">{money(c.tip, 'EGP')}</b>
                  </div>
                  <div className="mt-1 text-xs text-muted">{c.tipLines.map((l) => `${l.item.name} ${Number(l.amount)}`).join(' · ')}</div>
                </button>
              ))}
            </div>
          )}
          {(temporary || realCopies.length > 0) && copies.length > 0 && (
            <div className="space-y-1 border-t border-line pt-2 text-sm">
              <Line label="على العميل (النسخ)" value={realCopies.reduce((t, c) => t + Number(c.amount), 0)} />
              <Line label="على الشركة (إكراميات)" value={copies.reduce((t, c) => t + Number(c.tip), 0)} />
            </div>
          )}
        </section>

        <section className="space-y-2 rounded-2xl border border-line p-4">
          <h3 className="font-bold text-gold">{DUTY_LABEL}</h3>
          {!duty ? (
            <p className="text-sm text-muted">لم تُسجَّل بعد. تُسجَّل مرة واحدة من «اليوميات».</p>
          ) : (
            <button
              type="button"
              onClick={() => setCustodyId(duty.id)}
              className="focus-ring w-full rounded-xl border border-line p-3 text-start text-sm transition-colors hover:border-gold/50"
            >
              <div className="flex items-center justify-between gap-3">
                <b dir="ltr">{duty.custodyNo}</b>
                <span className="text-end">
                  <b dir="ltr" className="text-base">
                    {money(dutyTotal, duty.currency)}
                  </b>
                  <ChargesBreakdown amount={duty.spentAmount} charges={duty.bankCharges} onClient={duty.chargesOnClient} currency={duty.currency} />
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                <span>{formatDate(duty.issueDate)}</span>
                <span>
                  رقم السداد <b dir="ltr" className="text-ink">{duty.items[0]?.receiptNo ?? '—'}</b>
                </span>
                <Badge tone="gold">{duty.sourceAccount.name}</Badge>
                {duty.items[0]?.notBillable && <Badge tone="muted">على الشركة</Badge>}
              </div>
            </button>
          )}
        </section>

        <section className="space-y-2 rounded-2xl border border-line p-4">
          <h3 className="font-bold text-gold">مصاريف أخرى على الشحنة</h3>
          {others.length === 0 ? (
            <p className="text-sm text-muted">لا يوجد.</p>
          ) : (
            <div className="space-y-2">
              {others.map((c) => (
                <OtherExpense key={c.id} custody={c} onOpen={() => setCustodyId(c.id)} />
              ))}
              <div className="flex justify-between border-t border-dashed border-line pt-2 text-sm text-muted">
                <span>الإجمالي</span>
                <span className="flex flex-wrap gap-3">
                  {(['EGP', 'USD'] as const)
                    .map((cur) => [cur, others.filter((c) => c.currency === cur).reduce((t, c) => t + otherCost(c), 0)] as const)
                    .filter(([, v]) => v > 0)
                    .map(([cur, v]) => (
                      <b key={cur} className="text-ink">
                        <bdi dir="ltr">{money(v, cur)}</bdi>
                      </b>
                    ))}
                </span>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-2 rounded-2xl border border-line p-4 text-sm">
          <h3 className="font-bold text-gold">إجمالي مصاريف التخليص</h3>
          {duty && <Line label={DUTY_LABEL} value={dutyTotal} />}
          <Line label="فيزا (بالعمولة)" value={cardTotal} />
          <Line label="نقدي من التصفية" value={cashTotal} />
          <Line label="عهد المندوبين والتحويلات" value={othersTotal} />
          {copies.length > 0 && <Line label={temporary || realCopies.length > 0 ? 'نسخ السماح & إكراميات الصرف' : 'إكراميات الصرف'} value={copiesTotal} />}
          <Line label="فئة المستخلص" value={fee} />
          <Line label="الإجمالي" value={dutyTotal + cardTotal + cashTotal + othersTotal + copiesTotal + fee} strong />
        </section>
      </div>

      <IssueCustodyDrawer open={issuing} onClose={() => setIssuing(false)} holder="CLEARER" title="صرف عهدة للمستخلص" forShipment={picked} />
      <CardPaymentDrawer payment={null} open={carding} onClose={() => setCarding(false)} forShipment={picked} />
      <SettlementDrawer shipmentId={settling ? id : null} onClose={() => setSettling(false)} />
      <DocumentDrawers open={cardId ? { type: 'CARD', id: cardId } : null} onClose={() => setCardId(null)} />
      <CustodyDrawer custodyId={custodyId} onClose={() => setCustodyId(null)} />
      <PermitCopyDrawer copy={null} open={copying} onClose={() => setCopying(false)} forShipment={picked} defaultClearerId={permits?.lastClearerId} />
      <ReleaseTipsDrawer tips={null} open={tipping} onClose={() => setTipping(false)} forShipment={picked} defaultClearerId={permits?.lastClearerId} />
      <DocumentDrawers open={copyId ? { type: 'PERMIT_COPY', id: copyId } : null} onClose={() => setCopyId(null)} />
    </div>
    </div>
  );
}

function Fig({ label, value, side, tone = '' }: { label: string; value: string; side?: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="flex items-baseline justify-end gap-1">
        {side && <span className="text-xs text-muted">{side}</span>}
        <b className={`text-lg ${tone}`} dir="ltr">
          {value}
        </b>
      </div>
    </div>
  );
}

function Part({ title, badge, action, children }: { title: string; badge?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-2 border-t border-dashed border-line pt-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <b>{title}</b>
          {badge}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/** What one of «مصاريف أخرى على الشحنة» cost: as spent (or given), the client's bank charges with it. */
function otherCost(c: ShipmentAccountView['custodies'][number]): number {
  return withClientCharges(c.status === 'SETTLED' ? c.spentAmount : c.amount, c.bankCharges, c.chargesOnClient);
}

/** One of «مصاريف أخرى على الشحنة»: its kind and purpose, then to whom, from where and how. */
function OtherExpense({ custody: c, onOpen }: { custody: ShipmentAccountView['custodies'][number]; onOpen: () => void }) {
  const item = c.items[0];
  const agent = c.holderType === 'AGENT';
  return (
    <button type="button" onClick={onOpen} className="focus-ring w-full rounded-xl border border-line bg-surface-2/40 p-3 text-start text-sm transition-colors hover:border-gold/50">
      <div className="flex flex-wrap items-center gap-2">
        <b dir="ltr">{c.custodyNo}</b>
        <Badge tone="info">{HOLDER_LABEL[c.holderType] ?? c.holderType}</Badge>
        {c.purpose && <Badge tone="gold">الغرض: {c.purpose.name}</Badge>}
        {c.cancelledAt ? <Badge tone="muted">ملغاة</Badge> : agent && c.status === 'OPEN' && <Badge tone="muted">مفتوحة</Badge>}
        <span className="ms-auto text-end">
          <b dir="ltr" className="text-base">
            {money(otherCost(c), c.currency)}
          </b>
          <ChargesBreakdown amount={c.status === 'SETTLED' ? c.spentAmount : c.amount} charges={c.bankCharges} onClient={c.chargesOnClient} currency={c.currency} />
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span>{formatDate(c.issueDate)}</span>
        {agent && c.agent && (
          <span>
            المندوب <b className="text-ink">{c.agent.fullName}</b>
          </span>
        )}
        {c.beneficiary && (
          <span>
            إلى <b className="text-ink">{c.beneficiary.name}</b>
          </span>
        )}
        {c.rep && (
          <span>
            بفيزا المندوب <b className="text-ink">{c.rep.name}</b>
          </span>
        )}
        <span>
          من <b className="text-ink">{c.sourceAccount.name}</b>
        </span>
        {c.transferRef && (
          <span>
            {c.paymentMethod === 'CHEQUE' ? 'رقم الشيك' : 'رقم التحويل'}{' '}
            <b dir="ltr" className="text-ink">
              {c.transferRef}
            </b>
          </span>
        )}
        {agent ? (
          c.status === 'OPEN' && <span>لم تُصفَّ بعد</span>
        ) : (
          <>
            {item?.receiptNo && (
              <span>
                إيصال{' '}
                <b dir="ltr" className="text-ink">
                  {item.receiptNo}
                </b>
              </span>
            )}
            {item && <Badge tone={item.notBillable ? 'muted' : 'success'}>{item.notBillable ? 'على الشركة' : 'في كشف العميل'}</Badge>}
          </>
        )}
      </div>
      {c.notes && <p className="mt-1.5 text-xs text-muted">{c.notes}</p>}
    </button>
  );
}

function Rows({ head, rows }: { head: string[]; rows: { key: number; cells: ReactNode[]; onClick?: () => void }[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            {head.map((h) => (
              <th key={h} className="px-3 py-2 text-start font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} onClick={r.onClick} className={`border-b border-line last:border-0 ${r.onClick ? 'cursor-pointer hover:bg-gold/5' : ''}`}>
              {r.cells.map((c, i) => (
                <td key={i} className="px-3 py-2 whitespace-nowrap">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${strong ? 'border-t border-line pt-2 font-bold' : ''}`}>
      <span className={strong ? '' : 'text-muted'}>{label}</span>
      <b dir="ltr" className={strong ? 'text-gold' : ''}>
        {money(value, 'EGP')}
      </b>
    </div>
  );
}
