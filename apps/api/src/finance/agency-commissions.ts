import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Post,
  Put,
} from '@nestjs/common';
import { CommissionGroup, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { BankPaymentDto } from './bank-payment';
import { ExpensesService } from './expenses.service';
import { Money } from '../common/validation';

/** The two groups of the agencies' delegates, and what one permit earns each by default. */
export const COMMISSION_GROUPS: Record<
  CommissionGroup,
  { name: string; rate: number }
> = {
  HAMMER: { name: 'جروب هامر', rate: 25 },
  WAY_OUT: { name: 'جروب واي آوت', rate: 25 },
};
const RATES_KEY = 'agencyCommissions.rates';
/** the general expense item the commissions are paid on */
export const COMMISSION_ITEM = 'عمولات';

async function rates(
  db: Tx | PrismaService,
): Promise<Record<CommissionGroup, number>> {
  const row = await db.setting.findUnique({ where: { key: RATES_KEY } });
  const saved = (row?.value ?? {}) as Partial<Record<CommissionGroup, number>>;
  return {
    HAMMER: saved.HAMMER ?? COMMISSION_GROUPS.HAMMER.rate,
    WAY_OUT: saved.WAY_OUT ?? COMMISSION_GROUPS.WAY_OUT.rate,
  };
}

/** Owed: never paid, or paid by an expense since cancelled. */
const OWED: Prisma.AgencyCommissionWhereInput = {
  OR: [{ expenseId: null }, { expense: { approvalStatus: 'CANCELLED' } }],
};

/**
 * After a shipment's customs dates change: its permit collected (تاريخ سحب الإذن) owes each
 * group its commission, whatever the client; taken away, the ones not paid go. A paid
 * one stays as it was.
 */
export async function syncAgencyCommission(tx: Tx, shipmentId: number) {
  const s = await tx.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: {
      deliveryOrderDate: true,
      agencyCommissions: {
        select: {
          id: true,
          group: true,
          expenseId: true,
          expense: { select: { approvalStatus: true } },
        },
      },
    },
  });
  const r = await rates(tx);
  for (const group of Object.keys(COMMISSION_GROUPS) as CommissionGroup[]) {
    const row = s.agencyCommissions.find((c) => c.group === group);
    const paid =
      !!row?.expenseId && row.expense?.approvalStatus !== 'CANCELLED';
    if (paid) continue;
    if (!s.deliveryOrderDate) {
      if (row) await tx.agencyCommission.delete({ where: { id: row.id } });
      continue;
    }
    const amount = new Prisma.Decimal(r[group]);
    await tx.agencyCommission.upsert({
      where: { shipmentId_group: { shipmentId, group } },
      create: { shipmentId, group, amount, permitDate: s.deliveryOrderDate },
      update: { amount, permitDate: s.deliveryOrderDate, expenseId: null },
    });
  }
}

export class PayCommissionsDto extends BankPaymentDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'حدد إذناً واحداً على الأقل' })
  @IsInt({ each: true })
  ids!: number[];

  /** an EGP bank account or visa; the EGP cash box when left out */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountId?: number;

  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9/-]{1,30}$/, {
    message: 'الرقم المرجعي حروف وأرقام فقط',
  })
  reference?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expenseDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CommissionRatesDto {
  @Money()
  HAMMER!: number;

  @Money()
  WAY_OUT!: number;
}

const ROW = {
  id: true,
  group: true,
  amount: true,
  permitDate: true,
  shipment: {
    select: {
      id: true,
      fileNo: true,
      hblNumber: true,
      mblNumber: true,
      client: { select: { name: true, specialCase: true } },
      carrier: { select: { name: true } },
    },
  },
} satisfies Prisma.AgencyCommissionSelect;

@Injectable()
export class AgencyCommissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly expenses: ExpensesService,
    private readonly audit: AuditService,
  ) {}

  /** Each group's owed permits, and the payments made (newest first). */
  async list() {
    const [open, paid, r] = await Promise.all([
      this.prisma.agencyCommission.findMany({
        where: OWED,
        select: ROW,
        orderBy: [{ permitDate: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.agencyCommission.findMany({
        where: {
          expenseId: { not: null },
          expense: { approvalStatus: { not: 'CANCELLED' } },
        },
        select: {
          ...ROW,
          expense: {
            select: {
              id: true,
              expenseDate: true,
              amount: true,
              approvalStatus: true,
            },
          },
        },
        orderBy: [{ expenseId: 'desc' }, { permitDate: 'asc' }],
        take: 2000,
      }),
      rates(this.prisma),
    ]);
    const groups = (Object.keys(COMMISSION_GROUPS) as CommissionGroup[]).map(
      (g) => {
        const rows = open.filter((o) => o.group === g);
        return {
          group: g,
          name: COMMISSION_GROUPS[g].name,
          rate: r[g],
          count: rows.length,
          total: rows
            .reduce((sum, o) => sum.plus(o.amount), new Prisma.Decimal(0))
            .toFixed(2),
          rows,
        };
      },
    );
    const payments = new Map<
      number,
      {
        expenseId: number;
        date: Date;
        group: CommissionGroup;
        name: string;
        amount: string;
        status: string;
        rows: typeof paid;
      }
    >();
    for (const p of paid) {
      const e = p.expense!;
      const pay = payments.get(e.id) ?? {
        expenseId: e.id,
        date: e.expenseDate,
        group: p.group,
        name: COMMISSION_GROUPS[p.group].name,
        amount: e.amount.toFixed(2),
        status: e.approvalStatus,
        rows: [],
      };
      pay.rows.push(p);
      payments.set(e.id, pay);
    }
    return { groups, payments: [...payments.values()] };
  }

  /** Pays the chosen permits of one group by a general expense (item «عمولات»). */
  async pay(actor: AuthUser, dto: PayCommissionsDto) {
    const ids = [...new Set(dto.ids)];
    const rows = await this.prisma.agencyCommission.findMany({
      where: { id: { in: ids }, ...OWED },
      select: { id: true, group: true, amount: true },
    });
    if (rows.length !== ids.length)
      throw new BadRequestException(
        'بعض الأذونات المحددة صُرفت أو لم تعد موجودة: حدّث الصفحة',
      );
    const groups = new Set(rows.map((r) => r.group));
    if (groups.size !== 1)
      throw new BadRequestException('اصرف أذونات جروب واحد في المرة');
    const [group] = groups;
    const amount = rows.reduce(
      (sum, r) => sum.plus(r.amount),
      new Prisma.Decimal(0),
    );
    return this.expenses.create(
      actor,
      {
        expenseType: COMMISSION_ITEM,
        category: 'GENERAL_EXPENSES',
        payee: COMMISSION_GROUPS[group].name,
        amount: amount.toNumber(),
        accountId: dto.accountId,
        paymentMethod: dto.paymentMethod,
        reference: dto.reference,
        bankCharges: dto.bankCharges,
        expenseDate: dto.expenseDate,
        notes:
          dto.notes ??
          `عمولات توكيلات · ${COMMISSION_GROUPS[group].name} · ${rows.length} إذن`,
        // several payments the same day to one group are expected
        confirmDuplicate: true,
      },
      {
        noReceipt: true,
        paid: async (tx, expenseId) => {
          // the rows still owed when linked: none was paid meanwhile
          const linked = await tx.agencyCommission.updateMany({
            where: { id: { in: ids }, ...OWED },
            data: { expenseId },
          });
          if (linked.count !== ids.length)
            throw new BadRequestException(
              'بعض الأذونات المحددة صُرفت في نفس الوقت: حدّث الصفحة',
            );
        },
      },
    );
  }

  async setRates(actor: AuthUser, dto: CommissionRatesDto) {
    const before = await rates(this.prisma);
    const value = { HAMMER: dto.HAMMER, WAY_OUT: dto.WAY_OUT };
    await this.prisma.setting.upsert({
      where: { key: RATES_KEY },
      create: { key: RATES_KEY, value },
      update: { value },
    });
    await this.audit.log({
      userId: actor.id,
      action: 'UPDATE',
      entity: 'setting',
      entityId: 0,
      before,
      after: value,
    });
    return value;
  }
}

const READ = [
  'finance.expenses.manage',
  'finance.bank.record',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.journal.view',
] as const;

@Controller('finance/agency-commissions')
export class AgencyCommissionsController {
  constructor(private readonly commissions: AgencyCommissionsService) {}

  @Get()
  @RequireAnyPermission(...READ)
  list() {
    return this.commissions.list();
  }

  /** Paid like a general expense: from the cash box (the treasury) or a bank. */
  @Post('pay')
  @RequireAnyPermission('finance.expenses.manage', 'finance.bank.record')
  pay(@CurrentUser() actor: AuthUser, @Body() dto: PayCommissionsDto) {
    return this.commissions.pay(actor, dto);
  }

  /** What one permit earns each group (from now on). */
  @Put('rates')
  @RequirePermissions('lookups.manage')
  setRates(@CurrentUser() actor: AuthUser, @Body() dto: CommissionRatesDto) {
    return this.commissions.setRates(actor, dto);
  }
}
