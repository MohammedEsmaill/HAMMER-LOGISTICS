import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatDate } from '@/lib/format';
import { money } from './api';
import { dueTone, settlementApi, sideOf, type ClearerCheck } from './settlement-api';

/**
 * Before a clearer's custody: up to three on a shipment, none once it is settled. Another
 * custody on a shipment that has some, or a clearer with 25+ open, is confirmed first.
 * `run(shipmentId, issue)` checks, asks when needed, then calls issue(confirmed).
 */
export function useClearerCustodyConfirm() {
  const [pending, setPending] = useState<{
    check: ClearerCheck;
    issue: () => Promise<unknown>;
  } | null>(null);

  const run = async (shipmentId: number, issue: (confirmed: boolean) => Promise<unknown>): Promise<string | null> => {
    const check = await settlementApi.clearerCheck(shipmentId);
    if (check.settled) return 'تمت تصفية الشحنة: لا يمكن صرف عهدة جديدة عليها';
    if (check.onShipment.length >= check.max) return `الشحنة عليها ${check.onShipment.length} عهد (الحد الأقصى)`;
    if (check.onShipment.length === 0 && check.position.openCount < check.manyOpen) {
      await issue(false);
      return null;
    }
    setPending({ check, issue: () => issue(true) });
    return null;
  };

  const c = pending?.check;
  const dialog = (
    <ConfirmDialog
      open={!!pending}
      title="تأكيد عهدة المستخلص"
      confirmLabel="اصرف العهدة"
      danger={false}
      onConfirm={() => pending!.issue()}
      onClose={() => setPending(null)}
      message={
        c && (
          <div className="space-y-3 text-sm">
            {c.onShipment.length > 0 && (
              <div>
                <div className="mb-1 font-semibold">
                  الشحنة عليها {c.onShipment.length} عهدة من قبل (الحد الأقصى {c.max}):
                </div>
                {c.onShipment.map((o) => (
                  <div key={o.id} className="flex justify-between gap-2">
                    <span>
                      <bdi>{o.custodyNo}</bdi> · <bdi>{formatDate(o.issueDate)}</bdi>
                      {o.prior ? ' · سابقة' : ''}
                    </span>
                    <b dir="ltr">{money(o.amount, 'EGP')}</b>
                  </div>
                ))}
              </div>
            )}
            {c.position.openCount >= c.manyOpen && (
              <div className="flex gap-2 rounded-xl bg-warning/10 p-2 text-warning">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                المستخلص معاه {c.position.openCount} عهدة مفتوحة ({money(c.position.openTotal, 'EGP')})
              </div>
            )}
            <div className="text-muted">
              المستحقات: <b dir="ltr" className={dueTone(c.position.balance)}>{money(c.position.balance, 'EGP')}</b> {sideOf(c.position.balance)}
            </div>
          </div>
        )
      }
    />
  );
  return { run, dialog };
}
