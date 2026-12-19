import { Prisma } from '@prisma/client';
import {
  idsLike,
  idsLikeCode,
  MatchMode,
  normCode,
  westernDigits,
} from '../common/arabic-search';
import type { PrismaService, Tx } from '../prisma/prisma.service';

/** A shipment's numbers, searched by their letters and digits. */
const SHIPMENT_CODES = [
  'file_no',
  'reference_number',
  'certificate_no',
  'hbl_number',
  'mbl_number',
  'booking_no',
];

/**
 * A shipment by what is typed, the same in every list: any of its numbers (file, ACID,
 * certificate 46, the bills, the booking, a container), letters and digits only
 * compared; its client, clearer, operation employee, goods or vessel by name (the
 * Arabic letter forms loose); a short number is also its packages count. With
 * `invoices`, an invoice of it by its number or tax serial. «near» finds the near
 * spellings (a letter or a digit or two off), for when the exact search found nothing.
 */
export async function shipmentSearch(
  db: PrismaService | Tx,
  text: string,
  mode: MatchMode = 'exact',
  options: { invoices?: boolean } = {},
): Promise<Prisma.ShipmentWhereInput> {
  const search = text.trim();
  const code = normCode(search);
  const digits = westernDigits(search).trim();
  const packages =
    mode === 'exact' && /^\d{1,5}$/.test(digits) ? Number(digits) : null;
  const [
    numbers,
    bills,
    containers,
    invoices,
    clients,
    clearers,
    employees,
    texts,
  ] = await Promise.all([
    // the file numbers run in sequence: a near one is another file, not a typo
    idsLikeCode(
      db,
      'shipments',
      mode === 'near'
        ? SHIPMENT_CODES.filter((c) => c !== 'file_no')
        : SHIPMENT_CODES,
      search,
      'id',
      mode,
    ),
    idsLikeCode(db, 'bill_numbers', ['number'], search, 'shipment_id', mode),
    idsLikeCode(
      db,
      'shipment_containers',
      ['container_no'],
      search,
      'shipment_id',
      mode,
    ),
    options.invoices
      ? idsLikeCode(
          db,
          'invoices',
          ['invoice_no', 'tax_serial'],
          search,
          'shipment_id',
          mode,
        )
      : [],
    idsLike(db, 'clients', ['name'], search, mode),
    idsLike(db, 'clearers', ['full_name'], search, mode),
    idsLike(db, 'employees', ['full_name'], search, mode),
    idsLike(
      db,
      'shipments',
      ['commodity', 'vessel_name', 'inspection_note'],
      search,
      mode,
    ),
  ]);
  return {
    OR: [
      {
        id: {
          in: [
            ...(code ? [...numbers, ...bills, ...containers, ...invoices] : []),
            ...texts,
          ],
        },
      },
      { clientId: { in: clients } },
      { clearerId: { in: clearers } },
      { operationEmployeeId: { in: employees } },
      ...(packages !== null ? [{ packagesCount: packages }] : []),
    ],
  };
}
