import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { defaultClearerFee, feeContainers } from './clearer-fees.service';
import { claimDocument } from './document-version';
import {
  SaveSettlementDto,
  SettlementCardLineDto,
  SettlementCashLineDto,
  SettlementDraftDto,
} from './dto/settlement.dto';
import { factoryItemPrices } from './factory-prices';
import { LedgerService } from './ledger.service';
import { decimal, formatAmount } from './money';
import { assertDayEditable, openDate } from './days';
import { assertReceiptsFree, receiptKey } from './receipts';
import { settlementMessage } from './clearer-messages';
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
      'وصلنا لآخر رقم تصفية متاح للسنة دي',
    );
  return `ST${yy}-${String(value).padStart(4, '0')}`;
}

/** The shipment's account still open: once issued, its statement is frozen. */
async function assertAccountOpen(tx: Tx, shipmentId: number) {
  const account = await tx.shipmentAccount.findUnique({
    where: { shipmentId },
  });
  if (account && account.status !== 'OPEN')
    throw new BadRequestException(
      'حساب الشحنة اتقفل (اتصدرت فواتيره): افتحه الأول علشان تصفّي عليه',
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
        select: { id: true, name: true, price: true, perContainer: true },
      }),
      this.prisma.moneyAccount.findMany({
        where: {
          type: 'CARD',
          holderClearerId: shipment.clearerId,
          isActive: true,
        },
        select: { id: true, name: true, balance: true },
        orderBy: { name: 'asc' },
      }),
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

  /** The clearers' entries waiting for the accountant. */
  drafts() {
    return this.prisma.clearerSettlement.findMany({
      where: { status: 'DRAFT' },
      include: {
        shipment: {
          select: {
            id: true,
            fileNo: true,
            client: { select: { name: true } },
          },
        },
        clearer: { select: { id: true, fullName: true } },
      },
      orderBy: { updatedAt: 'asc' },
    });
  }

  /** The clearer writes his settlement: a draft, nothing moves until the accountant saves it. */
  async saveDraft(actor: AuthUser, dto: SettlementDraftDto) {
    if (!actor.clearerId)
      throw new ForbiddenException('التصفية من حساب المستخلص بس');
    await this.prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findUnique({
        where: { id: dto.shipmentId },
        select: { id: true, clearerId: true },
      });
      if (!shipment || shipment.clearerId !== actor.clearerId)
        throw new NotFoundException('الشحنة غير موجودة');
      await assertAccountOpen(tx, shipment.id);
      const existing = await tx.clearerSettlement.findUnique({
        where: { shipmentId: shipment.id },
      });
      if (existing && existing.status === 'SAVED')
        throw new BadRequestException(
          'الشحنة دي اتصفّت خلاص، كلّم المحاسب لو فيه تعديل',
        );
      await assertReceiptsFree(tx, [
        ...dto.items.map((i) => i.receiptNo),
        ...(dto.cards ?? []).map((c) => c.receiptNo),
      ]);
      const draft = JSON.parse(
        JSON.stringify({
          items: dto.items,
          cards: dto.cards ?? [],
          notes: dto.notes ?? null,
        }),
      ) as Prisma.InputJsonValue;
      if (existing) {
        await tx.clearerSettlement.update({
          where: { id: existing.id },
          data: { draft, submittedById: actor.id, notes: dto.notes },
        });
      } else {
        await tx.clearerSettlement.create({
          data: {
            settlementNo: await nextSettlementNo(tx),
            shipmentId: shipment.id,
            clearerId: actor.clearerId,
            status: 'DRAFT',
            settlementDate: new Date(
              new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Africa/Cairo',
              }).format(new Date()),
            ),
            draft,
            submittedById: actor.id,
            notes: dto.notes,
            createdById: actor.id,
          },
        });
      }
    });
    return this.form(actor, dto.shipmentId);
  }

  /** The accountant saves the settlement (new, edited, or the clearer's draft). */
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
        await assertAccountOpen(tx, shipment.id);
        const existing = await tx.clearerSettlement.findUnique({
          where: { shipmentId: shipment.id },
        });
        const editing = existing?.status === 'SAVED';
        let resetApproval = true;
        if (existing) {
          if (dto.version === undefined)
            throw new BadRequestException('الشحنة دي ليها تصفية، حدّث الصفحة');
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

        const items = await this.resolveCash(tx, shipment, dto.items);
        const cardLines = dto.cards ?? [];
        const ownCards = editing
          ? await tx.cardPayment.findMany({
              where: { settlementId: existing.id, voidedAt: null },
            })
          : [];
        for (const c of cardLines)
          if (c.id && !ownCards.some((o) => o.id === c.id))
            throw new BadRequestException('إيصال الفيزا ده مش من التصفية دي');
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
        );
        const missing =
          items.filter((i) => !i.receiptNo).length +
          cardLines.filter((c) => !c.receiptNo).length;
        if (missing && !dto.confirmNoReceipt)
          throw new BadRequestException(
            `فيه ${missing} إيصال من غير رقم: أكّد إنك عايز تحفظ من غير رقم`,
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

        // the cash lines: rewritten
        await tx.custodyItem.deleteMany({
          where: { settlementId: settlement.id },
        });
        for (const [i, item] of items.entries())
          await tx.custodyItem.create({
            data: { settlementId: settlement.id, lineNo: i + 1, ...item },
          });

        // the card lines: new ones paid, changed ones reversed and paid again, dropped ones voided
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
        await settlementMessage(
          tx,
          after,
          (await this.position(tx, after.clearerId)).balance,
        );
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
   * The clearer's two numbers: the custodies not settled yet, and his balance (the
   * opening one + the settlements' differences − what he was paid).
   */
  async position(db: Tx | PrismaService, clearerId: number) {
    const [clearer, open, settled, paid] = await Promise.all([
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
        where: { clearerId },
        _sum: { amount: true },
      }),
    ]);
    const balance = clearer.openingBalance
      .plus(settled._sum.difference ?? ZERO)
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
      !can(actor, 'finance.journal.view')
    )
      throw new ForbiddenException('ليس لديك صلاحية لهذا الإجراء');
  }

  /** The shipment's card receipts (not voided): before the settlement and with it. */
  private cardPaymentsOf(db: Tx | PrismaService, shipmentId: number) {
    return db.cardPayment.findMany({
      where: { shipmentId, voidedAt: null },
      include: {
        account: { select: { id: true, name: true } },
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
  ): Promise<CashLine[]> {
    const ids = lines
      .map((l) => l.settlementItemId)
      .filter((id): id is number => !!id);
    if (new Set(ids).size !== ids.length)
      throw new BadRequestException('البند الثابت مينفعش يتكرر في نفس التصفية');
    const listed = ids.length
      ? await tx.settlementItem.findMany({ where: { id: { in: ids } } })
      : [];
    const prices = ids.length
      ? await factoryItemPrices(tx, shipment.factoryId, ids)
      : new Map<number, Prisma.Decimal>();
    const containers = feeContainers(shipment);
    const out: CashLine[] = [];
    for (const [i, line] of lines.entries()) {
      const common = {
        receiptNo: line.receiptNo ? receiptKey(line.receiptNo) : null,
        receiptKind: line.receiptNo ? ('PAYMENT_RECEIPT' as const) : null,
        description: line.description ?? null,
      };
      if (line.settlementItemId) {
        const fixed = listed.find((l) => l.id === line.settlementItemId);
        if (!fixed)
          throw new BadRequestException(
            `البند ${i + 1} مش موجود في بنود التصفية`,
          );
        if (!fixed.isActive)
          throw new BadRequestException(`«${fixed.name}» موقوف`);
        const quantity = fixed.perContainer ? containers : 1;
        out.push({
          ...common,
          expenseTypeId: fixed.expenseTypeId,
          settlementItemId: fixed.id,
          quantity,
          amount: (prices.get(fixed.id) ?? fixed.price).times(quantity),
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
      if (!card || card.type !== 'CARD' || card.holderClearerId !== clearerId)
        throw new BadRequestException('اختار كارت من كروت المستخلص');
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
            `رصيد الكارت ${card.name} ${formatAmount(fresh.balance)} بس، والإيصال ${formatAmount(total)}: غذّيه الأول`,
          );
      }
      const data = {
        accountId: card.id,
        expenseTypeId: type.id,
        amount,
        commission,
        paymentDate,
        reference: line.receiptNo ? receiptKey(line.receiptNo) : null,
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
          accountId: payment.accountId,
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
