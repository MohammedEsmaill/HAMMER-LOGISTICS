import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { Badge } from '@/components/ui/misc';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { money } from './api';
import { dueTone, sideOf } from './settlement-api';

type State = 'NOT_YET' | 'OPEN' | 'REVIEW' | 'CLOSED' | 'COPY';
interface ShipmentState {
  shipmentId: number;
  state: State;
  openCustodies: string;
  difference: string | null;
}
interface MyShipment {
  shipment: { id: number; fileNo: string };
  custodies: { id: number; custodyNo: string; amount: string; issueDate: string; status: 'OPEN' | 'SETTLED' }[];
  settlement:
    | { state: 'NOT_YET' | 'OPEN' | 'REVIEW' }
    | {
        state: 'CLOSED';
        settlementNo: string;
        settlementDate: string;
        fee: string;
        cashTotal: string;
        custodyTotal: string;
        difference: string;
        items: { id: number; item: string; receiptNo: string | null; amount: string }[];
      };
  copies: ({ id: number; reference: string | null; copyDate: string } & ({ approved: true; amount: string; tip: string } | { approved: false }))[];
  cards: { id: number; date: string; item: string; reference: string | null; amount: string }[];
}

/** A clearer's own account (his login only). */
export function useIsClearer() {
  const { can, user } = useAuth();
  return user?.accountType === 'CLEARER' && can('finance.ledger.own');
}

export const useMyShipmentStates = (enabled: boolean) =>
  useQuery({
    queryKey: ['finance', 'my-shipments'],
    queryFn: () => api.get<ShipmentState[]>('/finance/ledgers/me/shipments'),
    enabled,
  });

/** The «التصفية» column on his shipments list. */
export function SettlementState({ s }: { s?: ShipmentState }) {
  if (!s || s.state === 'NOT_YET') return <Badge tone="muted">لم تبدأ</Badge>;
  if (s.state === 'OPEN') return <Badge tone="gold">{`مفتوحة · عهدة ${money(s.openCustodies, 'EGP')}`}</Badge>;
  if (s.state === 'REVIEW') return <Badge tone="info">أُغلقت · قيد المراجعة</Badge>;
  if (s.state === 'COPY') return <Badge tone="muted">نسخة سماح</Badge>;
  return <Badge tone={Number(s.difference) >= 0 ? 'success' : 'danger'}>{`أُغلقت · ${money(s.difference!, 'EGP')}`}</Badge>;
}

const Line = ({ label, value, tone = '', side }: { label: string; value: string; tone?: string; side?: string }) => (
  <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-line py-2 text-sm">
    <span>{label}</span>
    <span className="whitespace-nowrap">
      <b dir="ltr" className={tone}>
        {value}
      </b>
      {side && <span className="ms-1 text-xs text-muted">{side}</span>}
    </span>
  </div>
);

/** «حسابي على الشحنة»: his settlement once approved, his custodies, copies and card receipts. */
export function MyShipmentAccount({ shipmentId }: { shipmentId: number }) {
  const { data, error } = useQuery({
    queryKey: ['finance', 'my-shipment', shipmentId],
    queryFn: () => api.get<MyShipment>(`/finance/ledgers/me/shipments/${shipmentId}`),
  });
  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="h-40 rounded-2xl shimmer" />;
  const t = data.settlement;
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-gold">تصفية العهدة {t.state === 'CLOSED' && <span dir="ltr">{t.settlementNo}</span>}</h3>
          {t.state === 'CLOSED' ? (
            <Badge tone="success">{`اعتُمدت · ${formatDate(t.settlementDate)}`}</Badge>
          ) : t.state === 'REVIEW' ? (
            <Badge tone="info">أُغلقت · قيد المراجعة</Badge>
          ) : t.state === 'OPEN' ? (
            <Badge tone="gold">مفتوحة</Badge>
          ) : (
            <Badge tone="muted">لم تبدأ</Badge>
          )}
        </div>
        {t.state === 'REVIEW' && <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted">أُغلقت التصفية وهي قيد المراجعة. ستظهر تفاصيلها هنا فور اعتمادها.</p>}
        {t.state === 'CLOSED' && (
          <Table
            head={['إيصالات نقدي', 'الإيصال', 'المبلغ']}
            rows={t.items.map((i) => [i.item, i.receiptNo ?? 'بدون رقم', money(i.amount, 'EGP')])}
            empty="لا يوجد"
          />
        )}
        <Table
          head={['العهد', 'التاريخ', 'المبلغ']}
          rows={data.custodies.map((c) => [c.custodyNo, formatDate(c.issueDate), money(c.amount, 'EGP')])}
          empty={t.state === 'CLOSED' ? 'لا يوجد (مدفوعة منك مقدماً)' : 'لا يوجد'}
        />
        {data.cards.length > 0 && (
          <Table
            head={['إيصالات فيزا (للمعلومة)', 'الإيصال', 'المبلغ']}
            rows={data.cards.map((c) => [c.item, c.reference ?? 'بدون رقم', money(c.amount, 'EGP')])}
            empty="لا يوجد"
          />
        )}
      </div>
      <div className="min-w-0">
        {t.state === 'CLOSED' ? (
          <>
            <Line label="الفئة" value={money(t.fee, 'EGP')} />
            <Line label="نقدي" value={money(t.cashTotal, 'EGP')} />
            <Line label="العهد" value={money(t.custodyTotal, 'EGP')} />
            <Line label="الفرق" value={money(t.difference, 'EGP')} tone={dueTone(t.difference)} side={sideOf(t.difference)} />
          </>
        ) : (
          <Line label="العهد على الشحنة" value={money(data.custodies.reduce((s, c) => s + Number(c.amount), 0), 'EGP')} />
        )}
        {data.copies.map((c) =>
          c.approved ? (
            <Line key={c.id} label={`نسخة سماح ${c.reference ?? ''} (${money(c.amount, 'EGP')} + إكرامية ${money(c.tip, 'EGP')})`} value={money(Number(c.amount) + Number(c.tip), 'EGP')} tone="text-success" />
          ) : (
            <Line key={c.id} label={`نسخة سماح ${c.reference ?? ''}`} value="قيد المراجعة" />
          ),
        )}
        <p className="mt-3 text-xs text-muted">لا تؤثر إيصالات الفيزا على مستحقاتك.</p>
      </div>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: string[][]; empty: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-surface-2 text-xs text-muted">
            {head.map((h) => (
              <th key={h} className="px-3 py-2 text-start font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={head.length} className="px-3 py-2 text-muted">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                {r.map((c, j) => (
                  <td key={j} className="px-3 py-2" dir={j === r.length - 1 ? 'ltr' : undefined}>
                    {c}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
