import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Employee, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { claimDocument } from './document-version';
import {
  ADDITION_KINDS,
  AdvancesQueryDto,
  CreateAdvanceDto,
  CreateSalaryDto,
  SalariesQueryDto,
  SalaryAdjustmentDto,
  UpdateAdvanceDto,
  UpdateSalaryDto,
} from './dto/payroll.dto';
import { LedgerService } from './ledger.service';
import { decimal, formatAmount, todayCairo } from './money';
import { egpPayingAccount } from './paying-account';
import { assertMayRecordOn, transferPayment } from './bank-payment';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';

const EMPLOYEE = {
  select: { id: true, code: true, fullName: true, department: true },
} as const;
const ACCOUNT = {
  select: { id: true, name: true, type: true, currency: true },
} as const;
const BENEFICIARY = {
  select: { id: true, bankName: true, accountNumber: true, debitCard: true },
} as const;
const ZERO = new Prisma.Decimal(0);

/** "2026-11" → 2026-11-01 (date only). */
const monthStart = (month: string) => new Date(`${month}-01T00:00:00.000Z`);

interface SalaryFigures {
  basic: Prisma.Decimal;
  additions: Prisma.Decimal;
  deductions: Prisma.Decimal;
  advanceDeduction: Prisma.Decimal;
  net: Prisma.Decimal;
}

/** Salaries (once per employee per month) and advances (repaid from salaries only). */
@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  // ───── salaries ─────

  /** What the salary form needs before paying: basic, advance balance, already paid. */
  async preview(employeeId: number, month: string) {
    const employee = await this.findEmployee(this.prisma, employeeId);
    // a cancelled salary frees its month
    const paid = await this.prisma.salaryPayment.findFirst({
      where: {
        employeeId,
        salaryMonth: monthStart(month),
        approvalStatus: { not: 'CANCELLED' },
      },
      select: { id: true, net: true, paymentDate: true },
    });
    return {
      employee: {
        id: employee.id,
        fullName: employee.fullName,
        status: employee.status,
      },
      basic: employee.basicSalary,
      advanceBalance: await this.advanceBalance(this.prisma, employeeId),
      alreadyPaid: paid,
    };
  }

  listSalaries(q: SalariesQueryDto) {
    const where: Prisma.SalaryPaymentWhereInput = {
      employeeId: q.employeeId,
      approvalStatus: q.status,
      salaryMonth: q.month ? monthStart(q.month) : undefined,
    };
    return this.prisma
      .$transaction([
        this.prisma.salaryPayment.findMany({
          where,
          include: {
            employee: EMPLOYEE,
            account: ACCOUNT,
            createdBy: { select: { id: true, email: true } },
          },
          orderBy: [{ salaryMonth: 'desc' }, { id: 'desc' }],
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
        }),
        this.prisma.salaryPayment.count({ where }),
        // a cancelled salary is listed, not counted
        this.prisma.salaryPayment.aggregate({
          where: { ...where, AND: [{ approvalStatus: { not: 'CANCELLED' } }] },
          _sum: { net: true },
        }),
      ])
      .then(([items, total, sum]) => ({
        items,
        total,
        totalNet: sum._sum.net ?? ZERO,
        page: q.page,
        pageSize: q.pageSize,
      }));
  }

  async getSalary(id: number) {
    const salary = await this.prisma.salaryPayment.findUnique({
      where: { id },
      include: {
        employee: EMPLOYEE,
        account: ACCOUNT,
        beneficiary: BENEFICIARY,
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!salary) throw new NotFoundException('المرتب غير موجود');
    return salary;
  }

  async createSalary(actor: AuthUser, dto: CreateSalaryDto) {
    const month = monthStart(dto.salaryMonth);
    if (month > todayCairo()) {
      throw new BadRequestException('لا يمكن صرف مرتب شهر لم يأتِ بعد');
    }
    const id = await this.prisma.$transaction(async (tx) => {
      // the employee row lock serialises everything that touches their advance balance
      const employee = await this.lockEmployee(tx, dto.employeeId);
      const exists = await tx.salaryPayment.findFirst({
        where: {
          employeeId: employee.id,
          salaryMonth: month,
          approvalStatus: { not: 'CANCELLED' },
        },
      });
      if (exists) {
        throw new BadRequestException(
          `مرتب ${dto.salaryMonth} لـ ${employee.fullName} صُرف من قبل (رقم ${exists.id})`,
        );
      }
      const account = await egpPayingAccount(tx, dto.accountId);
      assertMayRecordOn(actor, account, 'finance.payroll.manage');
      const adjustments = dto.adjustments ?? [];
      const figures = this.figures(
        employee.basicSalary,
        adjustments,
        decimal(dto.advanceDeduction ?? 0),
        await this.advanceBalance(tx, employee.id),
      );
      const salary = await tx.salaryPayment.create({
        data: {
          employeeId: employee.id,
          salaryMonth: month,
          adjustments: adjustments as unknown as Prisma.InputJsonValue,
          ...figures,
          accountId: account.id,
          ...transferPayment(account, dto),
          beneficiaryId: await this.employeeAccount(
            tx,
            employee.id,
            account,
            dto.beneficiaryId,
            null,
          ),
          paymentDate: await openDate(tx, dto.paymentDate, 'تاريخ الصرف'),
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.postSalary(
        tx,
        salary.id,
        salary.accountId,
        figures.net,
        salary.paymentDate,
        actor.id,
      );
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'salary_payment',
          entityId: salary.id,
          after: salary,
        },
        tx,
      );
      return salary.id;
    });
    return this.getSalary(id);
  }

  async updateSalary(actor: AuthUser, id: number, dto: UpdateSalaryDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'SALARY', id, dto.version);
      const before = await tx.salaryPayment.findUniqueOrThrow({
        where: { id },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.paymentDate);
      // a correction of the employee: both locked in order; the new one's month free
      const employeeId = dto.employeeId ?? before.employeeId;
      const employeeMoves = employeeId !== before.employeeId;
      const locked = new Map<number, Employee>();
      for (const e of [...new Set([before.employeeId, employeeId])].sort(
        (x, y) => x - y,
      ))
        locked.set(e, await this.lockEmployee(tx, e));
      const employee = locked.get(employeeId)!;
      if (employeeMoves) {
        const exists = await tx.salaryPayment.findFirst({
          where: {
            employeeId,
            salaryMonth: before.salaryMonth,
            approvalStatus: { not: 'CANCELLED' },
            id: { not: id },
          },
        });
        if (exists)
          throw new BadRequestException(
            `مرتب هذا الشهر لـ ${employee.fullName} صُرف من قبل (رقم ${exists.id})`,
          );
      }

      const adjustments =
        dto.adjustments ??
        (before.adjustments as unknown as SalaryAdjustmentDto[]);
      const advanceDeduction =
        dto.advanceDeduction !== undefined
          ? decimal(dto.advanceDeduction)
          : before.advanceDeduction;
      // this salary's own deduction is available again while it is being edited
      const balance = employeeMoves
        ? await this.advanceBalance(tx, employeeId)
        : (await this.advanceBalance(tx, before.employeeId)).plus(
            before.advanceDeduction,
          );
      // the basic stays as it was when the salary was paid (the right employee's own)
      const figures = this.figures(
        employeeMoves ? employee.basicSalary : before.basic,
        adjustments,
        advanceDeduction,
        balance,
      );
      const accountId = dto.accountId ?? before.accountId;
      const account = await egpPayingAccount(tx, accountId);
      assertMayRecordOn(actor, account, 'finance.payroll.manage');
      const bank = transferPayment(account, {
        paymentMethod: dto.paymentMethod !== undefined ? dto.paymentMethod : account.type === 'CASH' ? null : before.paymentMethod,
        reference: dto.reference !== undefined ? dto.reference : account.type === 'CASH' ? null : before.reference,
      });
      const paymentDate =
        dto.paymentDate !== undefined
          ? await openDate(tx, dto.paymentDate, 'تاريخ الصرف', actor)
          : before.paymentDate;

      const moneyChanged =
        !figures.net.equals(before.net) ||
        accountId !== before.accountId ||
        paymentDate.getTime() !== before.paymentDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'SALARY', id, actor.id);
      const after = await tx.salaryPayment.update({
        where: { id },
        data: {
          employeeId,
          adjustments: adjustments as unknown as Prisma.InputJsonValue,
          ...figures,
          accountId,
          ...bank,
          beneficiaryId: await this.employeeAccount(
            tx,
            employeeId,
            account,
            employeeMoves ? (dto.beneficiaryId ?? null) : dto.beneficiaryId,
            employeeMoves ? null : before.beneficiaryId,
          ),
          paymentDate,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged)
        await this.postSalary(
          tx,
          id,
          accountId,
          figures.net,
          paymentDate,
          actor.id,
        );
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'salary_payment',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.getSalary(id);
  }

  /** net = basic + additions − deductions − advance deduction; never below zero. */
  private figures(
    basic: Prisma.Decimal,
    adjustments: SalaryAdjustmentDto[],
    advanceDeduction: Prisma.Decimal,
    advanceBalance: Prisma.Decimal,
  ): SalaryFigures {
    const isAddition = (kind: string) =>
      (ADDITION_KINDS as readonly string[]).includes(kind);
    const sum = (list: SalaryAdjustmentDto[]) =>
      list.reduce((s, a) => s.plus(decimal(a.amount)), ZERO);
    const additions = sum(adjustments.filter((a) => isAddition(a.kind)));
    const deductions = sum(adjustments.filter((a) => !isAddition(a.kind)));
    if (advanceDeduction.greaterThan(advanceBalance)) {
      throw new BadRequestException(
        `خصم السلف أكبر من رصيد السلف (${formatAmount(advanceBalance)} ج)`,
      );
    }
    const net = new Prisma.Decimal(basic)
      .plus(additions)
      .minus(deductions)
      .minus(advanceDeduction);
    if (net.isNegative()) {
      throw new BadRequestException(
        `الخصومات أكبر من المرتب: سيكون الصافي ${formatAmount(net)} ج`,
      );
    }
    return {
      basic: new Prisma.Decimal(basic),
      additions,
      deductions,
      advanceDeduction,
      net,
    };
  }

  /** A salary wholly taken by deductions moves no money. */
  private async postSalary(
    tx: Tx,
    id: number,
    accountId: number,
    net: Prisma.Decimal,
    date: Date,
    actorId: number,
  ) {
    if (net.isZero()) return;
    await this.ledger.post(tx, {
      accountId,
      direction: 'OUT',
      amount: net,
      date,
      source: 'SALARY',
      documentId: id,
      actorId,
    });
  }

  // ───── advances ─────

  listAdvances(q: AdvancesQueryDto) {
    const where: Prisma.EmployeeAdvanceWhereInput = {
      employeeId: q.employeeId,
      approvalStatus: q.status,
    };
    return this.prisma
      .$transaction([
        this.prisma.employeeAdvance.findMany({
          where,
          include: {
            employee: EMPLOYEE,
            account: ACCOUNT,
            createdBy: { select: { id: true, email: true } },
          },
          orderBy: { id: 'desc' },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
        }),
        this.prisma.employeeAdvance.count({ where }),
      ])
      .then(([items, total]) => ({
        items,
        total,
        page: q.page,
        pageSize: q.pageSize,
      }));
  }

  async getAdvance(id: number) {
    const advance = await this.prisma.employeeAdvance.findUnique({
      where: { id },
      include: {
        employee: EMPLOYEE,
        account: ACCOUNT,
        beneficiary: BENEFICIARY,
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!advance) throw new NotFoundException('السلفة غير موجودة');
    return advance;
  }

  async createAdvance(actor: AuthUser, dto: CreateAdvanceDto, opts: { cardLine?: boolean } = {}) {
    const id = await this.prisma.$transaction(async (tx) => {
      const employee = await this.lockEmployee(tx, dto.employeeId);
      if (employee.status !== 'ACTIVE') {
        throw new BadRequestException(
          `${employee.fullName} ترك العمل، ولا يمكن أن يأخذ سلفة`,
        );
      }
      const account = await egpPayingAccount(tx, dto.accountId, opts);
      assertMayRecordOn(actor, account, 'finance.payroll.manage');
      const advance = await tx.employeeAdvance.create({
        data: {
          employeeId: employee.id,
          amount: decimal(dto.amount),
          accountId: account.id,
          ...transferPayment(account, dto),
          beneficiaryId: await this.employeeAccount(
            tx,
            employee.id,
            account,
            dto.beneficiaryId,
            null,
          ),
          advanceDate: await openDate(tx, dto.advanceDate, 'تاريخ السلفة'),
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.ledger.post(tx, {
        accountId: account.id,
        direction: 'OUT',
        amount: advance.amount,
        date: advance.advanceDate,
        source: 'ADVANCE',
        cardLine: opts.cardLine,
        documentId: advance.id,
        actorId: actor.id,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'employee_advance',
          entityId: advance.id,
          after: advance,
        },
        tx,
      );
      return advance.id;
    });
    return this.getAdvance(id);
  }

  async updateAdvance(actor: AuthUser, id: number, dto: UpdateAdvanceDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'ADVANCE', id, dto.version);
      const before = await tx.employeeAdvance.findUniqueOrThrow({
        where: { id },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.advanceDate);
      // a correction of the employee: both locked in order
      const employeeId = dto.employeeId ?? before.employeeId;
      const employeeMoves = employeeId !== before.employeeId;
      for (const e of [...new Set([before.employeeId, employeeId])].sort(
        (x, y) => x - y,
      ))
        await this.lockEmployee(tx, e);

      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      // what was already deducted from salaries cannot be un-lent
      const balanceAfter = (await this.advanceBalance(tx, before.employeeId))
        .minus(before.amount)
        .plus(employeeMoves ? ZERO : amount);
      if (balanceAfter.isNegative()) {
        throw new BadRequestException(
          employeeMoves
            ? 'خُصم من مرتبات الموظف على هذه السلفة: لا تُنقل لموظف آخر'
            : 'المبلغ الجديد أقل مما خُصم بالفعل من المرتبات على السلف',
        );
      }
      const accountId = dto.accountId ?? before.accountId;
      const account = await egpPayingAccount(tx, accountId);
      assertMayRecordOn(actor, account, 'finance.payroll.manage');
      const bank = transferPayment(account, {
        paymentMethod: dto.paymentMethod !== undefined ? dto.paymentMethod : account.type === 'CASH' ? null : before.paymentMethod,
        reference: dto.reference !== undefined ? dto.reference : account.type === 'CASH' ? null : before.reference,
      });
      const advanceDate =
        dto.advanceDate !== undefined
          ? await openDate(tx, dto.advanceDate, 'تاريخ السلفة', actor)
          : before.advanceDate;
      const moneyChanged =
        !amount.equals(before.amount) ||
        accountId !== before.accountId ||
        advanceDate.getTime() !== before.advanceDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'ADVANCE', id, actor.id);
      const after = await tx.employeeAdvance.update({
        where: { id },
        data: {
          employeeId,
          amount,
          accountId,
          ...bank,
          beneficiaryId: await this.employeeAccount(
            tx,
            employeeId,
            account,
            employeeMoves ? (dto.beneficiaryId ?? null) : dto.beneficiaryId,
            employeeMoves ? null : before.beneficiaryId,
          ),
          advanceDate,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) {
        await this.ledger.post(tx, {
          accountId,
          direction: 'OUT',
          amount,
          date: advanceDate,
          source: 'ADVANCE',
          documentId: id,
          actorId: actor.id,
        });
      }
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'employee_advance',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.getAdvance(id);
  }

  /** One employee's advances and the salary deductions that repay them, with the running balance. */
  async advanceStatement(employeeId: number) {
    const employee = await this.findEmployee(this.prisma, employeeId);
    const [advances, salaries] = await Promise.all([
      this.prisma.employeeAdvance.findMany({
        where: { employeeId, approvalStatus: { not: 'CANCELLED' } },
        select: {
          id: true,
          amount: true,
          advanceDate: true,
          notes: true,
          approvalStatus: true,
        },
      }),
      this.prisma.salaryPayment.findMany({
        where: {
          employeeId,
          advanceDeduction: { gt: 0 },
          approvalStatus: { not: 'CANCELLED' },
        },
        select: {
          id: true,
          advanceDeduction: true,
          paymentDate: true,
          salaryMonth: true,
          approvalStatus: true,
        },
      }),
    ]);
    const lines = [
      ...advances.map((a) => ({
        kind: 'ADVANCE' as const,
        id: a.id,
        date: a.advanceDate,
        debit: a.amount,
        credit: ZERO,
        description: a.notes ?? 'سلفة',
        approvalStatus: a.approvalStatus,
      })),
      ...salaries.map((s) => ({
        kind: 'DEDUCTION' as const,
        id: s.id,
        date: s.paymentDate,
        debit: ZERO,
        credit: s.advanceDeduction,
        description: `خصم من مرتب ${s.salaryMonth.toISOString().slice(0, 7)}`,
        approvalStatus: s.approvalStatus,
      })),
    ].sort(
      (a, b) =>
        a.date.getTime() - b.date.getTime() || (a.kind === 'ADVANCE' ? -1 : 1),
    );
    let balance = ZERO;
    const withBalance = lines.map((l) => {
      balance = balance.plus(l.debit).minus(l.credit);
      return { ...l, balance };
    });
    return {
      employee: {
        id: employee.id,
        code: employee.code,
        fullName: employee.fullName,
      },
      lines: withBalance,
      totals: {
        advances: lines.reduce((s, l) => s.plus(l.debit), ZERO),
        deducted: lines.reduce((s, l) => s.plus(l.credit), ZERO),
        balance,
      },
    };
  }

  /** Employees who still owe advances, for the advances screen. */
  async balances() {
    const rows = await this.prisma.$queryRaw<
      {
        employee_id: number;
        full_name: string;
        code: string;
        advances: Prisma.Decimal;
        deducted: Prisma.Decimal;
      }[]
    >`
      SELECT e."id" AS "employee_id", e."full_name", e."code",
             coalesce(a."total", 0) AS "advances", coalesce(s."total", 0) AS "deducted"
        FROM "employees" e
        JOIN (SELECT "employee_id", sum("amount") AS "total" FROM "employee_advances" WHERE "approval_status" <> 'CANCELLED' GROUP BY 1) a
          ON a."employee_id" = e."id"
        LEFT JOIN (SELECT "employee_id", sum("advance_deduction") AS "total" FROM "salary_payments" WHERE "approval_status" <> 'CANCELLED' GROUP BY 1) s
          ON s."employee_id" = e."id"
       ORDER BY e."full_name"`;
    return rows.map((r) => ({
      employee: { id: r.employee_id, fullName: r.full_name, code: r.code },
      advances: r.advances,
      deducted: r.deducted,
      balance: new Prisma.Decimal(r.advances).minus(r.deducted),
    }));
  }

  // ───── shared ─────

  /** Advances paid minus what salaries have deducted. */
  private async advanceBalance(
    tx: Tx | PrismaService,
    employeeId: number,
  ): Promise<Prisma.Decimal> {
    const [advances, deducted] = await Promise.all([
      tx.employeeAdvance.aggregate({
        where: { employeeId, approvalStatus: { not: 'CANCELLED' } },
        _sum: { amount: true },
      }),
      tx.salaryPayment.aggregate({
        where: { employeeId, approvalStatus: { not: 'CANCELLED' } },
        _sum: { advanceDeduction: true },
      }),
    ]);
    return (advances._sum.amount ?? ZERO).minus(
      deducted._sum.advanceDeduction ?? ZERO,
    );
  }

  /**
   * The employee's own account or debit visa a bank payment went to: kept only when paid
   * from a bank; a newly chosen one must be the employee's and active.
   */
  private async employeeAccount(
    tx: Tx,
    employeeId: number,
    account: { type: string },
    given: number | null | undefined,
    before: number | null,
  ): Promise<number | null> {
    if (account.type === 'CASH') return null;
    if (given === undefined) return before;
    if (given === null || given === before) return given;
    const b = await tx.beneficiary.findUnique({ where: { id: given } });
    if (!b || b.employeeId !== employeeId) {
      throw new BadRequestException('الحساب المحوَّل إليه ليس من حسابات الموظف');
    }
    if (!b.isActive) throw new BadRequestException('هذا الحساب موقوف');
    return b.id;
  }

  private async lockEmployee(tx: Tx, id: number): Promise<Employee> {
    const [row] = await tx.$queryRaw<{ id: number }[]>`
      SELECT "id" FROM "employees" WHERE "id" = ${id} AND "deleted_at" IS NULL FOR UPDATE`;
    if (!row) throw new NotFoundException('الموظف غير موجود');
    return tx.employee.findUniqueOrThrow({ where: { id } });
  }

  private async findEmployee(
    db: Tx | PrismaService,
    id: number,
  ): Promise<Employee> {
    const employee = await db.employee.findFirst({
      where: { id, deletedAt: null },
    });
    if (!employee) throw new NotFoundException('الموظف غير موجود');
    return employee;
  }
}
