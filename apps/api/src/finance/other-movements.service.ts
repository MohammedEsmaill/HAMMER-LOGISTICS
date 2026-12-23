import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MoneyDirection, OtherMovementKind, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import {
  CreateOtherMovementDto,
  MovementsQueryDto,
  UpdateOtherMovementDto,
} from './dto/movement.dto';
import { assertMayRecordOn } from './bank-payment';
import { LedgerService } from './ledger.service';
import { decimal } from './money';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';

const ZERO = new Prisma.Decimal(0);

const ACCOUNT = {
  select: { id: true, name: true, type: true, currency: true },
} as const;

/** FUNDING always brings money in and BANK_CHARGES always takes it out. */
const FIXED_DIRECTION: Partial<Record<OtherMovementKind, MoneyDirection>> = {
  FUNDING: 'IN',
  BANK_CHARGES: 'OUT',
  CARD_LOSS: 'OUT',
};

/** A visa card's own kinds: a claim on the bank (and its pay-back), a loss. */
const CARD_KINDS: OtherMovementKind[] = ['CARD_CLAIM', 'CARD_LOSS'];

const BENEFICIARY = {
  select: {
    id: true,
    name: true,
    bankName: true,
    accountNumber: true,
    party: { select: { id: true, name: true } },
  },
} as const;

/** Funding from management, bank charges and corrections, each with its reason. */
@Injectable()
export class OtherMovementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  list(q: MovementsQueryDto) {
    const where: Prisma.OtherMovementWhereInput = {
      approvalStatus: q.status,
      accountId: q.accountId,
      movementDate: { gte: q.from, lte: q.to },
    };
    return this.prisma
      .$transaction([
        this.prisma.otherMovement.findMany({
          where,
          include: {
            account: ACCOUNT,
            createdBy: { select: { id: true, email: true } },
          },
          orderBy: { id: 'desc' },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
        }),
        this.prisma.otherMovement.count({ where }),
      ])
      .then(([items, total]) => ({
        items,
        total,
        page: q.page,
        pageSize: q.pageSize,
      }));
  }

  async get(id: number) {
    const movement = await this.prisma.otherMovement.findUnique({
      where: { id },
      include: {
        account: ACCOUNT,
        beneficiary: BENEFICIARY,
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!movement) throw new NotFoundException('الحركة غير موجودة');
    return movement;
  }

  async create(actor: AuthUser, dto: CreateOtherMovementDto) {
    const fixed = FIXED_DIRECTION[dto.kind];
    if (fixed && dto.direction && dto.direction !== fixed) {
      throw new BadRequestException(
        'التمويل دائمًا دخول، والمصاريف البنكية دائمًا خروج',
      );
    }
    const direction = fixed ?? dto.direction;
    if (!direction)
      throw new BadRequestException(
        'حدّد ما إذا كانت التسوية دخولاً أم خروجاً',
      );

    const id = await this.prisma.$transaction(async (tx) => {
      const account = await tx.moneyAccount.findUnique({
        where: { id: dto.accountId },
      });
      if (!account) throw new BadRequestException('الخزنة أو الحساب غير موجود');
      assertMayRecordOn(actor, account, 'finance.movements.create');
      if (dto.kind === 'BANK_CHARGES' && account.type !== 'BANK') {
        throw new BadRequestException('المصاريف البنكية على حساب بنكي فقط');
      }
      if (CARD_KINDS.includes(dto.kind))
        await this.assertCardKind(tx, account, dto, direction);
      const interest = dto.kind === 'INTEREST';
      if (interest && account.type !== 'BANK')
        throw new BadRequestException('العائد الدائن على حساب بنكي فقط');
      if (!interest && !dto.reason)
        throw new BadRequestException('اكتب السبب (3 حروف على الأقل)');
      const beneficiaryId = await this.ownerAccount(
        tx,
        dto.kind,
        direction,
        account.currency,
        dto.beneficiaryId,
      );
      if (interest && direction === 'OUT')
        await this.assertInterestLeft(tx, account.id, decimal(dto.amount));
      const movement = await tx.otherMovement.create({
        data: {
          accountId: dto.accountId,
          kind: dto.kind,
          direction,
          amount: decimal(dto.amount),
          reason: dto.reason ?? 'عائد دائن',
          beneficiaryId,
          claimOfId:
            dto.kind === 'CARD_CLAIM' && direction === 'IN'
              ? dto.claimOfId
              : null,
          movementDate: await openDate(tx, dto.movementDate, 'تاريخ الحركة'),
          createdById: actor.id,
        },
      });
      await this.ledger.post(tx, {
        accountId: movement.accountId,
        direction,
        amount: movement.amount,
        date: movement.movementDate,
        source: 'OTHER',
        documentId: movement.id,
        actorId: actor.id,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'other_movement',
          entityId: movement.id,
          after: movement,
        },
        tx,
      );
      return movement.id;
    });
    return this.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdateOtherMovementDto) {
    await this.prisma.$transaction(async (tx) => {
      if (!(await tx.otherMovement.count({ where: { id } }))) {
        throw new NotFoundException('الحركة غير موجودة');
      }
      // the version claim locks the row first, so what is read below cannot change under us
      const { count } = await tx.otherMovement.updateMany({
        where: { id, version: dto.version },
        data: { version: { increment: 1 } },
      });
      if (count !== 1) {
        throw new ConflictException(
          'عُدّلت الحركة بعد أن فتحتها، حدّث الصفحة وعدّل مرة أخرى',
        );
      }
      const before = await tx.otherMovement.findUniqueOrThrow({
        where: { id },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.movementDate);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const movementDate =
        dto.movementDate !== undefined
          ? await openDate(tx, dto.movementDate, 'تاريخ الحركة', actor)
          : before.movementDate;
      const interest = before.kind === 'INTEREST';
      if (
        CARD_KINDS.includes(before.kind) &&
        (dto.accountId !== undefined || dto.direction !== undefined)
      )
        throw new BadRequestException(
          'حركة الفيزا لا تُنقل ولا تُعكس: ألغِها وسجّلها من جديد',
        );
      // a correction of the account it moved, or of its direction
      const accountMoves =
        dto.accountId !== undefined && dto.accountId !== before.accountId;
      const direction = dto.direction ?? before.direction;
      const turns = direction !== before.direction;
      if ((accountMoves || turns) && interest)
        throw new BadRequestException(
          'العائد الدائن لا يُنقل ولا يُعكس: ألغِه وسجّله من جديد',
        );
      const fixed = FIXED_DIRECTION[before.kind];
      if (turns && fixed)
        throw new BadRequestException(
          'التمويل دائمًا دخول، والمصاريف البنكية دائمًا خروج',
        );
      const current = await tx.moneyAccount.findUniqueOrThrow({
        where: { id: before.accountId },
      });
      const account = accountMoves
        ? await tx.moneyAccount.findUnique({ where: { id: dto.accountId } })
        : current;
      if (!account) throw new BadRequestException('الخزنة أو الحساب غير موجود');
      if (accountMoves) {
        if (!account.isActive)
          throw new BadRequestException(`${account.name} موقوف`);
        if (account.currency !== current.currency)
          throw new BadRequestException('اختر حساباً بعملة الحركة نفسها');
        if (before.kind === 'BANK_CHARGES' && account.type !== 'BANK')
          throw new BadRequestException('المصاريف البنكية على حساب بنكي فقط');
        assertMayRecordOn(actor, account, 'finance.movements.create');
      }
      const beneficiaryId =
        dto.beneficiaryId !== undefined
          ? await this.ownerAccount(
              tx,
              before.kind,
              before.direction,
              account.currency,
              dto.beneficiaryId,
            )
          : undefined;
      // what goes to the owners never passes what came in: an edit counts without itself
      if (interest)
        await this.assertInterestLeft(
          tx,
          before.accountId,
          before.direction === 'OUT' ? amount : ZERO,
          id,
          before.direction === 'IN' ? amount : ZERO,
        );
      const moneyChanged =
        accountMoves ||
        turns ||
        !amount.equals(before.amount) ||
        movementDate.getTime() !== before.movementDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'OTHER', id, actor.id);
      const after = await tx.otherMovement.update({
        where: { id },
        data: {
          accountId: account.id,
          direction,
          amount,
          movementDate,
          reason: dto.reason,
          beneficiaryId,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) {
        await this.ledger.post(tx, {
          accountId: after.accountId,
          direction: after.direction,
          amount,
          date: movementDate,
          source: 'OTHER',
          documentId: id,
          actorId: actor.id,
        });
      }
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'other_movement',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** INTEREST OUT goes to one of the owners' bank accounts; nothing else takes one. */
  private async ownerAccount(
    tx: Tx,
    kind: OtherMovementKind,
    direction: MoneyDirection,
    currency: string,
    beneficiaryId?: number,
  ): Promise<number | null> {
    if (kind !== 'INTEREST' || direction !== 'OUT') {
      if (beneficiaryId)
        throw new BadRequestException('حساب المالك لتحويل العائد الدائن فقط');
      return null;
    }
    if (!beneficiaryId) throw new BadRequestException('اختر حساب المالك');
    const b = await tx.beneficiary.findUnique({
      where: { id: beneficiaryId },
      include: { party: true },
    });
    if (!b || b.kind !== 'PARTY' || b.party?.kind !== 'OWNER')
      throw new BadRequestException(
        'يُحوَّل العائد الدائن إلى حسابات الملاك فقط',
      );
    if (!b.isActive) throw new BadRequestException(`حساب ${b.name} موقوف`);
    if (b.currency && b.currency !== currency)
      throw new BadRequestException(
        `حساب ${b.name} بعملة مختلفة عن الحساب الذي يحوّل`,
      );
    return b.id;
  }

  /** The bank's interest still to go to the owners: what came in, less what went out. */
  private async assertInterestLeft(
    tx: Tx,
    accountId: number,
    out: Prisma.Decimal,
    exceptId?: number,
    inAmount: Prisma.Decimal = ZERO,
  ) {
    await tx.$executeRaw`SELECT 1 FROM "money_accounts" WHERE "id" = ${accountId} FOR UPDATE`;
    const rows = await tx.otherMovement.groupBy({
      by: ['direction'],
      where: {
        accountId,
        kind: 'INTEREST',
        approvalStatus: { not: 'CANCELLED' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      _sum: { amount: true },
    });
    const sum = (d: MoneyDirection) =>
      rows.find((r) => r.direction === d)?._sum.amount ?? ZERO;
    const left = sum('IN').plus(inAmount).minus(sum('OUT'));
    if (out.greaterThan(left))
      throw new BadRequestException(
        `العائد الدائن المتبقي في هذا الحساب ${left.toFixed(2)} فقط`,
      );
  }

  /**
   * A card's line with no receipt: on a card only. A claim's pay-back (IN) names the
   * claim it settles, never more than what is still owed on it; it may come in on the
   * card that replaced the lost one.
   */
  private async assertCardKind(
    tx: Tx,
    account: { id: number; type: string; currency: string },
    dto: CreateOtherMovementDto,
    direction: MoneyDirection,
  ) {
    if (account.type !== 'CARD')
      throw new BadRequestException('مطالبات وخسائر الفيزا على الفيزا فقط');
    if (dto.kind !== 'CARD_CLAIM' || direction === 'OUT') {
      if (dto.claimOfId)
        throw new BadRequestException('الاسترداد يكون على مطالبة');
      return;
    }
    if (!dto.claimOfId)
      throw new BadRequestException('اختر المطالبة التي يستردها البنك');
    const claim = await tx.otherMovement.findUnique({
      where: { id: dto.claimOfId },
      include: {
        account: { select: { currency: true } },
        paidBack: {
          where: { approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
          select: { amount: true },
        },
      },
    });
    if (
      !claim ||
      claim.kind !== 'CARD_CLAIM' ||
      claim.direction !== 'OUT' ||
      ['REJECTED', 'CANCELLED'].includes(claim.approvalStatus)
    )
      throw new BadRequestException('المطالبة غير موجودة');
    if (claim.account.currency !== account.currency)
      throw new BadRequestException('الاسترداد بعملة المطالبة نفسها');
    const left = claim.amount.minus(
      claim.paidBack.reduce((t, p) => t.plus(p.amount), new Prisma.Decimal(0)),
    );
    if (decimal(dto.amount).greaterThan(left))
      throw new BadRequestException(
        `المتبقي على المطالبة ${left.toFixed(2)} فقط`,
      );
  }
}
