import { askIfDuplicate } from './duplicates';
import { idsLike } from '../common/arabic-search';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ExpenseCategory, ExpenseScope, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { claimDocument } from './document-version';
import {
  CreateExpenseDto,
  ExpensesQueryDto,
  UpdateExpenseDto,
} from './dto/expense.dto';
import { LedgerService } from './ledger.service';
import { decimal } from './money';
import {
  assertMayRecordOn,
  bankPayment,
  postBankCharges,
} from './bank-payment';
import { egpCashBox, egpPayingAccount } from './paying-account';

/** Paid by visa: no bank method, reference or charges. */
const NO_BANK = {
  paymentMethod: null,
  bankCharges: new Prisma.Decimal(0),
  reference: null,
};
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';
import { receiptHeld } from './receipts';
import { directLabel } from './direct-payments';

const TYPE = {
  select: { id: true, name: true, category: true, requiresReceipt: true },
} as const;
const HIDDEN_KEY = 'expenses.hiddenCategories';

/** The main items of the general expenses, in the order the office lists them. */
export const EXPENSE_CATEGORIES: Record<ExpenseCategory, string> = {
  GENERAL_EXPENSES: 'مصاريف عمومية',
  TRANSPORT: 'انتقالات',
  TIPS_DONATIONS: 'إكراميات وتبرعات',
  PETTY: 'نثريات',
  PURCHASES: 'مشتريات',
  COMMISSIONS: 'عمولات',
  BILLS_UTILITIES: 'فواتير ومرافق',
};

/**
 * General office expenses (petty cash included), paid in EGP from the cash box (the
 * treasury manager) or a bank account (the accountant, by transfer or cheque).
 */
@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  async types(scope: ExpenseScope = 'GENERAL') {
    const rows = await this.prisma.expenseType.findMany({
      where: { scope },
      select: {
        id: true,
        name: true,
        category: true,
        notBillable: true,
        requiresReceipt: true,
        isActive: true,
        _count: {
          select: {
            generalExpenses: true,
            custodyItems: true,
            cardPayments: true,
          },
        },
        settlementItem: { select: { id: true } },
      },
      orderBy: { name: 'asc' },
    });
    // a shipment item named by another list: renamed there, not here
    const named =
      scope === 'SHIPMENT'
        ? await this.namedElsewhere(rows.map((r) => r.name))
        : new Map();
    return rows.map(({ _count, settlementItem, ...r }) => ({
      ...r,
      uses: _count.generalExpenses + _count.custodyItems + _count.cardPayments,
      ...(scope === 'SHIPMENT'
        ? {
            namedBy: settlementItem
              ? 'إيصالات تصفية المستخلص / العروض'
              : (named.get(r.name) ?? null),
          }
        : {}),
    }));
  }

  /** The shipment items whose name another list gives them: the transfer purposes, the direct payments. */
  private async namedElsewhere(names: string[]): Promise<Map<string, string>> {
    const purposes = await this.prisma.transferPurpose.findMany({
      where: { name: { in: names } },
      select: { name: true },
    });
    const out = new Map<string, string>(
      purposes.map((p) => [p.name, 'أغراض التحويل']),
    );
    for (const h of ['BANK_TRANSFER', 'WAY_OUT', 'CUSTOMS_DUTY'])
      if (names.includes(directLabel(h)))
        out.set(directLabel(h), 'نوع الدفع المباشر');
    return out;
  }

  /** A new shipment item (the fixed lists screen). */
  async createShipmentType(actor: AuthUser, name: string) {
    const clean = name.replace(/\s+/g, ' ').trim();
    return this.prisma.$transaction(async (tx) => {
      const exists = await tx.expenseType.findUnique({
        where: { scope_name: { scope: 'SHIPMENT', name: clean } },
      });
      if (exists) throw new BadRequestException(`«${clean}» موجود في القائمة`);
      const created = await tx.expenseType.create({
        data: { scope: 'SHIPMENT', name: clean },
        select: { id: true, name: true, notBillable: true, isActive: true },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'expense_type',
          entityId: created.id,
          after: created,
        },
        tx,
      );
      return created;
    });
  }

  /**
   * A shipment item renamed or stopped (off the pickers, kept on the old lines). One
   * named by another list is renamed there: a transfer would bring the old name back.
   */
  async updateShipmentType(
    actor: AuthUser,
    id: number,
    dto: { name?: string; isActive?: boolean; notBillable?: boolean },
  ) {
    if (
      dto.notBillable !== undefined &&
      dto.name === undefined &&
      dto.isActive === undefined
    )
      return this.setNotBillable(actor, id, dto.notBillable);
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.expenseType.findUnique({
        where: { id },
        include: { settlementItem: { select: { id: true } } },
      });
      if (!before || before.scope !== 'SHIPMENT')
        throw new NotFoundException('البند ليس من بنود الشحنة');
      const name = dto.name?.replace(/\s+/g, ' ').trim();
      if (name !== undefined && name !== before.name) {
        const by = before.settlementItem
          ? 'إيصالات تصفية المستخلص / العروض'
          : (await this.namedElsewhere([before.name])).get(before.name);
        if (by)
          throw new BadRequestException(
            `اسم «${before.name}» يأتي من قائمة «${by}»: غيّره من هناك`,
          );
        const exists = await tx.expenseType.findUnique({
          where: { scope_name: { scope: 'SHIPMENT', name } },
        });
        if (exists) throw new BadRequestException(`«${name}» موجود في القائمة`);
      }
      const after = await tx.expenseType.update({
        where: { id },
        data: { name, isActive: dto.isActive, notBillable: dto.notBillable },
        select: { id: true, name: true, notBillable: true, isActive: true },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'expense_type',
          entityId: id,
          before: {
            name: before.name,
            isActive: before.isActive,
            notBillable: before.notBillable,
          },
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** Deletes a shipment item nothing was recorded on; one in use is stopped instead. */
  async removeShipmentType(actor: AuthUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.expenseType.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              generalExpenses: true,
              custodyItems: true,
              cardPayments: true,
            },
          },
          settlementItem: { select: { id: true } },
        },
      });
      if (!before || before.scope !== 'SHIPMENT')
        throw new NotFoundException('البند ليس من بنود الشحنة');
      const used =
        before._count.generalExpenses +
        before._count.custodyItems +
        before._count.cardPayments;
      if (used)
        throw new ConflictException({
          code: 'IN_USE',
          uses: used,
          message: `«${before.name}» مسجّل على ${used} سطر في العهد والتصفيات، فلا يُحذف حتى لا يضيع من الكشوف: أوقفه بدلاً من الحذف`,
        });
      if (before.settlementItem)
        throw new BadRequestException(
          `«${before.name}» من قائمة «إيصالات تصفية المستخلص / العروض»: احذفه من هناك`,
        );
      await tx.expenseType.delete({ where: { id } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'expense_type',
          entityId: id,
          before: { name: before.name, notBillable: before.notBillable },
        },
        tx,
      );
    });
  }

  /** A shipment item billed to the client or not (إكراميات): the lines entered from now on. */
  async setNotBillable(actor: AuthUser, id: number, notBillable: boolean) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.expenseType.findUnique({ where: { id } });
      if (!before || before.scope !== 'SHIPMENT')
        throw new NotFoundException('البند ليس من بنود الشحنة');
      const after = await tx.expenseType.update({
        where: { id },
        data: { notBillable },
        select: { id: true, name: true, category: true, notBillable: true },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'expense_type',
          entityId: id,
          before: { notBillable: before.notBillable },
          after: { notBillable },
        },
        tx,
      );
      return after;
    });
  }

  /** The main items taken off the list (the fixed lists screen): kept in the books, not offered. */
  async hiddenCategories(
    db: Tx | PrismaService = this.prisma,
  ): Promise<ExpenseCategory[]> {
    const row = await db.setting.findUnique({ where: { key: HIDDEN_KEY } });
    return Array.isArray(row?.value) ? (row.value as ExpenseCategory[]) : [];
  }

  async categories() {
    const hidden = await this.hiddenCategories();
    return (Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map(
      (key) => ({
        key,
        label: EXPENSE_CATEGORIES[key],
        hidden: hidden.includes(key),
      }),
    );
  }

  /** Takes a main item off the list, once nothing is left under it; or brings it back. */
  async setCategoryHidden(
    actor: AuthUser,
    key: ExpenseCategory,
    hide: boolean,
  ) {
    if (!(key in EXPENSE_CATEGORIES))
      throw new NotFoundException('البند الرئيسي غير موجود');
    return this.prisma.$transaction(async (tx) => {
      if (hide) {
        const under = await tx.expenseType.count({
          where: { scope: 'GENERAL', category: key },
        });
        if (under)
          throw new BadRequestException(
            `تحت «${EXPENSE_CATEGORIES[key]}» ${under} بند فرعي، احذفها أولاً`,
          );
      }
      const before = await this.hiddenCategories(tx);
      const after = hide
        ? [...new Set([...before, key])]
        : before.filter((k) => k !== key);
      await tx.setting.upsert({
        where: { key: HIDDEN_KEY },
        create: { key: HIDDEN_KEY, value: after },
        update: { value: after },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: hide ? 'DELETE' : 'RESTORE',
          entity: 'expense_category',
          entityId: key,
          before: { hidden: before },
          after: { hidden: after },
        },
        tx,
      );
      return this.categories();
    });
  }

  /** Deletes a sub item no expense was ever recorded on. */
  async removeType(actor: AuthUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.expenseType.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              generalExpenses: true,
              custodyItems: true,
              cardPayments: true,
            },
          },
          settlementItem: { select: { id: true } },
        },
      });
      if (!before || before.scope !== 'GENERAL')
        throw new NotFoundException('البند غير موجود');
      const used =
        before._count.generalExpenses +
        before._count.custodyItems +
        before._count.cardPayments;
      if (used || before.settlementItem)
        throw new BadRequestException(
          `«${before.name}» مسجّل عليه ${used} مصروف، ولا يمكن حذفه حفاظاً على التقارير والحسابات القديمة`,
        );
      await tx.expenseType.delete({ where: { id } });
      const { _count, settlementItem, ...snapshot } = before;
      void _count;
      void settlementItem;
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'expense_type',
          entityId: id,
          before: snapshot,
        },
        tx,
      );
    });
  }

  private async assertCategoryOpen(tx: Tx, category: ExpenseCategory) {
    if ((await this.hiddenCategories(tx)).includes(category))
      throw new BadRequestException(
        `«${EXPENSE_CATEGORIES[category]}» حُذف من القائمة`,
      );
  }

  /** A new item on the fixed list of general expenses (the fixed lists screen). */
  async createType(
    actor: AuthUser,
    name: string,
    category: ExpenseCategory = 'GENERAL_EXPENSES',
    requiresReceipt = true,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertCategoryOpen(tx, category);
      const clean = name.replace(/\s+/g, ' ').trim();
      const exists = await tx.expenseType.findUnique({
        where: { scope_name: { scope: 'GENERAL', name: clean } },
      });
      if (exists) throw new BadRequestException(`«${clean}» موجود في القائمة`);
      const created = await tx.expenseType.create({
        data: { scope: 'GENERAL', name: clean, category, requiresReceipt },
        select: TYPE.select,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'expense_type',
          entityId: created.id,
          after: created,
        },
        tx,
      );
      return created;
    });
  }

  /** Moves a general expense type under another main item, or renames it. */
  async setCategory(
    actor: AuthUser,
    id: number,
    category?: ExpenseCategory,
    name?: string,
    requiresReceipt?: boolean,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.expenseType.findUnique({ where: { id } });
      if (!before || before.scope !== 'GENERAL')
        throw new NotFoundException('نوع المصروف غير موجود');
      const clean = name?.replace(/\s+/g, ' ').trim();
      if (clean && clean !== before.name) {
        const taken = await tx.expenseType.findUnique({
          where: { scope_name: { scope: 'GENERAL', name: clean } },
        });
        if (taken) throw new BadRequestException(`«${clean}» موجود في القائمة`);
      }
      const after = await tx.expenseType.update({
        where: { id },
        data: { category, name: clean || undefined, requiresReceipt },
        select: TYPE.select,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'expense_type',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  private async where(
    q: ExpensesQueryDto,
  ): Promise<Prisma.GeneralExpenseWhereInput> {
    return {
      expenseTypeId: q.expenseTypeId,
      expenseType: q.category ? { category: q.category } : undefined,
      approvalStatus: q.status,
      expenseDate: { gte: q.from, lte: q.to },
      // the payee or the receipt number, the Arabic letter forms loose (احمد = أحمد)
      id: q.payee?.trim()
        ? {
            in: await idsLike(
              this.prisma,
              'general_expenses',
              ['payee', 'receipt_no'],
              q.payee,
            ),
          }
        : undefined,
    };
  }

  async list(q: ExpensesQueryDto) {
    const where = await this.where(q);
    return this.prisma
      .$transaction([
        this.prisma.generalExpense.findMany({
          where,
          include: {
            expenseType: TYPE,
            createdBy: { select: { id: true, email: true } },
          },
          orderBy: { id: 'desc' },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
        }),
        this.prisma.generalExpense.count({ where }),
      ])
      .then(([items, total]) => ({
        items,
        total,
        page: q.page,
        pageSize: q.pageSize,
      }));
  }

  /** The report: totals per main item, per type and per payee for the filter, and the grand total. */
  async report(q: ExpensesQueryDto) {
    // a cancelled expense is not spent
    const where: Prisma.GeneralExpenseWhereInput = {
      AND: [await this.where(q), { approvalStatus: { not: 'CANCELLED' } }],
    };
    const [byType, byPayee, sum, types, charges] = await Promise.all([
      this.prisma.generalExpense.groupBy({
        by: ['expenseTypeId'],
        where,
        _sum: { amount: true },
        _count: true,
        orderBy: { _sum: { amount: 'desc' } },
      }),
      this.prisma.generalExpense.groupBy({
        by: ['payee'],
        where,
        _sum: { amount: true },
        _count: true,
        orderBy: { _sum: { amount: 'desc' } },
        take: 20,
      }),
      this.prisma.generalExpense.aggregate({
        where,
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.expenseType.findMany({
        where: { scope: 'GENERAL' },
        select: TYPE.select,
      }),
      this.prisma.generalExpense.aggregate({
        where,
        _sum: { bankCharges: true },
      }),
    ]);
    const type = (id: number) => types.find((t) => t.id === id);
    const categories = new Map<
      ExpenseCategory,
      { total: Prisma.Decimal; count: number }
    >();
    for (const t of byType) {
      const category = type(t.expenseTypeId)?.category ?? 'GENERAL_EXPENSES';
      const c = categories.get(category) ?? {
        total: new Prisma.Decimal(0),
        count: 0,
      };
      c.total = c.total.plus(t._sum.amount ?? 0);
      c.count += t._count;
      categories.set(category, c);
    }
    return {
      total: sum._sum.amount ?? new Prisma.Decimal(0),
      count: sum._count,
      /** The bank charges paid with these expenses, apart from the items. */
      bankCharges: charges._sum.bankCharges ?? new Prisma.Decimal(0),
      byCategory: [...categories.entries()]
        .map(([category, c]) => ({
          category,
          label: EXPENSE_CATEGORIES[category],
          total: c.total,
          count: c.count,
        }))
        .sort((a, b) => b.total.comparedTo(a.total)),
      byType: byType.map((t) => ({
        expenseType: {
          id: t.expenseTypeId,
          name: type(t.expenseTypeId)?.name ?? '',
          category: type(t.expenseTypeId)?.category ?? null,
        },
        total: t._sum.amount,
        count: t._count,
      })),
      byPayee: byPayee.map((p) => ({
        payee: p.payee,
        total: p._sum.amount,
        count: p._count,
      })),
    };
  }

  async get(id: number) {
    const expense = await this.prisma.generalExpense.findUnique({
      where: { id },
      include: {
        expenseType: TYPE,
        account: {
          select: { id: true, name: true, type: true, currency: true },
        },
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!expense) throw new NotFoundException('المصروف غير موجود');
    return expense;
  }

  async create(
    actor: AuthUser,
    dto: CreateExpenseDto,
    /** a payment made from another screen (عمولات التوكيلات): no receipt asked, and what it paid linked in the same transaction */
    opts: {
      noReceipt?: boolean;
      paid?: (tx: Tx, expenseId: number) => Promise<void>;
    } = {},
  ) {
    const id = await this.prisma.$transaction(async (tx) => {
      const account = dto.accountId
        ? await egpPayingAccount(tx, dto.accountId)
        : await egpCashBox(tx);
      // a visa: recorded as a bank's is, with no method, reference or charges
      assertMayRecordOn(
        actor,
        account.type === 'CARD' ? { type: 'BANK' } : account,
        'finance.expenses.manage',
      );
      const bank =
        account.type === 'CARD' ? NO_BANK : bankPayment(account, dto);
      const type = await this.typeFor(
        tx,
        dto.expenseType,
        dto.category,
        can(actor, 'finance.expenses.manage'),
      );
      const needsReceipt = type.requiresReceipt && !opts.noReceipt;
      if (needsReceipt && dto.receiptHeld !== false && !dto.receiptNo)
        throw new BadRequestException(
          `«${type.name}» يحتاج رقم الإيصال (أو أزل «الإيصال الأصلي معي»)`,
        );
      const expenseDate = await openDate(tx, dto.expenseDate, 'تاريخ المصروف');
      // the same amount to the same payee on the same day: asked, not refused
      const [twin] = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "general_expenses"
         WHERE "expense_date" = ${expenseDate}::date AND "amount" = ${decimal(dto.amount)}
           AND replace(hl_norm("payee"), ' ', '') = replace(hl_norm(${dto.payee ?? ''}), ' ', '')
           AND "approval_status" <> 'CANCELLED'
         LIMIT 1`;
      askIfDuplicate(
        twin
          ? `مصروف #${twin.id} بنفس المبلغ لنفس الجهة مسجّل في نفس اليوم`
          : null,
        dto.confirmDuplicate,
      );
      const expense = await tx.generalExpense.create({
        data: {
          expenseTypeId: type.id,
          payee: dto.payee,
          amount: decimal(dto.amount),
          receiptNo: dto.receiptNo?.toUpperCase() ?? null,
          // an item with no receipt to wait for: never «بانتظار الإيصال»
          ...receiptHeld(needsReceipt ? dto.receiptHeld : true, null, actor.id),
          expenseDate,
          accountId: account.id,
          notes: dto.notes,
          ...bank,
          createdById: actor.id,
        },
      });
      await this.post(tx, expense, actor.id);
      if (opts.paid) await opts.paid(tx, expense.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'general_expense',
          entityId: expense.id,
          after: expense,
        },
        tx,
      );
      return expense.id;
    });
    return this.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdateExpenseDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'EXPENSE', id, dto.version);
      const before = await tx.generalExpense.findUniqueOrThrow({
        where: { id },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.expenseDate);
      // a correction of the account it was paid from: its own method and charges
      const accountMoves =
        dto.accountId !== undefined && dto.accountId !== before.accountId;
      const account = accountMoves
        ? await egpPayingAccount(tx, dto.accountId!)
        : await tx.moneyAccount.findUniqueOrThrow({
            where: { id: before.accountId },
          });
      if (accountMoves)
        assertMayRecordOn(
          actor,
          account.type === 'CARD' ? { type: 'BANK' } : account,
          'finance.expenses.manage',
        );
      const bank =
        account.type === 'CARD'
          ? NO_BANK
          : bankPayment(
              account,
              accountMoves && account.type !== 'BANK'
                ? dto
                : {
                    paymentMethod:
                      dto.paymentMethod !== undefined
                        ? dto.paymentMethod
                        : before.paymentMethod,
                    reference:
                      dto.reference !== undefined
                        ? dto.reference
                        : before.reference,
                    bankCharges:
                      dto.bankCharges !== undefined
                        ? dto.bankCharges
                        : before.bankCharges,
                  },
            );
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const expenseDate =
        dto.expenseDate !== undefined
          ? await openDate(tx, dto.expenseDate, 'تاريخ المصروف', actor)
          : before.expenseDate;
      const moneyChanged =
        accountMoves ||
        !amount.equals(before.amount) ||
        !bank.bankCharges.equals(before.bankCharges) ||
        expenseDate.getTime() !== before.expenseDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'EXPENSE', id, actor.id);
      const type = dto.expenseType
        ? await this.typeFor(
            tx,
            dto.expenseType,
            dto.category,
            can(actor, 'finance.expenses.manage'),
          )
        : await tx.expenseType.findUniqueOrThrow({
            where: { id: before.expenseTypeId },
          });
      // an item that needs a receipt: its number while the original is in hand
      if (
        type.requiresReceipt &&
        !(dto.receiptNo ?? before.receiptNo) &&
        (dto.receiptHeld ?? before.receiptHeld)
      )
        throw new BadRequestException('اكتب رقم الإيصال');
      const after = await tx.generalExpense.update({
        where: { id },
        data: {
          expenseTypeId: dto.expenseType ? type.id : undefined,
          payee: dto.payee,
          amount,
          receiptNo: dto.receiptNo?.toUpperCase(),
          // no receipt to wait for on this item: a pending one is closed
          ...receiptHeld(
            type.requiresReceipt ? dto.receiptHeld : true,
            before,
            actor.id,
          ),
          expenseDate,
          accountId: account.id,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...bank,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) await this.post(tx, after, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'general_expense',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * The type by name (spacing ignored). A new name joins the list under the main item
   * given with it; an existing one keeps its own.
   */
  /** A type by its name; a new one is added only by who may write free text (not the accountant). */
  private async typeFor(
    tx: Tx,
    name: string,
    category?: ExpenseCategory,
    mayAdd = true,
  ) {
    const clean = name.replace(/\s+/g, ' ').trim();
    const found = await tx.expenseType.findUnique({
      where: { scope_name: { scope: 'GENERAL', name: clean } },
    });
    if (found) return found;
    if (!mayAdd)
      throw new BadRequestException(
        `«${clean}» غير موجود في قائمة بنود المصروفات. تُضاف البنود من «القوائم الثابتة»`,
      );
    // the items stand on their own: a new one goes to the general expenses account
    return tx.expenseType.create({
      data: {
        scope: 'GENERAL',
        name: clean,
        category: category ?? 'GENERAL_EXPENSES',
      },
    });
  }

  /** The expense's line, and the bank's charges as a second line on the same account. */
  private async post(
    tx: Tx,
    e: {
      id: number;
      accountId: number;
      amount: Prisma.Decimal;
      bankCharges: Prisma.Decimal;
      expenseDate: Date;
    },
    actorId: number,
  ) {
    const line = {
      accountId: e.accountId,
      date: e.expenseDate,
      source: 'EXPENSE' as const,
      documentId: e.id,
      actorId,
    };
    const of = await this.ledger.post(tx, {
      ...line,
      direction: 'OUT',
      amount: e.amount,
    });
    await postBankCharges(this.ledger, tx, {
      ...line,
      charges: e.bankCharges,
      of,
    });
  }
}
