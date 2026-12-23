import { money } from './api';
import type { Currency } from './api';

/** What a payment cost: its amount, with the bank's charges when they are the client's. */
export function withClientCharges(amount: number | string, charges: number | string | null | undefined, onClient: boolean | null | undefined): number {
  return Number(amount) + (onClient && Number(charges) > 0 ? Number(charges) : 0);
}

/**
 * The amount as paid and, under it, how it is made up: «2,100.00 + عمولة بنك 15.00» (gold,
 * the client's charges, counted in) or «+ عمولة بنك 35.00 على الشركة» (grey, not counted).
 */
export function ChargesBreakdown({
  amount,
  charges,
  onClient,
  currency,
  paid = false,
  label = 'عمولة بنك',
  className = '',
}: {
  /** the amount without the charges */
  amount: number | string;
  charges: number | string | null | undefined;
  /** the client's (counted in the amount), the company's, or neither said (null) */
  onClient: boolean | null | undefined;
  currency?: Currency;
  /** the amount shown is what left the account: the charges always in, whoever's they are */
  paid?: boolean;
  /** what the charges are: the bank's (by default), or a visa card's commission */
  label?: string;
  className?: string;
}) {
  if (!(Number(charges) > 0)) return null;
  if (paid)
    return (
      <div className={`text-xs font-semibold whitespace-nowrap ${onClient === false ? 'text-muted' : 'text-gold'} ${className}`}>
        <bdi dir="ltr">{money(amount, currency)}</bdi> + {label} <bdi dir="ltr">{money(charges, currency)}</bdi>
        {onClient === false && ' (على الشركة)'}
      </div>
    );
  return onClient ? (
    <div className={`text-xs font-semibold whitespace-nowrap text-gold ${className}`}>
      <bdi dir="ltr">{money(amount, currency)}</bdi> + {label} <bdi dir="ltr">{money(charges, currency)}</bdi>
    </div>
  ) : (
    <div className={`text-xs whitespace-nowrap text-muted ${className}`}>
      + {label} <bdi dir="ltr">{money(charges, currency)}</bdi> على الشركة
    </div>
  );
}
