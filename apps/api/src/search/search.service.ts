import { seesSpecial } from '../shipments/special-case';
import {
  idsLike,
  idsLikeCode,
  MatchMode,
  nearSearchReady,
  codeLikeness,
  normCode,
  normText,
  westernDigits,
} from '../common/arabic-search';
import { shownInvoiceNo, typedSerial } from '../finance/invoice-number';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser, can } from '../auth/auth-user';
import { Permission } from '../auth/permissions';
import { PrismaService } from '../prisma/prisma.service';
import { shipmentScope } from '../shipments/access-scope';
import { shipmentKind, stageLabel } from '../shipments/stages';

const TAKE = 6;

export type SearchGroup =
  | 'shipments'
  | 'invoices'
  | 'custodies'
  | 'clients'
  | 'clearers'
  | 'suppliers'
  | 'receipts'
  | 'amounts';

export interface SearchHit {
  group: SearchGroup;
  title: string;
  subtitle: string;
  link: string;
  /** found by a near spelling, not as typed */
  approx?: boolean;
  /** the typed number is this record's number exactly */
  exact?: boolean;
}

export interface SearchResult {
  hits: SearchHit[];
  /** nothing found as typed: the nearest names, to search again with one click */
  suggestions: string[];
}

const any = (actor: AuthUser, permissions: Permission[]) =>
  permissions.some((p) => can(actor, p));

/** Who opens a shipment's account (the same as the shipment accounts screen). */
const ACCOUNT_VIEW: Permission[] = [
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.collections.manage',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.client-ledger.view',
];
const CUSTODY_VIEW: Permission[] = [
  'finance.custody.manage',
  'finance.ledgers.view',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
];
/** The transport suppliers' screen. */
const SUPPLIERS_VIEW: Permission[] = [
  'finance.custody.manage',
  'finance.bank.record',
  'finance.journal.view',
  'finance.review',
  'finance.approve',
];
/** Who reads the money operations (the journal). */
const MONEY_VIEW: Permission[] = [
  'finance.journal.view',
  'finance.review',
  'finance.approve',
];

/**
 * How well a found record answers what was typed: 0 its number or name exactly, 1 it
 * starts with it, 2 it holds it, 3 a near spelling. The best first, then the newest.
 */
function rank(values: (string | null | undefined)[], typed: string) {
  let best = 3;
  for (const v of values) {
    if (!v) continue;
    const code = normCode(v);
    const text = normText(v);
    const c = normCode(typed);
    const t = normText(typed);
    if ((c && code === c) || text === t) return 0;
    if ((c && code.startsWith(c)) || text.startsWith(t))
      best = Math.min(best, 1);
    else if ((c && code.includes(c)) || text.includes(t))
      best = Math.min(best, 2);
  }
  return best;
}

const money = (v: Prisma.Decimal | string | number, currency = 'EGP') =>
  `${new Prisma.Decimal(v).toFixed(2)} ${currency === 'USD' ? '$' : 'ج'}`;

const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * The quick search (Ctrl+K). Shipments by any of their numbers (file, ACID, certificate
 * 46, the bills, booking, containers) or their client, clearer or goods; invoices and
 * custodies by number; clients, clearers and transport suppliers by name; a receipt's
 * number; an amount. Letters and digits only are compared in numbers (HL26 0001 =
 * HL26-0001, R٩٠٠١ = R-9001), the Arabic letter forms loosely in names (احمد = أحمد,
 * شركه = شركة). Nothing found as typed: the near spellings, marked, and suggestions.
 * Each user finds what their permissions show them, and nothing else.
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(actor: AuthUser, raw: string): Promise<SearchResult> {
    const q = westernDigits(raw.trim());
    if (q.length < 2) return { hits: [], suggestions: [] };
    const exact = await this.find(actor, q, 'exact');
    if (exact.length) return { hits: exact, suggestions: [] };
    // nothing as typed: a letter or a digit off
    if (!(await nearSearchReady(this.prisma)))
      return { hits: [], suggestions: [] };
    const near = (await this.find(actor, q, 'near')).map((h) => ({
      ...h,
      approx: true,
    }));
    const suggestions = [
      ...new Set(
        near
          .filter((h) => ['clients', 'clearers', 'suppliers'].includes(h.group))
          .map((h) => h.title),
      ),
    ].slice(0, 3);
    return { hits: near, suggestions };
  }

  private async find(
    actor: AuthUser,
    q: string,
    mode: MatchMode,
  ): Promise<SearchHit[]> {
    const hits = await Promise.all([
      this.shipments(actor, q, mode),
      any(actor, ACCOUNT_VIEW)
        ? this.invoices(q, mode, !seesSpecial(actor))
        : [],
      any(actor, CUSTODY_VIEW) ? this.custodies(q, mode) : [],
      can(actor, 'finance.client-ledger.view') ? this.clients(q, mode) : [],
      can(actor, 'finance.ledgers.view') ? this.clearers(q, mode) : [],
      any(actor, SUPPLIERS_VIEW) ? this.suppliers(q, mode) : [],
      mode === 'exact' && any(actor, [...CUSTODY_VIEW, ...ACCOUNT_VIEW])
        ? this.receipts(q)
        : [],
      mode === 'exact' && any(actor, MONEY_VIEW) ? this.amounts(q) : [],
    ]);
    return hits.flat();
  }

  private async shipments(
    actor: AuthUser,
    q: string,
    mode: MatchMode,
  ): Promise<SearchHit[]> {
    if (!any(actor, ['shipments.view.all', 'shipments.view.own'])) return [];
    const db = this.prisma;
    const codes = [
      'file_no',
      'reference_number',
      'certificate_no',
      'hbl_number',
      'mbl_number',
      'booking_no',
    ];
    const [numbers, bills, containers, clients, clearers, employees, texts] =
      await Promise.all([
        idsLikeCode(db, 'shipments', codes, q, 'id', mode),
        idsLikeCode(db, 'bill_numbers', ['number'], q, 'shipment_id', mode),
        idsLikeCode(
          db,
          'shipment_containers',
          ['container_no'],
          q,
          'shipment_id',
          mode,
        ),
        idsLike(db, 'clients', ['name'], q, mode),
        idsLike(db, 'clearers', ['full_name'], q, mode),
        idsLike(db, 'employees', ['full_name'], q, mode),
        idsLike(db, 'shipments', ['commodity', 'vessel_name'], q, mode),
      ]);
    const rows = await db.shipment.findMany({
      where: {
        AND: [
          shipmentScope(actor),
          {
            OR: [
              { id: { in: [...numbers, ...bills, ...containers, ...texts] } },
              { clientId: { in: clients } },
              { clearerId: { in: clearers } },
              { operationEmployeeId: { in: employees } },
            ],
          },
        ],
      },
      select: {
        id: true,
        fileNo: true,
        referenceNumber: true,
        certificateNo: true,
        hblNumber: true,
        mblNumber: true,
        bookingNo: true,
        direction: true,
        mode: true,
        currentStage: true,
        commodity: true,
        createdAt: true,
        client: { select: { name: true } },
        billNumbers: { select: { number: true } },
        containers: { select: { containerNo: true } },
      },
      // the newest first among the equally good
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
    return rows
      .map((s) => {
        const numbersOf = [
          s.fileNo,
          s.referenceNumber,
          s.certificateNo,
          s.hblNumber,
          s.mblNumber,
          s.bookingNo,
          ...s.billNumbers.map((b) => b.number),
          ...s.containers.map((c) => c.containerNo),
        ];
        const r = rank([...numbersOf, s.client.name], q);
        // which of its numbers was found, beside the file number
        const code = normCode(q);
        const others = numbersOf.slice(1).filter((n): n is string => !!n);
        const which =
          code.length < 3
            ? null
            : mode === 'exact'
              ? others.find((n) => normCode(n).includes(code))
              : // a near number: the most alike of them
                others
                  .map((n) => ({ n, l: codeLikeness(normCode(n), code) }))
                  .filter((x) => x.l >= 0.45)
                  .sort((a, b) => b.l - a.l)[0]?.n;
        return {
          r,
          hit: {
            group: 'shipments' as const,
            title: `${s.fileNo} · ${s.client.name}`,
            subtitle: [
              which ? `رقم ${which}` : null,
              s.commodity,
              stageLabel(shipmentKind(s.direction, s.mode), s.currentStage),
            ]
              .filter(Boolean)
              .join(' · '),
            link: `/shipments/${s.id}`,
            ...(r === 0 && code.length >= 4 ? { exact: true } : {}),
          },
        };
      })
      .sort((a, b) => a.r - b.r)
      .slice(0, TAKE)
      .map((x) => x.hit);
  }

  private async invoices(
    q: string,
    mode: MatchMode,
    hideSpecial = false,
  ): Promise<SearchHit[]> {
    const ids = await idsLikeCode(
      this.prisma,
      'invoices',
      ['invoice_no', 'tax_serial'],
      q,
      'id',
      mode,
    );
    if (!ids.length) return [];
    const rows = await this.prisma.invoice.findMany({
      where: {
        id: { in: ids },
        ...(hideSpecial
          ? { shipment: { client: { specialCase: false } } }
          : {}),
      },
      select: {
        invoiceNo: true,
        taxSerial: true,
        etaUuid: true,
        total: true,
        currency: true,
        voidedAt: true,
        shipment: {
          select: {
            id: true,
            fileNo: true,
            client: { select: { name: true } },
          },
        },
      },
      orderBy: { id: 'desc' },
      take: 30,
    });
    return rows
      .map((i) => ({ r: rank([i.invoiceNo, i.taxSerial], q), i }))
      .sort((a, b) => a.r - b.r)
      .slice(0, TAKE)
      .map(({ r, i }) => ({
        group: 'invoices' as const,
        // shown by its tax serial once it has one, its own number beside it
        title: `فاتورة ${shownInvoiceNo(i)}${typedSerial(i) ? ` · ${i.invoiceNo}` : ''}${i.voidedAt ? ' (ملغاة)' : ''}`,
        subtitle: `${i.shipment.fileNo} · ${i.shipment.client.name} · ${money(i.total, i.currency)}`,
        link: `/shipment-accounts/${i.shipment.id}`,
        ...(r === 0 ? { exact: true } : {}),
      }));
  }

  private async custodies(q: string, mode: MatchMode): Promise<SearchHit[]> {
    const ids = await idsLikeCode(
      this.prisma,
      'custodies',
      ['custody_no'],
      q,
      'id',
      mode,
    );
    if (!ids.length) return [];
    const rows = await this.prisma.custody.findMany({
      where: { id: { in: ids } },
      select: {
        custodyNo: true,
        amount: true,
        currency: true,
        shipment: { select: { fileNo: true } },
      },
      orderBy: { id: 'desc' },
      take: TAKE,
    });
    return rows.map((c) => ({
      group: 'custodies',
      title: `عهدة ${c.custodyNo}`,
      subtitle: `${c.shipment?.fileNo ?? ''} · ${money(c.amount, c.currency)}`,
      link: `/custodies?search=${encodeURIComponent(c.custodyNo)}`,
      ...(rank([c.custodyNo], q) === 0 ? { exact: true } : {}),
    }));
  }

  /** A people's or companies' table by name, the best spelled first. */
  private async named<T extends { id: number; name: string }>(
    table: string,
    column: string,
    q: string,
    mode: MatchMode,
    load: (ids: number[]) => Promise<T[]>,
  ) {
    const ids = await idsLike(this.prisma, table, [column], q, mode);
    if (!ids.length) return [];
    const rows = await load(ids.slice(0, 200));
    return rows
      .map((row) => ({ row, r: rank([row.name], q) }))
      .sort((a, b) => a.r - b.r || a.row.name.localeCompare(b.row.name, 'ar'))
      .slice(0, TAKE)
      .map((x) => x.row);
  }

  private async clients(q: string, mode: MatchMode): Promise<SearchHit[]> {
    const rows = await this.named('clients', 'name', q, mode, (ids) =>
      this.prisma.client.findMany({
        where: { deletedAt: null, id: { in: ids } },
        select: {
          id: true,
          name: true,
          _count: { select: { shipments: true } },
        },
      }),
    );
    return rows.map((c) => ({
      group: 'clients',
      title: c.name,
      subtitle: `حساب العميل · ${c._count.shipments} شحنة`,
      link: `/client-ledgers/${c.id}`,
    }));
  }

  private async clearers(q: string, mode: MatchMode): Promise<SearchHit[]> {
    const rows = await this.named('clearers', 'full_name', q, mode, (ids) =>
      this.prisma.clearer
        .findMany({
          where: { id: { in: ids } },
          select: { id: true, fullName: true },
        })
        .then((r) => r.map((c) => ({ id: c.id, name: c.fullName }))),
    );
    return rows.map((c) => ({
      group: 'clearers',
      title: c.name,
      subtitle: 'كشف حساب المستخلص',
      link: `/ledgers/clearers/${c.id}`,
    }));
  }

  private async suppliers(q: string, mode: MatchMode): Promise<SearchHit[]> {
    const rows = await this.named(
      'transport_suppliers',
      'name',
      q,
      mode,
      (ids) =>
        this.prisma.transportSupplier.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
        }),
    );
    return rows.map((s) => ({
      group: 'suppliers',
      title: s.name,
      subtitle: 'كشف حساب مورد النقل',
      link: `/transport-suppliers/${s.id}`,
    }));
  }

  /** A receipt's number: the cash and visa receipts, the permit copies and the transport receipts. */
  private async receipts(q: string): Promise<SearchHit[]> {
    const code = normCode(q);
    if (code.length < 3) return [];
    const like = `%${code}%`;
    const rows = await this.prisma.$queryRaw<
      {
        no: string;
        what: string;
        amount: Prisma.Decimal;
        shipment_id: number;
        file_no: string;
        d: Date;
      }[]
    >`
      SELECT * FROM (
        SELECT i."receipt_no" AS no, 'إيصال نقدي · ' || et."name" AS what, i."amount",
               s."id" AS shipment_id, s."file_no", COALESCE(t."settlement_date", c."issue_date") AS d
          FROM "custody_items" i
          JOIN "expense_types" et ON et."id" = i."expense_type_id"
          LEFT JOIN "custodies" c ON c."id" = i."custody_id"
          LEFT JOIN "clearer_settlements" t ON t."id" = i."settlement_id"
          JOIN "shipments" s ON s."id" = COALESCE(t."shipment_id", c."shipment_id")
         WHERE hl_code(i."receipt_no") LIKE ${like}
        UNION ALL
        SELECT p."reference", 'إيصال فيزا · ' || et."name" || ' · ' || a."name", p."amount" + p."commission",
               s."id", s."file_no", p."payment_date"
          FROM "card_payments" p
          JOIN "expense_types" et ON et."id" = p."expense_type_id"
          JOIN "money_accounts" a ON a."id" = p."account_id"
          JOIN "shipments" s ON s."id" = p."shipment_id"
         WHERE hl_code(p."reference") LIKE ${like}
           AND p."voided_at" IS NULL AND p."approval_status" <> 'CANCELLED'
        UNION ALL
        SELECT n."reference", 'نسخة سماح', n."amount", s."id", s."file_no", n."copy_date"
          FROM "permit_copies" n JOIN "shipments" s ON s."id" = n."shipment_id"
         WHERE hl_code(n."reference") LIKE ${like}
        UNION ALL
        SELECT ci."receipt_no", 'إيصال نقل · ' || sp."name", ci."quantity" * ci."unit_price",
               s."id", s."file_no", tc."invoice_date"
          FROM "transport_claim_items" ci
          JOIN "transport_claims" tc ON tc."id" = ci."claim_id"
          JOIN "transport_suppliers" sp ON sp."id" = tc."supplier_id"
          JOIN "shipments" s ON s."id" = tc."shipment_id"
         WHERE hl_code(ci."receipt_no") LIKE ${like}
      ) x ORDER BY (hl_code(x.no) = ${code}) DESC, x.d DESC NULLS LAST LIMIT ${TAKE}`;
    return rows.map((r) => ({
      group: 'receipts',
      title: `إيصال ${r.no} · ${money(r.amount)}`,
      subtitle: `${r.what} · ملف ${r.file_no}${r.d ? ` · ${day(r.d)}` : ''}`,
      link: `/shipment-accounts/${r.shipment_id}`,
      ...(normCode(r.no) === code ? { exact: true } : {}),
    }));
  }

  /** An amount typed alone (1450, ١٬٤٥٠, 1,450.50): the money operations of that amount. */
  private async amounts(q: string): Promise<SearchHit[]> {
    const plain = q.replace(/[,٬\s]/g, '').replace('٫', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(plain)) return [];
    const value = new Prisma.Decimal(plain);
    if (value.lte(0)) return [];
    const rows = await this.prisma.$queryRaw<
      {
        what: string;
        amount: Prisma.Decimal;
        currency: string;
        d: Date;
        shipment_id: number | null;
        file_no: string | null;
      }[]
    >`
      SELECT * FROM (
        SELECT 'إيصال فيزا ' || COALESCE(p."reference", '') AS what, p."amount" + p."commission" AS amount,
               'EGP' AS currency, p."payment_date" AS d, s."id" AS shipment_id, s."file_no"
          FROM "card_payments" p JOIN "shipments" s ON s."id" = p."shipment_id"
         WHERE (p."amount" = ${value} OR p."amount" + p."commission" = ${value})
           AND p."voided_at" IS NULL AND p."approval_status" <> 'CANCELLED'
        UNION ALL
        SELECT 'مصروف عمومي · ' || et."name", e."amount", e."currency"::text, e."expense_date", NULL, NULL
          FROM "general_expenses" e JOIN "expense_types" et ON et."id" = e."expense_type_id"
         WHERE e."amount" = ${value} AND e."approval_status" <> 'CANCELLED'
        UNION ALL
        SELECT 'عهدة ' || c."custody_no", c."amount", c."currency"::text, c."issue_date", s."id", s."file_no"
          FROM "custodies" c JOIN "shipments" s ON s."id" = c."shipment_id"
         WHERE c."amount" = ${value} AND c."approval_status" <> 'CANCELLED'
        UNION ALL
        SELECT 'تحويل · ' || fa."name" || ' ← ' || ta."name", t."amount", fa."currency"::text, t."transfer_date", NULL, NULL
          FROM "transfers" t
          JOIN "money_accounts" fa ON fa."id" = t."from_account_id"
          JOIN "money_accounts" ta ON ta."id" = t."to_account_id"
         WHERE t."amount" = ${value} AND t."approval_status" <> 'CANCELLED'
        UNION ALL
        SELECT 'تحصيل · ' || k."name", l."amount", l."currency"::text, l."collection_date", s."id", s."file_no"
          FROM "collections" l
          JOIN "clients" k ON k."id" = l."client_id"
          LEFT JOIN "shipments" s ON s."id" = l."shipment_id"
         WHERE l."amount" = ${value} AND l."approval_status" <> 'CANCELLED'
        UNION ALL
        SELECT 'صرف لمورد النقل · ' || sp."name", p."amount", 'EGP', p."payment_date", NULL, NULL
          FROM "transport_payments" p JOIN "transport_suppliers" sp ON sp."id" = p."supplier_id"
         WHERE p."amount" = ${value} AND p."approval_status" <> 'CANCELLED'
      ) x ORDER BY x.d DESC LIMIT ${TAKE}`;
    return rows.map((r) => ({
      group: 'amounts',
      title: `${money(r.amount, r.currency)} · ${r.what}`,
      subtitle: `${r.file_no ? `ملف ${r.file_no} · ` : ''}${day(r.d)}`,
      // the shipment's account, or the day it is on in the journal
      link: r.shipment_id
        ? `/shipment-accounts/${r.shipment_id}`
        : `/journal?tab=archive&day=${day(r.d)}`,
    }));
  }
}
