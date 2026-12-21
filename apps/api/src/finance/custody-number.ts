import { InternalServerErrorException } from '@nestjs/common';
import { Tx } from '../prisma/prisma.service';

/** Custody numbers CU26-0001 … CU26-9999; the counter starts again each (Cairo) year. */
export async function nextCustodyNo(
  tx: Tx,
  now = new Date(),
  /** CU: a custody; TL: a transfer to a shipping line; UD: a USD cash-box spend; CD: the customs duties */
  prefix: 'CU' | 'TL' | 'UD' | 'CD' = 'CU',
): Promise<string> {
  const yy = new Intl.DateTimeFormat('en', {
    year: '2-digit',
    timeZone: 'Africa/Cairo',
  }).format(now);
  const [{ value }] = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "sequences" ("key", "value") VALUES (${`${{ CU: 'custody_no', TL: 'transfer_no', UD: 'usd_no', CD: 'duty_no' }[prefix]}:${yy}`}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "sequences"."value" + 1
    RETURNING "value"`;
  if (value > 9999) {
    throw new InternalServerErrorException(
      'تم الوصول إلى آخر رقم عهدة متاح لهذه السنة',
    );
  }
  return `${prefix}${yy}-${String(value).padStart(4, '0')}`;
}
