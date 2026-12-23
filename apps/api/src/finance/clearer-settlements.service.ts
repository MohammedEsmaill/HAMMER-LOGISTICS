import { assertNotSpecial } from '../shipments/special-case';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can, ownsClient } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { defaultClearerFee, feeContainers } from './clearer-fees.service';
import { claimDocument } from './document-version';
import {
  SaveSettlementDto,
  SettlementCardLineDto,
  SettlementCashLineDto,
} from './dto/settlement.dto';
import { factoryItemPrices } from './factory-prices';
import { LedgerService } from './ledger.service';
import { decimal, formatAmount } from './money';
import { assertDayEditable, openDate } from './days';
import { checkItemRepeats } from './settlement-repeats';
import {
  assertReceiptsFree,
  heldByNumber,
  receiptHeld,
  receiptKey,
} from './receipts';
import { markNotBillable } from './billing';
import { DOCUMENT_INCLUDE } from './transfers.service';

const ZERO = new Prisma.Decimal(0);
const sum = (list: Prisma.Decimal[]) => list.reduce((s, v) => s.plus(v), ZERO);

/** Settlement numbers ST26-0001 …; the counter starts again each (Cairo) year. */
async function nextSettlementNo(tx: Tx, now = new Date()): Promise<string> {
  const yy = new Intl.DateTimeFormat('en', {
    year: '2-digit',
    timeZone: 'Africa/Cairo',
  }).format(now);
  const [{ value }] = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "sequences" ("key", "value") VALUES (${`settlement_no:${yy}`}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "sequences"."value" + 1
    RETURNING "value"`;
  if (value > 9999)
    throw new InternalServerErrorException(
      'تم الوصول إلى آخر رقم تصفية متاح لهذه السنة',
    );
  return `ST${yy}-${String(value).padStart(4, '0')}`;
}

/**
 * فك التصفية: the settlement stops counting (DRAFT moves nothing: the clearer's balance,
 * the shipment's account and the GL read SAVED only) and its custodies open again. Its
 * lines stay, for the accountant to correct and save again. Used when it is rejected
 * and by «فك التصفية». An issued account keeps it as it is (false).
 */
export async function revertSettlement(
  tx: Tx,
  settlementId: number,
  resetApproval: boolean,
): Promise<boolean> {
  const t = await tx.clearerSettlement.findUnique({
    where: { id: settlementId },
    select: { status: true, shipmentId: true },
  });
  if (t?.status !== 'SAVED') return false;
  const account = await tx.shipmentAccount.findUnique({
    where: { shipmentId: t.shipmentId },
    select: { status: true },
  });
  if (account && account.status !== 'OPEN') return false;
  await tx.custody.updateMany({
    where: { settlementId, cancelledAt: null },
    data: {
      status: 'OPEN',
      settlementId: null,
      settlementDate: null,
      settledById: null,
      spentAmount: 0,
      returnedAmount: 0,
      extraAmount: 0,
      keptAmount: 0,
    },
  });
  await tx.clearerSettlement.update({
    where: { id: settlementId },
    data: {
      status: 'DRAFT',
      draft: Prisma.DbNull,
      ...(resetApproval ? APPROVAL_RESET : {}),
    },
  });
  return true;
}

/** The shipment's account still open: once issued, its statement is frozen. */
async function assertAccountOpen(tx: Tx, shipmentId: number) {
  const account = await tx.shipmentAccount.findUnique({
    where: { shipmentId },
  });
  if (account && account.status !== 'OPEN')
    throw new BadRequestException(
      'حساب الشحنة مغلق (صدرت فواتيره): افتحه أولاً لتتمكن من التصفية عليه',
    );
}

interface CashLine {
  expenseTypeId: number;
  settlementItemId: number | null;
  quantity: number;
  amount: Prisma.Decimal;
  receiptNo: string | null;
  receiptKind: 'PAYMENT_RECEIPT' | null;
  description: string | null;
  /** «الإيصال الأصلي معي» as sent (left out: as it was) */
  receiptHeld?: boolean;
}

/**
 * تصفية الشحنة (the office's sheet): once per shipment. The fee and the receipts the
 * clearer paid in cash, against every custody on the shipment (none, one, up to three):
 * they all close, and the difference (fee + cash − custodies) goes to his balance, + owed
 * to him, − he owes. Receipts paid with his card come out of the card at once (with the
 * bank's commission) and are not in the difference. The receipts (cash and card, and
 * the commissions) are on the client's statement; the fee is not, it is our cost.
 */
@Injectable()
export class ClearerSettlementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  /** Everything the settlement form needs for a shipment. */
  async form(actor: AuthUser, shipmentId: number) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        id: true,
        fileNo: true,
        certificateNo: true,
        mode: true,
        loadType: true,
        direction: true,
        containersCount: true,
        customsRegime: true,
        factoryId: true,
        clearerId: true,
        client: { select: { id: true, name: true } },
        clearer: { select: { id: true, fullName: true } },
        account: { select: { status: true, noSettlement: true } },
      },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    this.assertMayRead(actor, shipment.clearerId);
    // the client accountant: their own clients only
    if (!ownsClient(actor, shipment.client.id))
      throw new ForbiddenException('هذا الحساب لعميل ليس من عملائك');
    const [
      settlement,
      custodies,
      cardPayments,
      fee,
      prices,
      items,
      cards,
      position,
    ] = await Promise.all([
      this.prisma.clearerSettlement.findUnique({
        where: { shipmentId },
        include: {
          items: {
            orderBy: { lineNo: 'asc' },
            include: { expenseType: { select: { id: true, name: true } } },
          },
          submittedBy: { select: { id: true, email: true } },
          ...DOCUMENT_INCLUDE,
        },
      }),
      this.prisma.custody.findMany({
        where: { shipmentId, holderType: 'CLEARER', cancelledAt: null },
        select: {
          id: true,
          custodyNo: true,
          amount: true,
          issueDate: true,
          prior: true,
          status: true,
          settlementId: true,
        },
        orderBy: { issueDate: 'asc' },
      }),
      this.cardPaymentsOf(this.prisma, shipmentId),
      defaultClearerFee(this.prisma, shipmentId),
      factoryItemPrices(this.prisma, shipment.factoryId),
      this.prisma.settlementItem.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          kind: true,
          price: true,
          perContainer: true,
        },
      }),
      // every active card, the shipment clearer's first; another's is marked
      this.prisma.moneyAccount
        .findMany({
          where: { type: 'CARD', isActive: true, deletedAt: null },
          select: {
            id: true,
            name: true,
            balance: true,
            holderClearerId: true,
            holderClearer: { select: { fullName: true } },
            holderEmployee: { select: { fullName: true } },
          },
          orderBy: { name: 'asc' },
        })
        .then((cards) =>
          cards
            .map(
              ({ holderClearerId, holderClearer, holderEmployee, ...c }) => ({
                ...c,
                holder:
                  holderClearer?.fullName ?? holderEmployee?.fullName ?? null,
                own: holderClearerId === shipment.clearerId,
              }),
            )
            .sort((a, b) => Number(b.own) - Number(a.own)),
        ),
      this.position(this.prisma, shipment.clearerId),
    ]);
    return {
      shipment: { ...shipment, containers: feeContainers(shipment) },
      settlement,
      custodies,
      cardPayments,
      defaultFee: fee,
      settlementItems: items.map((i) => ({
        ...i,
        price: prices.get(i.id) ?? i.price,
      })),
      cards,
      position,
    };
  }

  async get(id: number) {
    const s = await this.prisma.clearerSettlement.findUnique({
      where: { id },
      select: { shipmentId: true },
    });
    if (!s) throw new NotFoundException('التصفية غير موجودة');
    const settlement = await this.prisma.clearerSettlement.findUniqueOrThrow({
      where: { id },
      include: {
        shipment: {
          select: {
            id: true,
            fileNo: true,
            client: { select: { name: true } },
          },
        },
        clearer: { select: { id: true, fullName: true } },
        items: {
          orderBy: { lineNo: 'asc' },
          include: { expenseType: { select: { id: true, name: true } } },
        },
        custodies: {
          select: {
            id: true,
            custodyNo: true,
            amount: true,
            issueDate: true,
            prior: true,
          },
        },
        ...DOCUMENT_INCLUDE,
      },
    });
    return {
      ...settlement,
      cardPayments: await this.cardPaymentsOf(this.prisma, s.shipmentId),
    };
  }

  /** The accountant saves (closes) the settlement, new or edited. */
  async save(actor: AuthUser, dto: SaveSettlementDto) {
    const id = await this.prisma.$transaction(
      async (tx) => {
        // one settlement of the shipment at a time
        await tx.$executeRaw`SELECT 1 FROM "shipments" WHERE "id" = ${dto.shipmentId} FOR UPDATE`;
        const shipment = await tx.shipment.findUnique({
          where: { id: dto.shipmentId },
          select: {
            id: true,
            fileNo: true,
            clearerId: true,
            factoryId: true,
            mode: true,
            loadType: true,
            containersCount: true,
            direction: true,
            customsRegime: true,
          },
        });
        if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
        await assertNotSpecial(tx, shipment.id, 'تصفية');
        await assertAccountOpen(tx, shipment.id);
        const existing = await tx.clearerSettlement.findUnique({
          where: { shipmentId: shipment.id },
        });
        // a settlement given back (rejected, «فك التصفية») is edited like a saved one
        const editing =
          !!existing && (existing.status === 'SAVED' || !existing.draft);
        let resetApproval = true;
        if (existing) {
          if (dto.version === undefined)
            throw new BadRequestException('لهذه الشحنة تصفية، حدّث الصفحة');
          await claimDocument(tx, 'SETTLEMENT', existing.id, dto.version);
        }
        if (editing) {
          ({ resetApproval } = assertCanEdit(actor, existing));
          await assertDayEditable(tx, actor, existing.settlementDate);
        }
        const settlementDate = await openDate(
          tx,
          dto.settlementDate,
          'تاريخ التصفية',
          editing ? actor : undefined,
        );

        const items = await markNotBillable(
          tx,
          await this.resolveCash(
            tx,
            shipment,
            dto.items,
            dto.confirmOverContainers,
          ),
        );
        // visa receipts are recorded from the shipment's page (Dec 2026): a settlement
        // sent without card lines leaves the card payments as they are
        const touchCards = dto.cards !== undefined;
        const cardLines = dto.cards ?? [];
        const ownCards = editing
          ? await tx.cardPayment.findMany({
              where: { settlementId: existing.id, voidedAt: null },
            })
          : [];
        for (const c of cardLines)
          if (c.id && !ownCards.some((o) => o.id === c.id))
            throw new BadRequestException(
              'إيصال الفيزا هذا ليس من هذه التصفية',
            );
        await assertReceiptsFree(
          tx,
          [
            ...items.map((i) => i.receiptNo),
            ...cardLines.map((c) => c.receiptNo),
          ],
          {
            settlementId: existing?.id,
            cardPaymentIds: ownCards.map((o) => o.id),
          },
          { shipmentId: shipment.id, confirmed: dto.confirmReceiptElsewhere },
        );
        // a tip has no receipt, nor a customs offer
        const offers = new Set(
          (
            await tx.settlementItem.findMany({
              where: { kind: 'OFFER' },
              select: { id: true },
            })
          ).map((o) => o.id),
        );
        const missing =
          items.filter(
            (i) =>
              !i.receiptNo &&
              i.receiptHeld !== false &&
              !i.notBillable &&
              !(i.settlementItemId && offers.has(i.settlementItemId)),
          ).length +
          cardLines.filter((c) => !c.receiptNo && c.receiptHeld !== false)
            .length;
        if (missing && !dto.confirmNoReceipt)
          throw new BadRequestException(
            `يوجد ${missing} إيصال بدون رقم: أكّد أنك تريد الحفظ بدون رقم`,
          );

        const custodies = await tx.custody.findMany({
          where: {
            shipmentId: shipment.id,
            holderType: 'CLEARER',
            cancelledAt: null,
            OR: [
              { status: 'OPEN' },
              ...(existing ? [{ settlementId: existing.id }] : []),
            ],
          },
        });
        const fee = decimal(dto.fee);
        const cashTotal = sum(items.map((i) => i.amount));
        const custodyTotal = sum(custodies.map((c) => c.amount));
        const difference = fee.plus(cashTotal).minus(custodyTotal);
        const data = {
          status: 'SAVED' as const,
          settlementDate,
          fee,
          cashTotal,
          custodyTotal,
          difference,
          draft: Prisma.DbNull,
          notes: dto.notes ?? existing?.notes ?? null,
          ...(resetApproval ? APPROVAL_RESET : {}),
        };
        const settlement = existing
          ? await tx.clearerSettlement.update({
              where: { id: existing.id },
              data,
            })
          : await tx.clearerSettlement.create({
              data: {
                ...data,
                settlementNo: await nextSettlementNo(tx),
                shipmentId: shipment.id,
                clearerId: shipment.clearerId,
                createdById: actor.id,
              },
            });

        // the cash lines: rewritten, each receipt keeping its state (held, awaited)
        const held = heldByNumber(
          await tx.custodyItem.findMany({
            where: { settlementId: settlement.id },
          }),
        );
        await tx.custodyItem.deleteMany({
          where: { settlementId: settlement.id },
        });
        for (const [i, { receiptHeld: wanted, ...item }] of items.entries())
          await tx.custodyItem.create({
            data: {
              settlementId: settlement.id,
              lineNo: i + 1,
              ...item,
              ...receiptHeld(
                wanted,
                held.get(receiptKey(item.receiptNo)),
                actor.id,
                !!item.receiptNo,
              ),
            },
          });

        // the card lines: new ones paid, changed ones reversed and paid again, dropped ones voided
        if (touchCards)
          await this.writeCards(
            tx,
            actor,
            settlement.id,
            shipment.id,
            shipment.clearerId,
            settlementDate,
            cardLines,
            ownCards,
          );
        const cardTotal = sum(
          (await this.cardPaymentsOf(tx, shipment.id)).map((p) =>
            p.amount.plus(p.commission),
          ),
        );
        await tx.clearerSettlement.update({
          where: { id: settlement.id },
          data: { cardTotal },
        });

        // every custody on the shipment closes with it
        await tx.custody.updateMany({
          where: { id: { in: custodies.map((c) => c.id) } },
          data: {
            status: 'SETTLED',
            settlementId: settlement.id,
            settlementDate,
            settledById: actor.id,
          },
        });
        const after = await tx.clearerSettlement.findUniqueOrThrow({
          where: { id: settlement.id },
        });
        await this.audit.log(
          {
            userId: actor.id,
            action: editing ? 'UPDATE' : 'CREATE',
            entity: 'clearer_settlement',
            entityId: settlement.id,
            before: existing ?? undefined,
            after: {
              ...after,
              items,
              custodies: custodies.map((c) => c.custodyNo),
            },
          },
          tx,
        );
        return settlement.id;
      },
      { timeout: 30000 },
    );
    return this.get(id);
  }

  /**
   * فك التصفية (the accounts manager, the FRM): the settlement goes back to the
   * accountant, the custodies open again and nothing of it counts until saved again.
   */
  async unsettle(actor: AuthUser, id: number, version: number) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.clearerSettlement.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('التصفية غير موجودة');
      if (before.status !== 'SAVED')
        throw new BadRequestException('التصفية مفكوكة بالفعل وبانتظار المحاسب');
      if (before.approvalStatus === 'CANCELLED')
        throw new BadRequestException('التصفية ملغاة');
      await claimDocument(tx, 'SETTLEMENT', id, version);
      await assertAccountOpen(tx, before.shipmentId);
      await assertDayEditable(tx, actor, before.settlementDate);
      await revertSettlement(tx, id, true);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UNSETTLE',
          entity: 'clearer_settlement',
          entityId: id,
          before,
          after: await tx.clearerSettlement.findUniqueOrThrow({
            where: { id },
          }),
        },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * The clearer's two numbers: the custodies not settled yet, and his balance (the
   * opening one + the settlements' differences + the permit copies he paid + the visa
   * receipts paid from his own debit card − what he was paid).
   */
  async position(db: Tx | PrismaService, clearerId: number) {
    const [clearer, open, settled, paid, copies, debit] = await Promise.all([
      db.clearer.findUniqueOrThrow({
        where: { id: clearerId },
        select: { openingBalance: true },
      }),
      db.custody.aggregate({
        where: {
          clearerId,
          holderType: 'CLEARER',
          status: 'OPEN',
          cancelledAt: null,
        },
        _sum: { amount: true },
        _count: true,
      }),
      db.clearerSettlement.aggregate({
        where: { clearerId, status: 'SAVED' },
        _sum: { difference: true },
      }),
      db.clearerFeePayment.aggregate({
        where: { clearerId, approvalStatus: { not: 'CANCELLED' } },
        _sum: { amount: true },
      }),
      db.permitCopy.aggregate({
        where: {
          clearerId,
          approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        },
        _sum: { amount: true, tip: true },
      }),
      db.cardPayment.aggregate({
        where: {
          debitCard: { clearerId },
          voidedAt: null,
          approvalStatus: { not: 'CANCELLED' },
        },
        _sum: { amount: true, commission: true },
      }),
    ]);
    const balance = clearer.openingBalance
      .plus(settled._sum.difference ?? ZERO)
      .plus(copies._sum.amount ?? ZERO)
      .plus(copies._sum.tip ?? ZERO)
      .plus(debit._sum.amount ?? ZERO)
      .plus(debit._sum.commission ?? ZERO)
      .minus(paid._sum.amount ?? ZERO);
    const openTotal = open._sum.amount ?? ZERO;
    return {
      openCount: open._count,
      openTotal: openTotal.toFixed(2),
      balance: balance.toFixed(2),
      // as the sheet's «الرصيد النهائي المرحل»: what the clearer holds of ours, net
      net: openTotal.minus(balance).toFixed(2),
    };
  }

  // ───── helpers ─────

  private assertMayRead(actor: AuthUser, clearerId: number) {
    if (actor.clearerId) {
      if (actor.clearerId !== clearerId)
        throw new NotFoundException('الشحنة غير موجودة');
      return;
    }
    if (
      !can(actor, 'finance.custody.settle') &&
      !can(actor, 'finance.approved.edit') &&
      !can(actor, 'finance.edit.approved') &&
      !can(actor, 'finance.journal.view') &&
      // the client accountant reads it (their own clients: checked by the caller)
      !can(actor, 'finance.statement.manage')
    )
      throw new ForbiddenException('ليس لديك صلاحية لهذا الإجراء');
  }

  /** The shipment's card receipts (not voided): before the settlement and with it. */
  private cardPaymentsOf(db: Tx | PrismaService, shipmentId: number) {
    return db.cardPayment.findMany({
      where: {
        shipmentId,
        voidedAt: null,
        approvalStatus: { not: 'CANCELLED' },
      },
      include: {
        account: { select: { id: true, name: true } },
        debitCard: {
          select: {
            id: true,
            name: true,
            clearer: { select: { id: true, fullName: true } },
          },
        },
        expenseType: { select: { id: true, name: true } },
      },
      orderBy: [{ paymentDate: 'asc' }, { id: 'asc' }],
    });
  }

  private async resolveCash(
    tx: Tx,
    shipment: { id: number; factoryId: number } & Parameters<
      typeof feeContainers
    >[0],
    lines: SettlementCashLineDto[],
    confirmOverContainers?: boolean,
  ): Promise<CashLine[]> {
    const ids = lines
      .map((l) => l.settlementItemId)
      .filter((id): id is number => !!id);
    const listed = ids.length
      ? await tx.settlementItem.findMany({ where: { id: { in: ids } } })
      : [];
    const prices = ids.length
      ? await factoryItemPrices(tx, shipment.factoryId, ids)
      : new Map<number, Prisma.Decimal>();
    const containers = feeContainers(shipment);
    const repeated = checkItemRepeats(
      listed,
      ids,
      containers,
      confirmOverContainers,
    );
    const out: CashLine[] = [];
    for (const [i, line] of lines.entries()) {
      const common = {
        receiptNo: line.receiptNo ? receiptKey(line.receiptNo) : null,
        receiptKind: line.receiptNo ? ('PAYMENT_RECEIPT' as const) : null,
        description: line.description ?? null,
        receiptHeld: line.receiptHeld,
      };
      if (line.settlementItemId) {
        const fixed = listed.find((l) => l.id === line.settlementItemId);
        if (!fixed)
          throw new BadRequestException(
            `البند ${i + 1} غير موجود في بنود التصفية`,
          );
        if (!fixed.isActive)
          throw new BadRequestException(`«${fixed.name}» موقوف`);
        // a receipt from the list is saved with its number; an offer has none
        if (
          fixed.kind === 'RECEIPT' &&
          !line.receiptNo &&
          line.receiptHeld !== false
        )
          throw new BadRequestException(`«${fixed.name}»: أدخل رقم الإيصال`);
        // one receipt per container when the item is repeated
        const quantity =
          fixed.perContainer && !repeated.has(fixed.id) ? containers : 1;
        out.push({
          ...common,
          expenseTypeId: fixed.expenseTypeId,
          settlementItemId: fixed.id,
          quantity,
          // what was paid; the list price (× the containers) when none is given
          amount:
            line.amount !== undefined
              ? decimal(line.amount)
              : (prices.get(fixed.id) ?? fixed.price).times(quantity),
        });
        continue;
      }
      const type = await this.shipmentType(tx, line.expenseType!);
      out.push({
        ...common,
        expenseTypeId: type.id,
        settlementItemId: null,
        quantity: 1,
        amount: decimal(line.amount!),
      });
    }
    return out;
  }

  private shipmentType(tx: Tx, name: string) {
    const clean = name.replace(/\s+/g, ' ').trim();
    return tx.expenseType.upsert({
      where: { scope_name: { scope: 'SHIPMENT', name: clean } },
      update: {},
      create: { scope: 'SHIPMENT', name: clean },
    });
  }

  private async writeCards(
    tx: Tx,
    actor: AuthUser,
    settlementId: number,
    shipmentId: number,
    clearerId: number,
    day: Date,
    lines: SettlementCardLineDto[],
    own: Prisma.CardPaymentGetPayload<object>[],
  ) {
    // dropped: reversed, kept as voided
    for (const o of own.filter((o) => !lines.some((l) => l.id === o.id))) {
      await this.ledger.reverseDocument(tx, 'CARD_PAYMENT', o.id, actor.id);
      await tx.cardPayment.update({
        where: { id: o.id },
        data: { voidedAt: new Date() },
      });
    }
    for (const line of lines) {
      const before = line.id ? own.find((o) => o.id === line.id)! : null;
      const card = await tx.moneyAccount.findUnique({
        where: { id: line.accountId },
      });
      // any company card: another clearer's too (its ledger names the shipment)
      if (!card || card.type !== 'CARD')
        throw new BadRequestException('اختر كارت الفيزا الذي دُفع منه');
      if (!card.isActive) throw new BadRequestException(`${card.name} موقوف`);
      const amount = decimal(line.amount);
      const commission = decimal(line.commission ?? 0);
      const paymentDate = line.paymentDate
        ? await openDate(tx, line.paymentDate, 'تاريخ الإيصال')
        : day;
      const type = await this.shipmentType(tx, line.expenseType);
      const moneyChanged =
        !before ||
        before.accountId !== card.id ||
        !before.amount.equals(amount) ||
        !before.commission.equals(commission) ||
        before.paymentDate.getTime() !== paymentDate.getTime();
      if (before && moneyChanged)
        await this.ledger.reverseDocument(
          tx,
          'CARD_PAYMENT',
          before.id,
          actor.id,
        );
      if (moneyChanged) {
        const fresh = await tx.moneyAccount.findUniqueOrThrow({
          where: { id: card.id },
        });
        const total = amount.plus(commission);
        if (fresh.balance.lessThan(total))
          throw new BadRequestException(
            `رصيد الكارت ${card.name} ${formatAmount(fresh.balance)} فقط، والإيصال ${formatAmount(total)}: اشحنه أولاً`,
          );
      }
      const data = {
        accountId: card.id,
        expenseTypeId: type.id,
        amount,
        commission,
        paymentDate,
        reference: line.receiptNo ? receiptKey(line.receiptNo) : null,
        ...receiptHeld(line.receiptHeld, before, actor.id, !!line.receiptNo),
      };
      const payment = before
        ? await tx.cardPayment.update({ where: { id: before.id }, data })
        : await tx.cardPayment.create({
            data: {
              ...data,
              shipmentId,
              clearerId,
              settlementId,
              createdById: actor.id,
            },
          });
      if (moneyChanged)
        await this.ledger.post(tx, {
          accountId: card.id,
          direction: 'OUT',
          amount: amount.plus(commission),
          date: paymentDate,
          source: 'CARD_PAYMENT',
          documentId: payment.id,
          actorId: actor.id,
        });
    }
  }
}
