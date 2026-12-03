import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { Permission } from '../auth/permissions';
import { canSeeRestricted } from './approvals/approval.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateBankAccountDto,
  LedgerQueryDto,
  UpdateAccountDto,
} from './dto/account.dto';
import { decimal } from './money';

const OWNER = {
  ownerParty: { select: { id: true, name: true } },
  holderClearer: { select: { id: true, fullName: true } },
} as const;

const SOURCE_LABELS = {
  TRANSFER: 'تحويل',
  OTHER: 'معاملة أخرى',
  SALARY: 'مرتب',
  ADVANCE: 'سلفة',
  EXPENSE: 'مصروف عمومي',
  CUSTODY: 'عهدة',
  FEE_PAYMENT: 'صرف أتعاب',
  COLLECTION: 'تحصيل من عميل',
  PARTY: 'حساب داخلي',
  ASSET: 'أصل ثابت',
  CARD_PAYMENT: 'صرف من الفيزا',
  TRANSPORT_PAYMENT: 'صرف لمورد النقل',
} as const;

@Injectable()
export class MoneyAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Cash boxes first, then company banks, then owners' personal accounts. Who only
   * sets the accounts up (the moderator) gets them without their balances.
   */
  async list(actor: AuthUser) {
    const money = [
      'finance.balances.view',
      'finance.movements.create',
      'finance.bank.record',
      'finance.parties.record',
      'finance.expenses.manage',
      'finance.custody.manage',
      'finance.fees.pay',
      'finance.payroll.manage',
      'finance.collections.manage',
    ].some((p) => can(actor, p as Permission));
    const accounts = await this.prisma.moneyAccount.findMany({
      orderBy: [
        { type: 'asc' },
        { ownership: 'asc' },
        { currency: 'asc' },
        { name: 'asc' },
      ],
      include: OWNER,
    });
    return money
      ? accounts
      : accounts.map((a) => ({ ...a, balance: null, openingBalance: null }));
  }

  async createBank(actor: AuthUser, dto: CreateBankAccountDto) {
    const {
      ownership = 'COMPANY',
      ownerPartyId,
      card,
      holderClearerId,
      ...fields
    } = dto;
    if (holderClearerId && !card)
      throw new BadRequestException('صاحب الكارت للفيزا بس');
    const personal = ownership === 'PERSONAL';
    if (card && (personal || dto.currency !== 'EGP')) {
      throw new BadRequestException('الفيزا حساب للشركة بالجنيه');
    }
    if (personal && !ownerPartyId) {
      throw new BadRequestException('الحساب الشخصي لازم يتربط بمالك');
    }
    if (!personal && ownerPartyId) {
      throw new BadRequestException('حساب الشركة مالوش مالك');
    }
    if (personal && dto.openingBalance !== 0) {
      throw new BadRequestException(
        'الحساب الشخصي قناة دفع بس، ملوش رصيد افتتاحي',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      if (personal) {
        const owner = await tx.internalParty.findUnique({
          where: { id: ownerPartyId },
        });
        if (!owner || owner.kind !== 'OWNER' || !owner.isActive) {
          throw new BadRequestException(
            'المالك لازم يكون جهة من نوع «مالك» ومش موقوفة',
          );
        }
      }
      const opening = decimal(dto.openingBalance);
      const account = await tx.moneyAccount.create({
        data: {
          ...fields,
          accountNumber: dto.accountNumber.toUpperCase(),
          type: card ? 'CARD' : 'BANK',
          openingBalance: opening,
          balance: opening,
          ownership,
          ownerPartyId: personal ? ownerPartyId : null,
          holderClearerId: card ? (holderClearerId ?? null) : null,
        },
        include: OWNER,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'money_account',
          entityId: account.id,
          after: account,
        },
        tx,
      );
      return account;
    });
  }

  async update(actor: AuthUser, id: number, dto: UpdateAccountDto) {
    return this.prisma.$transaction(async (tx) => {
      const [before] = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "money_accounts" WHERE "id" = ${id} FOR UPDATE`;
      if (!before) throw new NotFoundException('الحساب غير موجود');
      const account = await tx.moneyAccount.findUniqueOrThrow({
        where: { id },
      });
      if (
        account.type === 'CASH' &&
        (dto.bankName !== undefined || dto.accountNumber !== undefined)
      ) {
        throw new BadRequestException('الخزنة مالهاش بنك ولا رقم حساب');
      }
      if (account.type === 'CASH' && dto.isActive === false) {
        throw new BadRequestException('الخزنة مينفعش تتوقف');
      }
      if (dto.holderClearerId !== undefined && account.type !== 'CARD')
        throw new BadRequestException('صاحب الكارت للفيزا بس');
      if (dto.holderClearerId) {
        const holder = await tx.clearer.findFirst({
          where: { id: dto.holderClearerId, deletedAt: null },
        });
        if (!holder) throw new BadRequestException('المستخلص غير موجود');
      }
      const data: Prisma.MoneyAccountUpdateInput = {
        name: dto.name,
        bankName: dto.bankName,
        accountNumber: dto.accountNumber?.toUpperCase(),
        isActive: dto.isActive,
        ...(dto.holderClearerId !== undefined
          ? {
              holderClearer: dto.holderClearerId
                ? { connect: { id: dto.holderClearerId } }
                : { disconnect: true },
            }
          : {}),
      };
      if (
        dto.openingBalance !== undefined &&
        account.ownership === 'PERSONAL' &&
        dto.openingBalance !== 0
      ) {
        throw new BadRequestException(
          'الحساب الشخصي قناة دفع بس، ملوش رصيد افتتاحي',
        );
      }
      if (dto.openingBalance !== undefined) {
        const used = await tx.moneyMovement.count({ where: { accountId: id } });
        if (used) {
          throw new BadRequestException(
            'الرصيد الافتتاحي بيتعدل قبل أول حركة بس. أي فرق بعد كده يتسجل كحركة تسوية',
          );
        }
        data.openingBalance = decimal(dto.openingBalance);
        data.balance = decimal(dto.openingBalance);
      }
      const after = await tx.moneyAccount.update({ where: { id }, data });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'money_account',
          entityId: id,
          before: account,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** The account statement: its ledger lines with the document each came from. */
  async ledger(actor: AuthUser, id: number, q: LedgerQueryDto) {
    const salaryData = canSeeRestricted(actor);
    const account = await this.prisma.moneyAccount.findUnique({
      where: { id },
    });
    if (!account) throw new NotFoundException('الحساب غير موجود');
    // the period's totals cover both directions; the lines follow the direction filter
    const period: Prisma.MoneyMovementWhereInput = {
      accountId: id,
      movementDate: { gte: q.from, lte: q.to },
    };
    const where: Prisma.MoneyMovementWhereInput = q.direction
      ? { ...period, direction: q.direction }
      : period;
    const [rows, total, totals] = await this.prisma.$transaction([
      this.prisma.moneyMovement.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          createdBy: { select: { id: true, email: true } },
          transfer: {
            select: {
              id: true,
              chequeNo: true,
              notes: true,
              fromAccount: { select: { id: true, name: true } },
              toAccount: { select: { id: true, name: true } },
            },
          },
          otherMovement: { select: { id: true, kind: true, reason: true } },
          salary: {
            select: {
              id: true,
              salaryMonth: true,
              employee: { select: { id: true, fullName: true } },
            },
          },
          advance: {
            select: {
              id: true,
              employee: { select: { id: true, fullName: true } },
            },
          },
          custody: {
            select: {
              id: true,
              custodyNo: true,
              holderType: true,
              shipment: { select: { fileNo: true } },
            },
          },
          partyMovement: {
            select: {
              id: true,
              kind: true,
              payee: true,
              party: { select: { id: true, name: true } },
            },
          },
          collection: {
            select: {
              id: true,
              client: { select: { name: true } },
              shipment: { select: { fileNo: true } },
            },
          },
          transportPayment: {
            select: {
              id: true,
              reference: true,
              supplier: { select: { id: true, name: true } },
            },
          },
          cardPayment: {
            select: {
              id: true,
              reference: true,
              shipment: { select: { fileNo: true } },
              expenseType: { select: { name: true } },
            },
          },
          feePayment: {
            select: {
              id: true,
              fee: {
                select: {
                  clearer: { select: { fullName: true } },
                  shipment: { select: { fileNo: true } },
                },
              },
            },
          },
          expense: {
            select: {
              id: true,
              payee: true,
              receiptNo: true,
              expenseType: { select: { name: true } },
            },
          },
        },
      }),
      this.prisma.moneyMovement.count({ where }),
      this.prisma.moneyMovement.groupBy({
        by: ['direction'],
        where: period,
        orderBy: { direction: 'asc' },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);
    const sum = (d: 'IN' | 'OUT') =>
      totals.find((t) => t.direction === d)?._sum?.amount ??
      new Prisma.Decimal(0);
    return {
      account,
      totals: {
        in: sum('IN'),
        out: sum('OUT'),
        // how many lines in the period, both directions
        count: totals.reduce(
          (n, t) =>
            n + (typeof t._count === 'object' ? (t._count._all ?? 0) : 0),
          0,
        ),
      },
      items: rows.map((m) => ({
        ...m,
        id: m.id.toString(),
        reversalOfId: m.reversalOfId?.toString() ?? null,
        sourceLabel: SOURCE_LABELS[m.source],
        // the cash box shows the amount; whose salary it was stays with payroll
        ...(salaryData ? {} : { salary: null, advance: null }),
      })),
      total,
      page: q.page,
      pageSize: q.pageSize,
    };
  }
}
