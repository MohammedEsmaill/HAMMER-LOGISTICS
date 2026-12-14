import { money, type Currency } from './api';

/**
 * What a payment took from the bank: its amount, the bank's charges and the two together.
 * Shown on any operation with charges, to whoever opens it (the auditor before approving).
 */
export function ChargesSummary({
  amount,
  charges,
  currency,
  direction = 'OUT',
}: {
  amount: string | number;
  charges?: string | number | null;
  currency?: Currency;
  /** money that came in: the charges come off it */
  direction?: 'IN' | 'OUT';
}) {
  const fee = Number(charges ?? 0);
  if (!(fee > 0)) return null;
  const incoming = direction === 'IN';
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <div className="rounded-xl bg-surface-2 px-3 py-2">
        <div className="text-xs text-muted">المبلغ</div>
        <b dir="ltr" className="block text-end sm:text-start">
          {money(amount, currency)}
        </b>
      </div>
      <div className="rounded-xl border border-gold/40 bg-gold/10 px-3 py-2">
        <div className="text-xs font-semibold text-gold">🏦 عمولة البنك</div>
        <b dir="ltr" className="block text-end sm:text-start">
          {money(fee, currency)}
        </b>
      </div>
      <div className="rounded-xl px-3 py-2" style={{ background: '#161616', color: '#f1d27a' }}>
        <div className="text-xs">{incoming ? 'الصافي الداخل للبنك' : 'الإجمالي المخصوم من البنك'}</div>
        <b dir="ltr" className="block text-end sm:text-start">
          {money(incoming ? Number(amount) - fee : Number(amount) + fee, currency)}
        </b>
      </div>
    </div>
  );
}
