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
import { PrismaService, Tx } from '../prisma/prisma.service';
import {
  CreateBankAccountDto,
  LedgerQueryDto,
  UpdateAccountDto,
} from './dto/account.dto';
import { decimal } from './money';

const OWNER = {
  ownerParty: { select: { id: true, name: true } },
  holderClearer: { select: { id: true, fullName: true } },
  holderEmployee: { select: { id: true, fullName: true } },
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
  CARD_PAYMENT: 'إيصال فيزا',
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
      where: { deletedAt: null },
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
      holderEmployeeId,
      lowBalanceAlert,
      ...fields
    } = dto;
    if (
      (holderClearerId || holderEmployeeId || lowBalanceAlert !== undefined) &&
      !card
    )
      throw new BadRequestException('صاحب الكارت للفيزا فقط');
    if (holderClearerId && holderEmployeeId)
      throw new BadRequestException('الكارت باسم مستخلص أو موظف، لا الاثنين');
    const personal = ownership === 'PERSONAL';
    if (card && (personal || dto.currency !== 'EGP')) {
      throw new BadRequestException('يجب أن تكون الفيزا حساباً للشركة بالجنيه');
    }
    if (personal && !ownerPartyId) {
      throw new BadRequestException('يجب ربط الحساب الشخصي بمالك');
    }
    if (!personal && ownerPartyId) {
      throw new BadRequestException('حساب الشركة ليس له مالك');
    }
    if (personal && dto.openingBalance !== 0) {
      throw new BadRequestException(
        'الحساب الشخصي قناة دفع فقط، وليس له رصيد افتتاحي',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      if (holderEmployeeId) await this.assertEmployee(tx, holderEmployeeId);
      if (personal) {
        const owner = await tx.internalParty.findUnique({
          where: { id: ownerPartyId },
        });
        if (!owner || owner.kind !== 'OWNER' || !owner.isActive) {
          throw new BadRequestException(
            'يجب أن يكون المالك جهة من نوع «مالك» وغير موقوفة',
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
          holderEmployeeId: card ? (holderEmployeeId ?? null) : null,
          ...(card && lowBalanceAlert !== undefined
            ? { lowBalanceAlert: decimal(lowBalanceAlert) }
            : {}),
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

  private async assertEmployee(tx: Tx, id: number) {
    const employee = await tx.employee.findFirst({
      where: { id, deletedAt: null, status: 'ACTIVE' },
    });
    if (!employee) throw new BadRequestException('الموظف غير موجود أو غير نشط');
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
        throw new BadRequestException('الخزنة ليس لها بنك ولا رقم حساب');
      }
      if (account.type === 'CASH' && dto.isActive === false) {
        throw new BadRequestException('لا يمكن إيقاف الخزنة');
      }
      if (
        (dto.holderClearerId !== undefined ||
          dto.holderEmployeeId !== undefined ||
          dto.lowBalanceAlert !== undefined) &&
        account.type !== 'CARD'
      )
        throw new BadRequestException('صاحب الكارت للفيزا فقط');
      if (dto.holderClearerId && dto.holderEmployeeId)
        throw new BadRequestException('الكارت باسم مستخلص أو موظف، لا الاثنين');
      if (dto.holderEmployeeId)
        await this.assertEmployee(tx, dto.holderEmployeeId);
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
        // one holder: naming the employee drops the clearer, and the other way round
        ...(dto.holderEmployeeId !== undefined
          ? {
              holderEmployee: dto.holderEmployeeId
                ? { connect: { id: dto.holderEmployeeId } }
                : { disconnect: true },
              ...(dto.holderEmployeeId && dto.holderClearerId === undefined
                ? { holderClearer: { disconnect: true } }
                : {}),
            }
          : dto.holderClearerId
            ? { holderEmployee: { disconnect: true } }
            : {}),
        ...(dto.lowBalanceAlert !== undefined
          ? {
              lowBalanceAlert: decimal(dto.lowBalanceAlert),
              // a new line: told again when the balance reaches it
              lowBalanceAlerted: false,
            }
          : {}),
      };
      if (
        dto.openingBalance !== undefined &&
        account.ownership === 'PERSONAL' &&
        dto.openingBalance !== 0
      ) {
        throw new BadRequestException(
          'الحساب الشخصي قناة دفع فقط، وليس له رصيد افتتاحي',
        );
      }
      if (dto.openingBalance !== undefined) {
        const opening = decimal(dto.openingBalance);
        const used = await tx.moneyMovement.count({ where: { accountId: id } });
        if (used && !actor.role.isSystem) {
          throw new BadRequestException(
            'يُعدَّل الرصيد الافتتاحي قبل أول حركة فقط. بعد ذلك يعدّله المدير التنفيذي',
          );
        }
        // after movements (the CEO): the balance and every running balance move by the difference
        const delta = opening.minus(account.openingBalance);
        if (used && !delta.isZero()) {
          const [low] = await tx.$queryRaw<{ min: Prisma.Decimal | null }[]>`
            SELECT min("balance_after") AS min FROM "money_movements" WHERE "account_id" = ${id}`;
          const lowest = Prisma.Decimal.min(
            low?.min ?? account.balance,
            account.balance,
          ).plus(delta);
          if (lowest.isNegative())
            throw new BadRequestException(
              `هذا الرصيد سيجعل رصيد ${account.name} سالباً في أحد الأيام (${lowest.toFixed(2)})`,
            );
          // the ledger stays append-only but for this shift (see the migration opening_shift)
          await tx.$executeRaw`SELECT set_config('hammer.opening_shift', 'on', true)`;
          await tx.$executeRaw`
            UPDATE "money_movements" SET "balance_after" = "balance_after" + ${delta}
             WHERE "account_id" = ${id}`;
          await tx.$executeRaw`SELECT set_config('hammer.opening_shift', 'off', true)`;
        }
        data.openingBalance = opening;
        data.balance = account.balance.plus(delta);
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

  /**
   * Deletes a bank account or a visa card (the CEO / moderator). Its balance must be
   * zero. With no movement it goes for good; after movements it is hidden (no longer
   * listed or picked) and its history stays in the journal and the reports.
   */
  async remove(actor: AuthUser, id: number) {
    const account = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "money_accounts" WHERE "id" = ${id} FOR UPDATE`;
      const a = await tx.moneyAccount.findUnique({ where: { id } });
      if (!a || a.deletedAt) throw new NotFoundException('الحساب غير موجود');
      if (a.type === 'CASH')
        throw new BadRequestException('لا يمكن حذف الخزنة');
      if (!a.balance.isZero())
        throw new BadRequestException(
          `رصيد ${a.name} ${a.balance.toFixed(2)}: حوّله إلى حساب آخر أولاً`,
        );
      return a;
    });
    const moves = await this.prisma.moneyMovement.count({
      where: { accountId: id },
    });
    let removed = false;
    if (moves === 0) {
      try {
        await this.prisma.$transaction(async (tx) => {
          await tx.moneyAccount.delete({ where: { id } });
          await this.audit.log(
            {
              userId: actor.id,
              action: 'DELETE',
              entity: 'money_account',
              entityId: id,
              before: account,
            },
            tx,
          );
        });
        removed = true;
      } catch (e) {
        // still named by a document (a beneficiary, a reconciliation ...): hidden instead
        if (
          !(e instanceof Prisma.PrismaClientKnownRequestError) ||
          e.code !== 'P2003'
        )
          throw e;
      }
    }
    if (!removed) {
      await this.prisma.$transaction(async (tx) => {
        const after = await tx.moneyAccount.update({
          where: { id },
          data: { deletedAt: new Date(), isActive: false },
        });
        await this.audit.log(
          {
            userId: actor.id,
            action: 'DELETE',
            entity: 'money_account',
            entityId: id,
            before: account,
            after,
          },
          tx,
        );
      });
    }
    return { deleted: true, hidden: !removed };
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
    // a bank's charges line shows on its payment's line (same direction): not on its own
    const lines: Prisma.MoneyMovementWhereInput = {
      ...period,
      NOT: {
        OR: [
          { direction: 'OUT', chargeOf: { is: { direction: 'OUT' } } },
          { direction: 'IN', chargeOf: { is: { direction: 'IN' } } },
        ],
      },
    };
    const where: Prisma.MoneyMovementWhereInput = q.direction
      ? { ...lines, direction: q.direction }
      : lines;
    const [rows, total, totals, count, charges] =
      await this.prisma.$transaction([
        this.prisma.moneyMovement.findMany({
          where,
          orderBy: { id: 'desc' },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
          include: {
            createdBy: { select: { id: true, email: true } },
            bankCharge: {
              select: {
                id: true,
                direction: true,
                amount: true,
                balanceAfter: true,
              },
            },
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
            assetTransaction: {
              select: {
                id: true,
                kind: true,
                party: true,
                asset: { select: { assetNo: true, name: true } },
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
                kind: true,
                clearer: { select: { fullName: true } },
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
        this.prisma.moneyMovement.count({ where: lines }),
        this.prisma.moneyMovement.groupBy({
          by: ['direction'],
          where: { ...period, chargeOfId: { not: null } },
          orderBy: { direction: 'asc' },
          _sum: { amount: true },
        }),
      ]);
    // the bank's charges in the period (a reversed charge comes back in)
    const chargeSum = (d: 'IN' | 'OUT') =>
      charges.find((t) => t.direction === d)?._sum?.amount ??
      new Prisma.Decimal(0);
    const sum = (d: 'IN' | 'OUT') =>
      totals.find((t) => t.direction === d)?._sum?.amount ??
      new Prisma.Decimal(0);
    return {
      account,
      totals: {
        in: sum('IN'),
        out: sum('OUT'),
        // how many lines in the period, both directions (a payment with its charges once)
        count,
        bankCharges: chargeSum('OUT').minus(chargeSum('IN')),
      },
      items: rows.map(({ bankCharge, ...m }) => {
        // the payment and its bank's charges as one line: the amount with them, the
        // balance after both
        const merged =
          bankCharge && bankCharge.direction === m.direction
            ? bankCharge
            : null;
        return {
          ...m,
          id: m.id.toString(),
          reversalOfId: m.reversalOfId?.toString() ?? null,
          chargeOfId: m.chargeOfId?.toString() ?? null,
          amount: merged ? m.amount.plus(merged.amount) : m.amount,
          balanceAfter:
            merged && merged.id > m.id ? merged.balanceAfter : m.balanceAfter,
          bankCharges: merged ? merged.amount : null,
          sourceLabel: SOURCE_LABELS[m.source],
          // the cash box shows the amount; whose salary it was stays with payroll
          ...(salaryData ? {} : { salary: null, advance: null }),
        };
      }),
      total,
      page: q.page,
      pageSize: q.pageSize,
    };
  }
}
