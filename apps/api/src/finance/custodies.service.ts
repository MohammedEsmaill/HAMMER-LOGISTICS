import { checkItemRepeats } from './settlement-repeats';
import { assertNotSpecial } from '../shipments/special-case';
import { alertUsers, usersWithPermission } from '../inbox/alert-users';
import { idsLike } from '../common/arabic-search';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Custody, CustodyHolder, Prisma, ReceiptKind } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { directClearerCustodyOn } from '../settings/settings.service';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import {
  assertMayRecordOn,
  bankPayment,
  postBankCharges,
} from './bank-payment';
import { factoryItemPrices } from './factory-prices';
import { payableBeneficiary } from './beneficiaries.service';
import { ClearerFeesService, feeContainers } from './clearer-fees.service';
import { nextCustodyNo } from './custody-number';
import { ClearerSettlementsService } from './clearer-settlements.service';
import { egpCashBox } from './paying-account';
import { custodyMessage } from './clearer-messages';
import { claimDocument } from './document-version';
import {
  CustodiesQueryDto,
  CustodyItemDto,
  IssueCustodyDto,
  SettleCustodyDto,
  UpdateIssueDto,
} from './dto/custody.dto';
import { LedgerService } from './ledger.service';
import { markNotBillable } from './billing';
import {
  directLabel,
  DUTY_LABEL,
  isDirect,
  receiptMissing,
} from './direct-payments';
import { heldByNumber, receiptHeld, receiptKey } from './receipts';
import { issueSupplementary } from './supplementary';
import { decimal, formatAmount } from './money';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';

const ZERO = new Prisma.Decimal(0);
/** a clearer's custodies on one shipment */
export const MAX_CLEARER_CUSTODIES = 3;
/** from this many open custodies, another one is confirmed first */
export const MANY_OPEN_CUSTODIES = 25;

const BILLED_REFUSED =
  'صدرت فواتير هذه الشحنة، ولا يُسجَّل عليها إلا تحويلات الخطوط الملاحية (تحويل بنكي أو سداد مندوب)';

/** The shipment's invoices are issued (waiting or finished). */
async function billedAccount(tx: Tx, shipmentId: number) {
  const account = await tx.shipmentAccount.findUnique({
    where: { shipmentId },
    select: { status: true },
  });
  return !!account && account.status !== 'OPEN';
}

/** A transfer billed on an invoice is changed only once that invoice is gone. */
async function assertNotInvoiced(tx: Tx, custodyId: number) {
  const items = await tx.custodyItem.findMany({
    where: { custodyId },
    select: { id: true },
  });
  const line = await tx.invoiceLine.findFirst({
    where: {
      custodyItemId: { in: items.map((i) => i.id) },
      invoice: { voidedAt: null },
    },
    select: { invoice: { select: { invoiceNo: true } } },
  });
  if (line)
    throw new BadRequestException(
      `هذا التحويل على الفاتورة ${line.invoice.invoiceNo}: امسحها أو أعد فتح الحساب أولاً`,
    );
}

async function assertAccountOpen(tx: Tx, shipmentId: number) {
  const account = await tx.shipmentAccount.findUnique({
    where: { shipmentId },
  });
  if (account?.status === 'FINISHED' || account?.status === 'ISSUED') {
    throw new BadRequestException(
      account.status === 'ISSUED'
        ? 'صدرت فواتير الشحنة وهي بانتظار الاعتماد: لا يمكن صرف عهدة عليها أو تصفيتها'
        : 'حساب الشحنة منتهٍ، يجب فتحه أولاً لصرف عهدة عليها أو تصفيتها',
    );
  }
}

/** Where each purpose of «أغراض التحويل» is offered, by holder type. */
const PURPOSE_FLAG = {
  AGENT: 'forAgent',
  WAY_OUT: 'forUsd',
  BANK_TRANSFER: 'forShippingLine',
} as const;

/** What each holder type may be used for, paid from, and whether it may overspend (spec section 11). */
const HOLDERS: Record<
  CustodyHolder,
  {
    /** recorded for a purpose of «أغراض التحويل» */
    purposes: boolean;
    /** false: a purpose may be given (from the list) but need not be */
    purposeRequired?: boolean;
    overspend: boolean;
    label: string;
  }
> = {
  AGENT: {
    purposes: true,
    overspend: false,
    label: 'مندوب توكيلات',
  },
  // the USD cash box's spend on a shipment: on the shipment's account at once, no settlement
  WAY_OUT: {
    purposes: true,
    overspend: false,
    label: 'معاملة دولاري',
  },
  CLEARER: {
    purposes: false,
    overspend: true,
    label: 'مستخلص',
  },
  // a transfer to a shipping line: its charges, for one of the purposes
  BANK_TRANSFER: {
    purposes: true,
    purposeRequired: false,
    overspend: false,
    label: 'تحويل بنكي',
  },
  // the customs duties paid on the single window: once per shipment, closed when recorded
  CUSTOMS_DUTY: {
    purposes: false,
    overspend: false,
    label: DUTY_LABEL,
  },
};

const INCLUDE = {
  shipment: {
    select: {
      id: true,
      fileNo: true,
      clearerId: true,
      client: { select: { id: true, name: true } },
    },
  },
  agent: { select: { id: true, fullName: true, code: true } },
  clearer: { select: { id: true, fullName: true } },
  sourceAccount: {
    select: { id: true, name: true, type: true, currency: true },
  },
  beneficiary: {
    select: {
      id: true,
      name: true,
      kind: true,
      bankName: true,
      accountNumber: true,
    },
  },
  rep: { select: { id: true, name: true } },
  purpose: { select: { id: true, name: true } },
  settledBy: { select: { id: true, email: true } },
  computedFee: { select: { id: true, amount: true } },
} as const;

export interface DuplicateReceipt {
  receiptNo: string;
  custodyNo: string;
  fileNo: string;
}

/**
 * Custodies (spec section 11): the only way an expense reaches a shipment. Issued from
 * the cash box (or paid straight from a bank), settled once with its items: the rest
 * comes back, or a clearer's overspend is paid out; the balances move at both times.
 */
interface ResolvedItem {
  expenseTypeId: number;
  settlementItemId: number | null;
  quantity: number;
  amount: Prisma.Decimal;
  receiptNo: string | null;
  receiptKind: ReceiptKind | null;
  description: string | null;
  /** «الإيصال الأصلي معي» as sent (left out: as it was) */
  receiptHeld?: boolean;
  /** kept off the client's statement on its own (else by its expense type) */
  notBillable?: boolean;
}

@Injectable()
export class CustodiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly fees: ClearerFeesService,
    private readonly audit: AuditService,
    private readonly settlements: ClearerSettlementsService,
  ) {}

  async list(q: CustodiesQueryDto) {
    const term = q.search?.trim().toUpperCase().replace(/\s+/g, '');
    const amount = q.search ? Number(q.search.replace(/,/g, '')) : NaN;
    const where: Prisma.CustodyWhereInput = {
      // a transfer to a shipping line is not a custody
      directTransfer: false,
      shipmentId: q.shipmentId,
      status: q.status,
      holderType: q.holderType,
      clearerId: q.clearerId,
      agentEmployeeId: q.agentEmployeeId,
      approvalStatus: q.approvalStatus,
      ...(q.search
        ? {
            OR: [
              { custodyNo: { contains: term } },
              { shipment: { fileNo: { contains: term } } },
              // who holds it: the clearer or the employee, the Arabic letter forms loose
              {
                clearerId: {
                  in: await idsLike(
                    this.prisma,
                    'clearers',
                    ['full_name'],
                    q.search,
                  ),
                },
              },
              {
                agentEmployeeId: {
                  in: await idsLike(
                    this.prisma,
                    'employees',
                    ['full_name'],
                    q.search,
                  ),
                },
              },
              ...(Number.isFinite(amount) && amount > 0
                ? [{ amount: new Prisma.Decimal(amount) }]
                : []),
            ],
          }
        : {}),
    };
    return this.prisma
      .$transaction([
        this.prisma.custody.findMany({
          where,
          include: {
            ...INCLUDE,
            createdBy: { select: { id: true, email: true } },
          },
          orderBy: { id: 'desc' },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
        }),
        this.prisma.custody.count({ where }),
      ])
      .then(([items, total]) => ({
        items,
        total,
        page: q.page,
        pageSize: q.pageSize,
      }));
  }

  async get(id: number) {
    const custody = await this.prisma.custody.findUnique({
      where: { id },
      include: {
        ...INCLUDE,
        items: {
          orderBy: { lineNo: 'asc' },
          include: { expenseType: { select: { id: true, name: true } } },
        },
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!custody) throw new NotFoundException('العهدة غير موجودة');
    const [shipment, usedElsewhere] = await Promise.all([
      this.prisma.shipment.findUniqueOrThrow({
        where: { id: custody.shipmentId },
        select: {
          mode: true,
          loadType: true,
          containersCount: true,
          direction: true,
          customsRegime: true,
          factoryId: true,
        },
      }),
      // price-list items already on the shipment's other custodies: once per shipment
      this.prisma.custodyItem.findMany({
        where: {
          settlementItemId: { not: null },
          custody: { shipmentId: custody.shipmentId, id: { not: custody.id } },
        },
        select: { settlementItemId: true },
      }),
    ]);
    // the shipment's factory prices for the settlement items (the default where none)
    const prices = await factoryItemPrices(this.prisma, shipment.factoryId);
    return {
      ...custody,
      itemPrices: [...prices.entries()].map(([settlementItemId, price]) => ({
        settlementItemId,
        price,
      })),
      shipmentContainers: feeContainers(shipment),
      usedSettlementItemIds: usedElsewhere.map((u) => u.settlementItemId!),
      duplicateReceipts: await this.duplicateReceipts(this.prisma, custody.id),
    };
  }

  async issue(actor: AuthUser, dto: IssueCustodyDto) {
    // a clearer's custody comes from a request («طلب عهدة») unless the CEO allows it here
    if (
      dto.holderType === 'CLEARER' &&
      !(await directClearerCustodyOn(this.prisma))
    )
      throw new BadRequestException(
        'صرف عهدة المستخلص مباشرة مقفول: تُطلب من صفحة الشحنة («طلب عهدة») ويصرفها المراجع العام',
      );
    const id = await this.prisma.$transaction((tx) =>
      this.issueIn(tx, actor, dto),
    );
    return this.get(id);
  }

  /**
   * Gives a custody inside the caller's transaction. `reviewer`: the general auditor
   * giving a clearer's custody asked for from the shipment («طلب عهدة»): he may pay
   * from any account, and his giving it is its review (the accounts manager approves).
   */
  async issueIn(
    tx: Tx,
    actor: AuthUser,
    dto: IssueCustodyDto,
    opts: { reviewer?: boolean } = {},
  ): Promise<number> {
    const rule = HOLDERS[dto.holderType];
    const shipment = await tx.shipment.findUnique({
      where: { id: dto.shipmentId },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    await assertNotSpecial(tx, shipment.id, 'عهد ولا تحويلات');
    // billed already: only a transfer to a shipping line, on a supplementary STATEMENT
    const billed = await billedAccount(tx, shipment.id);
    if (billed && dto.holderType !== 'BANK_TRANSFER')
      throw new BadRequestException(BILLED_REFUSED);
    // a supplementary invoice is issued on it at once: its receipt must be in hand
    if (billed && dto.receiptHeld === false)
      throw new BadRequestException(
        'صدرت فواتير هذه الشحنة: لا يُسجَّل عليها تحويل إلا والإيصال الأصلي معك',
      );
    if (billed && !dto.confirmBilled)
      throw new ConflictException(
        'صدرت فواتير هذه الشحنة: سيُضاف التحويل في فاتورة استكمالية جديدة بدون ضريبة. أكّد للمتابعة',
      );
    if (dto.holderType === 'CUSTOMS_DUTY')
      await this.assertNoDuty(tx, shipment.id);
    if (dto.holderType === 'CLEARER')
      await this.assertClearerRoom(tx, shipment, !!dto.confirmed);
    else if (dto.prior)
      throw new BadRequestException('العهدة السابقة للمستخلص فقط');
    // a clearer's custody has no purpose: whatever is sent is dropped
    if (dto.holderType === 'CLEARER') dto.purposeId = undefined;
    if (rule.purposes && !dto.purposeId && rule.purposeRequired !== false)
      throw new BadRequestException(`اختر الغرض المناسب لعهدة ${rule.label}`);
    if (!rule.purposes && dto.purposeId)
      throw new BadRequestException(`عهدة ${rule.label} ليس لها غرض`);
    if (dto.purposeId)
      await this.assertPurpose(tx, dto.holderType, dto.purposeId);
    const holder = await this.holderFields(tx, dto, shipment.clearerId);
    // عهدة سابقة: given before the system, no money moves now (the cash box only names it)
    if (dto.prior) {
      dto.bankAccountId = undefined;
      dto.beneficiaryId = undefined;
      dto.paymentMethod = undefined;
      dto.bankCharges = undefined;
      dto.transferRef = undefined;
    }
    const account = dto.prior
      ? await egpCashBox(tx)
      : await this.sourceAccount(tx, dto);
    if (dto.prior) {
      if (
        !can(actor, 'finance.custody.manage') &&
        !can(actor, 'finance.bank.record')
      )
        throw new ForbiddenException('ليس لديك صلاحية لهذا الإجراء');
    } else if (!opts.reviewer)
      assertMayRecordOn(actor, account, 'finance.custody.manage');
    // paid by bank: the external account it went to (a clearer's own account for his
    // custody); the customs duties go to the customs authority, named by the receipt
    if (account.type === 'BANK' && dto.holderType !== 'CUSTOMS_DUTY') {
      if (!dto.beneficiaryId)
        throw new BadRequestException(
          dto.holderType === 'CLEARER'
            ? 'اختر حساب المستخلص الذي ستحوّل إليه'
            : 'اختر الحساب المستلم (المستفيد)',
        );
      await payableBeneficiary(
        tx,
        dto.beneficiaryId,
        dto.holderType === 'CLEARER' ? holder.clearerId! : undefined,
      );
    } else if (dto.beneficiaryId) {
      throw new BadRequestException('المستفيد للصرف من البنك فقط');
    }
    // a shipping line is paid by bank transfer: it takes no cheques
    if (dto.holderType === 'BANK_TRANSFER' && dto.paymentMethod === 'CHEQUE')
      throw new BadRequestException(
        'التحويل لخط ملاحي بالتحويل البنكي فقط، ولا يُقبل بشيك',
      );
    // a transfer to a shipping line pays one receipt of the agency's, a USD spend one
    // receipt: either is closed on it (no settlement)
    const direct = isDirect(dto.holderType);
    // the receipt's number may wait for the original (written when it comes)
    if (direct && !dto.receiptNo && dto.receiptHeld !== false)
      throw new BadRequestException(receiptMissing(dto.holderType));
    if (dto.repId !== undefined) {
      if (dto.holderType !== 'BANK_TRANSFER')
        throw new BadRequestException(
          'السداد بفيزا المندوب للتحويل لخط ملاحي فقط',
        );
      await this.assertRep(tx, dto.repId);
    }
    const bank = bankPayment(account, {
      paymentMethod: dto.paymentMethod,
      bankCharges: dto.bankCharges,
      reference: dto.transferRef,
    });
    const custody = await tx.custody.create({
      data: {
        custodyNo: await nextCustodyNo(
          tx,
          undefined,
          dto.holderType === 'BANK_TRANSFER'
            ? 'TL'
            : dto.holderType === 'WAY_OUT'
              ? 'UD'
              : dto.holderType === 'CUSTOMS_DUTY'
                ? 'CD'
                : 'CU',
        ),
        directTransfer: direct,
        repId: dto.repId ?? null,
        shipmentId: shipment.id,
        holderType: dto.holderType,
        ...holder,
        purposeId: dto.purposeId ?? null,
        sourceAccountId: account.id,
        beneficiaryId: dto.beneficiaryId ?? null,
        transferRef: bank.reference,
        paymentMethod: bank.paymentMethod,
        bankCharges: bank.bankCharges,
        // only a transfer billed on its receipt carries them to the client
        chargesOnClient: direct ? (dto.chargesOnClient ?? true) : true,
        currency: account.currency,
        amount: decimal(dto.amount),
        issueDate: await openDate(tx, dto.issueDate, 'تاريخ الصرف'),
        notes: dto.notes,
        prior: !!dto.prior,
        createdById: actor.id,
      },
    });
    if (!custody.prior) await this.postIssue(tx, custody, actor.id);
    if (direct) {
      await this.closeTransfer(
        tx,
        custody,
        dto.receiptNo ?? null,
        dto.receiptHeld,
        actor.id,
        dto.onStatement === false,
      );
      if (billed)
        await issueSupplementary(
          tx,
          actor.id,
          shipment.id,
          (
            await tx.custodyItem.findMany({
              where: { custodyId: custody.id },
              select: { id: true },
            })
          ).map((i) => i.id),
        );
    }
    // the clearer is told on his own WhatsApp
    if (custody.holderType === 'CLEARER' && !custody.prior)
      await custodyMessage(
        tx,
        custody,
        await this.settlements.position(tx, custody.clearerId!),
      );
    await this.audit.log(
      {
        userId: actor.id,
        action: 'CREATE',
        entity: 'custody',
        entityId: custody.id,
        after: custody,
      },
      tx,
    );
    // given by the general auditor on a request: his giving it is its review
    if (opts.reviewer)
      await tx.custody.update({
        where: { id: custody.id },
        data: {
          approvalStatus: 'REVIEWED',
          reviewedById: actor.id,
          reviewedAt: new Date(),
        },
      });
    return custody.id;
  }

  /** While open: amount, purpose, date and notes; the issue line is corrected by a reversal. */
  async updateIssue(actor: AuthUser, id: number, dto: UpdateIssueDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'CUSTODY', id, dto.version);
      const before = await tx.custody.findUniqueOrThrow({ where: { id } });
      if (before.cancelledAt)
        throw new BadRequestException('تم إلغاء هذه العهدة');
      // a transfer to a shipping line is closed when recorded: it is edited as it is
      const transfer = before.directTransfer;
      if (transfer) await assertNotInvoiced(tx, before.id);
      if (before.status !== 'OPEN' && !transfer) {
        throw new BadRequestException(
          'تمت تصفية العهدة، عدّل التصفية بدلاً من الصرف',
        );
      }
      // the treasury manager; else who recorded it, until the next step acts on it
      const { resetApproval } = can(actor, 'finance.custody.manage')
        ? { resetApproval: false }
        : assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.issueDate);
      const shipmentId = await this.movedShipment(tx, before, dto.shipmentId);
      if (
        before.holderType === 'CUSTOMS_DUTY' &&
        shipmentId !== before.shipmentId
      )
        await this.assertNoDuty(tx, shipmentId!);
      if (dto.repId !== undefined && dto.repId !== null) {
        if (!transfer)
          throw new BadRequestException(
            'السداد بفيزا المندوب للتحويل لخط ملاحي فقط',
          );
        await this.assertRep(tx, dto.repId);
      }
      // a correction of the account it was paid from (a bank transfer, a clearer's)
      const current = await tx.moneyAccount.findUniqueOrThrow({
        where: { id: before.sourceAccountId },
      });
      const accountMoves =
        dto.bankAccountId !== undefined &&
        (dto.bankAccountId ?? null) !==
          (current.type === 'BANK' ? current.id : null);
      if (accountMoves && before.prior)
        throw new BadRequestException('العهدة السابقة لم تُصرف من خزنة أو بنك');
      const account = accountMoves
        ? await this.sourceAccount(tx, {
            holderType: before.holderType,
            bankAccountId: dto.bankAccountId ?? undefined,
          })
        : current;
      if (accountMoves) {
        if (account.currency !== before.currency)
          throw new BadRequestException('اختر حساباً بعملة العهدة نفسها');
        assertMayRecordOn(actor, account, 'finance.custody.manage');
      }
      // paid by bank: to the agency (a transfer) or to the clearer's own account
      const beneficiaryId =
        account.type !== 'BANK'
          ? null
          : dto.beneficiaryId !== undefined
            ? dto.beneficiaryId
            : before.beneficiaryId;
      if (
        account.type === 'BANK' &&
        !beneficiaryId &&
        before.holderType !== 'CUSTOMS_DUTY'
      )
        throw new BadRequestException(
          before.holderType === 'CLEARER'
            ? 'اختر حساب المستخلص الذي حُوِّل إليه'
            : 'اختر الحساب المستلم (المستفيد)',
        );
      if (beneficiaryId && beneficiaryId !== before.beneficiaryId) {
        if (!transfer && before.holderType !== 'CLEARER')
          throw new BadRequestException(
            'يُغيَّر التوكيل في التحويل لخط ملاحي فقط',
          );
        await payableBeneficiary(
          tx,
          beneficiaryId,
          before.holderType === 'CLEARER' ? before.clearerId! : undefined,
        );
      }
      const rule = HOLDERS[before.holderType];
      if (before.holderType === 'CLEARER') dto.purposeId = undefined;
      if (dto.purposeId !== undefined && !rule.purposes)
        throw new BadRequestException(`عهدة ${rule.label} ليس لها غرض`);
      // a purpose stopped since stays on the custody that has it
      if (dto.purposeId !== undefined && dto.purposeId !== before.purposeId)
        await this.assertPurpose(tx, before.holderType, dto.purposeId);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const issueDate =
        dto.issueDate !== undefined
          ? await openDate(tx, dto.issueDate, 'تاريخ الصرف', actor)
          : before.issueDate;
      const bank = bankPayment(
        account,
        accountMoves && account.type !== 'BANK'
          ? {
              paymentMethod: dto.paymentMethod,
              bankCharges: dto.bankCharges,
              reference: dto.transferRef,
            }
          : {
              paymentMethod:
                dto.paymentMethod !== undefined
                  ? dto.paymentMethod
                  : before.paymentMethod,
              bankCharges:
                dto.bankCharges !== undefined
                  ? dto.bankCharges
                  : before.bankCharges,
              reference:
                dto.transferRef !== undefined
                  ? dto.transferRef
                  : before.transferRef,
            },
      );
      if (transfer && bank.paymentMethod === 'CHEQUE')
        throw new BadRequestException(
          'التحويل لخط ملاحي بالتحويل البنكي فقط، ولا يُقبل بشيك',
        );
      const moneyChanged =
        accountMoves ||
        !amount.equals(before.amount) ||
        !bank.bankCharges.equals(before.bankCharges) ||
        issueDate.getTime() !== before.issueDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'CUSTODY', id, actor.id);
      const after = await tx.custody.update({
        where: { id },
        data: {
          amount,
          issueDate,
          shipmentId,
          // a closed transfer: its one item is the whole amount
          ...(transfer && before.status === 'SETTLED'
            ? { spentAmount: amount, settlementDate: issueDate }
            : {}),
          // another shipment carries the cost now, or a rejected one is sent again
          ...(shipmentId !== before.shipmentId || resetApproval
            ? APPROVAL_RESET
            : {}),
          purposeId: dto.purposeId,
          sourceAccountId: account.id,
          beneficiaryId,
          repId: transfer ? dto.repId : undefined,
          transferRef: bank.reference,
          paymentMethod: bank.paymentMethod,
          bankCharges: bank.bankCharges,
          chargesOnClient: transfer ? dto.chargesOnClient : undefined,
          notes: dto.notes === undefined ? undefined : dto.notes,
        },
      });
      if (moneyChanged && !after.prior)
        await this.postIssue(tx, after, actor.id);
      if (transfer && !before.cancelledAt) {
        const line = await tx.custodyItem.findFirst({
          where: { custodyId: id },
          orderBy: { lineNo: 'asc' },
        });
        const receipt = dto.receiptNo ?? line?.receiptNo;
        // a receipt awaited with no number yet stays awaited when the form leaves it out
        const awaited = !receipt && line?.receiptHeld === false;
        if (!receipt && dto.receiptHeld !== false && !awaited)
          throw new BadRequestException(receiptMissing(before.holderType));
        await this.closeTransfer(
          tx,
          after,
          receipt ?? null,
          dto.receiptHeld ?? (awaited ? false : undefined),
          actor.id,
          dto.onStatement !== undefined
            ? !dto.onStatement
            : (line?.notBillable ?? false),
        );
      }
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'custody',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      // an approved custody edited by the treasury stays approved: the financial
      // relations manager and the CEO are told what changed
      if (before.approvalStatus === 'APPROVED') {
        const ceo = await tx.user.findMany({
          where: { deletedAt: null, isActive: true, role: { isSystem: true } },
          select: { id: true },
        });
        const changes = [
          !before.amount.equals(after.amount)
            ? `المبلغ ${before.amount.toFixed(2)} ← ${after.amount.toFixed(2)}`
            : null,
          before.shipmentId !== after.shipmentId ? 'الشحنة' : null,
          before.sourceAccountId !== after.sourceAccountId
            ? 'الحساب المصروف منه'
            : null,
          before.issueDate.getTime() !== after.issueDate.getTime()
            ? 'التاريخ'
            : null,
        ].filter(Boolean);
        await alertUsers(
          tx,
          [
            ...(await usersWithPermission(tx, 'finance.cancel')),
            ...ceo.map((u) => u.id),
          ],
          {
            kind: 'APPROVED_EDITED',
            key: `CUSTODY_EDITED:${id}:${after.version}`,
            title: `تعديل عهدة معتمدة ${before.custodyNo}`,
            body: `${changes.length ? changes.join(' · ') : 'بياناتها'} · ${actor.email}`,
            link: `/custodies?search=${encodeURIComponent(before.custodyNo)}`,
            shipmentId: after.shipmentId ?? undefined,
            exceptUserId: actor.id,
          },
        );
      }
    });
    return this.get(id);
  }

  /**
   * Settles an open custody, or re-settles a settled one (its items replaced). The
   * rest goes back to the source account; a clearer's overspend is paid out from it.
   * The first settlement of the shipment's clearer custody computes the clearer fee.
   */
  async settle(actor: AuthUser, id: number, dto: SettleCustodyDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'CUSTODY', id, dto.version);
      const before = await tx.custody.findUniqueOrThrow({ where: { id } });
      if (before.cancelledAt)
        throw new BadRequestException('تم إلغاء هذه العهدة، ولم يعد لها تصفية');
      // the treasury manager settles the bank transfers; the other custodies are the accountant's
      if (
        !can(actor, 'finance.custody.settle') &&
        !can(actor, 'finance.approved.edit') &&
        !can(actor, 'finance.edit.approved') &&
        before.holderType !== 'BANK_TRANSFER'
      ) {
        throw new ForbiddenException(
          'يصفّي مدير الخزنة عهد التحويل البنكي فقط',
        );
      }
      if (before.holderType === 'CLEARER')
        throw new BadRequestException('تُصفّى عهدة المستخلص مع «تصفية الشحنة»');
      const resettle = before.status === 'SETTLED';
      // the client statement is frozen once the shipment account is finished
      await assertAccountOpen(tx, before.shipmentId);
      const { resetApproval } = resettle
        ? assertCanEdit(actor, {
            createdById: before.settledById!,
            approvalStatus: before.approvalStatus,
            createdAt: before.settlementDate,
          })
        : { resetApproval: true };
      // a first settlement: any accountant (the route checks the permission)

      const items = await this.resolveItems(
        tx,
        before,
        dto.items,
        dto.confirmOverContainers,
      );
      const spent = items.reduce((s, i) => s.plus(i.amount), ZERO);
      const rule = HOLDERS[before.holderType];
      let extra = ZERO;
      let returned = ZERO;
      if (before.holderType === 'BANK_TRANSFER') {
        if (!spent.equals(before.amount)) {
          throw new BadRequestException(
            `في التحويل البنكي يجب أن يساوي المصروف المبلغ تماماً (${formatAmount(before.amount)})`,
          );
        }
      } else if (spent.greaterThan(before.amount)) {
        if (!rule.overspend) {
          throw new BadRequestException(
            `المصروف (${formatAmount(spent)}) أكبر من العهدة (${formatAmount(before.amount)})، والصرف بأكثر من العهدة مسموح للمستخلص فقط`,
          );
        }
        extra = spent.minus(before.amount);
      } else {
        returned = before.amount.minus(spent);
      }
      // (a clearer's custody is settled with the shipment's settlement, not here)
      const kept = ZERO;
      const overspend = extra.greaterThan(0)
        ? await this.overspendAccount(tx, before, dto)
        : {
            extraAccountId: null,
            extraPaymentMethod: null,
            extraReference: null,
          };
      // a re-settlement edits the day it was settled on
      if (resettle) await assertDayEditable(tx, actor, before.settlementDate);
      const settlementDate = await openDate(
        tx,
        dto.settlementDate,
        'تاريخ التصفية',
        resettle ? actor : undefined,
      );
      if (settlementDate < before.issueDate) {
        throw new BadRequestException(
          'لا يمكن أن يكون تاريخ التصفية قبل تاريخ الصرف',
        );
      }

      // the custody's lines are reversed and posted again: issue, then the rest back or the overspend out
      if (resettle)
        await this.ledger.reverseDocument(tx, 'CUSTODY', id, actor.id);
      await this.createItems(tx, id, items, actor.id);
      const after = await tx.custody.update({
        where: { id },
        data: {
          status: 'SETTLED',
          spentAmount: spent,
          extraAmount: extra,
          returnedAmount: returned,
          keptAmount: kept,
          ...overspend,
          settlementDate,
          settledById: resettle ? before.settledById : actor.id,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (resettle) await this.postIssue(tx, after, actor.id);
      await this.postSettlement(tx, after, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: resettle ? 'RESETTLE' : 'SETTLE',
          entity: 'custody',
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
   * Cancels an open custody (registered by mistake, on a shipment of another clearer …):
   * the whole amount goes back to the account it was paid from, on the cancel day. It is
   * kept as a settlement with nothing spent, so the books and statements need nothing
   * new; no clearer fee is computed. A new custody is then registered as needed.
   */
  async cancel(
    actor: AuthUser,
    id: number,
    dto: { version: number; reason: string },
  ) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'CUSTODY', id, dto.version);
      const before = await tx.custody.findUniqueOrThrow({ where: { id } });
      if (before.cancelledAt)
        throw new BadRequestException('تم إلغاء هذه العهدة من قبل');
      if (before.status !== 'OPEN')
        throw new BadRequestException('تمت تصفية العهدة، ولا يمكن إلغاؤها');
      this.assertTreasury(actor);
      await assertAccountOpen(tx, before.shipmentId);
      const day = await openDate(tx, undefined, 'تاريخ الإلغاء');
      await tx.custodyItem.deleteMany({ where: { custodyId: id } });
      const after = await tx.custody.update({
        where: { id },
        data: {
          status: 'SETTLED',
          spentAmount: ZERO,
          extraAmount: ZERO,
          keptAmount: ZERO,
          returnedAmount: before.amount,
          extraAccountId: null,
          extraPaymentMethod: null,
          extraReference: null,
          settlementDate: day,
          settledById: actor.id,
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelReason: dto.reason,
          // the money coming back is approved like any movement
          ...APPROVAL_RESET,
        },
      });
      if (after.prior) {
        await this.audit.log(
          {
            userId: actor.id,
            action: 'CANCEL',
            entity: 'custody',
            entityId: id,
            before,
            after,
          },
          tx,
        );
        return;
      }
      await this.postSettlement(tx, after, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CANCEL',
          entity: 'custody',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  // ───── helpers ─────

  /**
   * A clearer's custody on a shipment: up to three, not once it is settled. Another one on
   * a shipment that has some, or for a clearer holding 25 or more, is confirmed first.
   */
  private async assertClearerRoom(
    tx: Tx,
    shipment: { id: number; clearerId: number },
    confirmed: boolean,
    exceptId?: number,
  ) {
    const settled = await tx.clearerSettlement.findUnique({
      where: { shipmentId: shipment.id },
    });
    if (settled?.status === 'SAVED')
      throw new BadRequestException(
        'تمت تصفية هذه الشحنة، ولا يمكن صرف عهدة أخرى عليها',
      );
    const onShipment = await tx.custody.findMany({
      where: {
        shipmentId: shipment.id,
        holderType: 'CLEARER',
        cancelledAt: null,
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { custodyNo: true, amount: true },
    });
    if (onShipment.length >= MAX_CLEARER_CUSTODIES)
      throw new BadRequestException(
        `على هذه الشحنة ${MAX_CLEARER_CUSTODIES} عهد، وهذا أقصى عدد مسموح`,
      );
    if (confirmed) return;
    if (onShipment.length)
      throw new BadRequestException(
        `على هذه الشحنة ${onShipment.length} عهدة (${onShipment.map((c) => `${c.custodyNo} ${formatAmount(c.amount)}`).join('، ')}): أكّد أنك تريد صرف عهدة أخرى`,
      );
    const open = await tx.custody.count({
      where: {
        clearerId: shipment.clearerId,
        holderType: 'CLEARER',
        status: 'OPEN',
        cancelledAt: null,
      },
    });
    if (open >= MANY_OPEN_CUSTODIES)
      throw new BadRequestException(
        `على المستخلص ${open} عهدة مفتوحة: أكّد أنك تريد صرف عهدة إضافية`,
      );
  }

  /** Before a clearer's custody: the shipment's custodies and the clearer's numbers. */
  async clearerCheck(shipmentId: number) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: { id: true, clearerId: true },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    const [onShipment, settlement, position] = await Promise.all([
      this.prisma.custody.findMany({
        where: { shipmentId, holderType: 'CLEARER', cancelledAt: null },
        select: {
          id: true,
          custodyNo: true,
          amount: true,
          issueDate: true,
          prior: true,
        },
        orderBy: { issueDate: 'asc' },
      }),
      this.prisma.clearerSettlement.findUnique({
        where: { shipmentId },
        select: { status: true, settlementNo: true },
      }),
      this.settlements.position(this.prisma, shipment.clearerId),
    ]);
    return {
      onShipment,
      settled: settlement?.status === 'SAVED',
      max: MAX_CLEARER_CUSTODIES,
      manyOpen: MANY_OPEN_CUSTODIES,
      position,
    };
  }

  /**
   * An open custody moved to the right shipment: its account open, and for a clearer's
   * custody the same clearer and no other clearer custody on it. Another clearer: the
   * custody is cancelled (the money back to where it came from) and a new one registered.
   */
  private async movedShipment(
    tx: Tx,
    before: Custody,
    shipmentId?: number,
  ): Promise<number> {
    if (shipmentId === undefined || shipmentId === before.shipmentId)
      return before.shipmentId;
    await assertNotSpecial(tx, shipmentId, 'عهد ولا تحويلات');
    const shipment = await tx.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        id: true,
        fileNo: true,
        clearerId: true,
        clearer: { select: { fullName: true } },
      },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    await assertAccountOpen(tx, before.shipmentId);
    await assertAccountOpen(tx, shipment.id);
    if (before.holderType === 'CLEARER') {
      if (shipment.clearerId !== before.clearerId)
        throw new BadRequestException(
          `الشحنة ${shipment.fileNo} مستخلصها ${shipment.clearer.fullName}، والمبالغ سُلّمت لمستخلص آخر. ألغِ العهدة (تعود المبالغ إلى مصدرها) وسجّل عهدة جديدة`,
        );
      await this.assertClearerRoom(tx, shipment, true, before.id);
    }
    return shipment.id;
  }

  // ───── the rest of the helpers ─────

  private async holderFields(
    tx: Tx,
    dto: IssueCustodyDto,
    shipmentClearerId: number,
  ) {
    if (dto.holderType === 'AGENT') {
      if (!dto.agentEmployeeId) throw new BadRequestException('اختر المندوب');
      const agent = await tx.employee.findFirst({
        where: {
          id: dto.agentEmployeeId,
          department: 'AGENTS',
          status: 'ACTIVE',
          deletedAt: null,
        },
      });
      if (!agent)
        throw new BadRequestException(
          'يجب أن يكون المندوب موظفاً نشطاً في قسم مندوبي التوكيلات',
        );
      return { agentEmployeeId: agent.id, clearerId: null };
    }
    if (dto.agentEmployeeId)
      throw new BadRequestException('المندوب لعهدة المندوب فقط');
    if (dto.holderType === 'CLEARER') {
      const clearer = await tx.clearer.findFirst({
        where: { id: shipmentClearerId, deletedAt: null, isActive: true },
      });
      if (!clearer)
        throw new BadRequestException('مستخلص الشحنة موقوف أو غير موجود');
      return { agentEmployeeId: null, clearerId: clearer.id };
    }
    return { agentEmployeeId: null, clearerId: null };
  }

  /**
   * Agent: the EGP cash box. Clearer: the EGP cash box, or an EGP bank account by
   * transfer into his own account. USD deposit (WAY_OUT): the USD cash box. Bank
   * transfer: the chosen bank.
   */
  private async sourceAccount(
    tx: Tx,
    dto: Pick<IssueCustodyDto, 'holderType' | 'bankAccountId'>,
  ) {
    const byBank =
      dto.holderType === 'BANK_TRANSFER' ||
      ((dto.holderType === 'CLEARER' || dto.holderType === 'CUSTOMS_DUTY') &&
        !!dto.bankAccountId);
    if (byBank) {
      if (!dto.bankAccountId)
        throw new BadRequestException('اختر الحساب البنكي');
      const bank = await tx.moneyAccount.findUnique({
        where: { id: dto.bankAccountId },
      });
      if (!bank || bank.type !== 'BANK')
        throw new BadRequestException('التحويل البنكي من حساب بنكي فقط');
      if (!bank.isActive) throw new BadRequestException(`${bank.name} موقوف`);
      if (dto.holderType === 'CLEARER' && bank.currency !== 'EGP')
        throw new BadRequestException('عهدة المستخلص بالجنيه فقط');
      if (dto.holderType === 'CUSTOMS_DUTY' && bank.currency !== 'EGP')
        throw new BadRequestException(`${DUTY_LABEL} بالجنيه فقط`);
      return bank;
    }
    if (dto.bankAccountId)
      throw new BadRequestException(
        'الصرف من البنك للتحويل البنكي ولعهدة المستخلص فقط',
      );
    const currency = dto.holderType === 'WAY_OUT' ? 'USD' : 'EGP';
    const box = await tx.moneyAccount.findFirst({
      where: { type: 'CASH', currency },
    });
    if (!box)
      throw new BadRequestException(
        `خزنة ${currency === 'USD' ? 'الدولار' : 'الجنيه'} غير موجودة`,
      );
    return box;
  }

  /** The issue line, and the bank's charges as a second line on the same account. */
  /** A purpose of «أغراض التحويل»: active, and offered for this kind of custody. */
  private async assertPurpose(
    tx: Tx,
    holderType: CustodyHolder,
    purposeId: number,
  ) {
    const purpose = await tx.transferPurpose.findUnique({
      where: { id: purposeId },
    });
    if (!purpose) throw new BadRequestException('الغرض غير موجود');
    if (!purpose.isActive)
      throw new BadRequestException(`الغرض «${purpose.name}» موقوف`);
    const flag = PURPOSE_FLAG[holderType as keyof typeof PURPOSE_FLAG];
    if (!flag || !purpose[flag])
      throw new BadRequestException(
        `الغرض «${purpose.name}» غير متاح لعهدة ${HOLDERS[holderType].label}`,
      );
  }

  /**
   * A transfer to a shipping line pays one receipt of the agency's: it is closed when
   * recorded, its one item (the purpose, the amount with the bank's charges, the receipt)
   * on the client's statement.
   */
  private async closeTransfer(
    tx: Tx,
    c: Custody,
    receiptNo: string | null,
    receiptHeld: boolean | undefined,
    actorId: number,
    /** off the client's statement: the company bears it */
    notBillable = false,
  ) {
    const agency = c.beneficiaryId
      ? await tx.beneficiary.findUnique({ where: { id: c.beneficiaryId } })
      : null;
    const name = c.purposeId
      ? (
          await tx.transferPurpose.findUniqueOrThrow({
            where: { id: c.purposeId },
          })
        ).name
      : directLabel(c.holderType);
    const type = await tx.expenseType.upsert({
      where: { scope_name: { scope: 'SHIPMENT', name } },
      update: {},
      create: { scope: 'SHIPMENT', name },
    });
    await this.createItems(
      tx,
      c.id,
      [
        {
          expenseTypeId: type.id,
          settlementItemId: null,
          quantity: 1,
          // the client pays it with the bank's charges, on one line (unless the
          // company bears them: then they are its general bank charges)
          amount: c.chargesOnClient ? c.amount.plus(c.bankCharges) : c.amount,
          receiptNo,
          receiptKind: receiptNo ? 'PAYMENT_RECEIPT' : null,
          description: agency?.name ?? null,
          receiptHeld,
          notBillable,
        },
      ],
      actorId,
    );
    await tx.custody.update({
      where: { id: c.id },
      data: {
        status: 'SETTLED',
        spentAmount: c.amount,
        extraAmount: ZERO,
        returnedAmount: ZERO,
        keptAmount: ZERO,
        settlementDate: c.issueDate,
        settledById: c.createdById,
      },
    });
  }

  /** The customs duties are paid once on a shipment (a cancelled payment frees it). */
  private async assertNoDuty(tx: Tx, shipmentId: number) {
    const paid = await tx.custody.findFirst({
      where: { shipmentId, holderType: 'CUSTOMS_DUTY', cancelledAt: null },
      select: { custodyNo: true },
    });
    if (paid)
      throw new BadRequestException(
        `${DUTY_LABEL} مسجّلة على هذه الشحنة من قبل (${paid.custodyNo})`,
      );
  }

  /** The agencies' representative a transfer is paid through (by his visa). */
  private async assertRep(tx: Tx, id: number) {
    const rep = await tx.beneficiary.findUnique({ where: { id } });
    if (!rep || rep.kind !== 'AGENCY_REP')
      throw new BadRequestException('اختر مندوب التوكيلات');
    if (!rep.isActive) throw new BadRequestException(`${rep.name} موقوف`);
  }

  private async postIssue(tx: Tx, c: Custody, actorId: number) {
    const line = {
      accountId: c.sourceAccountId,
      date: c.issueDate,
      source: 'CUSTODY' as const,
      documentId: c.id,
      actorId,
    };
    const of = await this.ledger.post(tx, {
      ...line,
      direction: 'OUT',
      amount: c.amount,
    });
    await postBankCharges(this.ledger, tx, {
      ...line,
      charges: c.bankCharges,
      of,
    });
  }

  private async postSettlement(tx: Tx, c: Custody, actorId: number) {
    const line = {
      accountId: c.sourceAccountId,
      date: c.settlementDate!,
      source: 'CUSTODY' as const,
      documentId: c.id,
      actorId,
    };
    if (c.returnedAmount.greaterThan(0)) {
      await this.ledger.post(tx, {
        ...line,
        direction: 'IN',
        amount: c.returnedAmount,
      });
    }
    if (c.extraAmount.greaterThan(0)) {
      await this.ledger.post(tx, {
        ...line,
        accountId: c.extraAccountId ?? c.sourceAccountId,
        direction: 'OUT',
        amount: c.extraAmount,
      });
    }
  }

  /**
   * Where a clearer's overspend is paid from at settlement: any active EGP account,
   * the custody's own when none is chosen; from a bank by transfer or cheque.
   */
  private async overspendAccount(tx: Tx, c: Custody, dto: SettleCustodyDto) {
    const account = await tx.moneyAccount.findUnique({
      where: { id: dto.extraAccountId ?? c.sourceAccountId },
    });
    if (!account) throw new BadRequestException('الخزنة أو الحساب غير موجود');
    if (!account.isActive)
      throw new BadRequestException(`${account.name} موقوف`);
    if (account.currency !== c.currency) {
      throw new BadRequestException('تُصرف الزيادة بعملة العهدة');
    }
    // the custody's own bank keeps its method and reference unless new ones are given
    const sameBank =
      account.id === c.sourceAccountId && account.type === 'BANK';
    const pay = bankPayment(account, {
      paymentMethod:
        dto.extraPaymentMethod ?? (sameBank ? c.paymentMethod : undefined),
      reference: dto.extraReference ?? (sameBank ? c.transferRef : undefined),
    });
    return {
      extraAccountId: account.id,
      extraPaymentMethod: pay.paymentMethod,
      extraReference: pay.reference,
    };
  }

  /**
   * The settlement lines with their amounts. A price-list item (clearer custodies only)
   * takes its price, × the shipment's containers when priced per container, and may be
   * used once per shipment; a manual line keeps the amount typed.
   */
  private async resolveItems(
    tx: Tx,
    custody: { id: number; shipmentId: number; holderType: string },
    items: CustodyItemDto[],
    confirmOverContainers?: boolean,
  ): Promise<ResolvedItem[]> {
    const ids = items
      .map((i) => i.settlementItemId)
      .filter((id): id is number => !!id);
    if (ids.length && custody.holderType !== 'CLEARER') {
      throw new BadRequestException('بنود التصفية الثابتة لعهدة المستخلص فقط');
    }
    const listed = ids.length
      ? await tx.settlementItem.findMany({ where: { id: { in: ids } } })
      : [];
    let containers = 1;
    let repeated = new Set<number>();
    // each factory has its own price for an item; its default when it has none
    let prices = new Map<number, Prisma.Decimal>();
    if (ids.length) {
      // one settlement of the shipment at a time: the once-per-shipment rule holds
      await tx.$executeRaw`SELECT 1 FROM "shipments" WHERE "id" = ${custody.shipmentId} FOR UPDATE`;
      const shipment = await tx.shipment.findUniqueOrThrow({
        where: { id: custody.shipmentId },
        select: {
          mode: true,
          loadType: true,
          containersCount: true,
          direction: true,
          customsRegime: true,
          factoryId: true,
        },
      });
      containers = feeContainers(shipment);
      prices = await factoryItemPrices(tx, shipment.factoryId, ids);
      // the times each item is on the shipment's other custodies
      const used = await tx.custodyItem.groupBy({
        by: ['settlementItemId'],
        where: {
          settlementItemId: { in: ids },
          custody: { shipmentId: custody.shipmentId, id: { not: custody.id } },
        },
        _count: { _all: true },
      });
      repeated = checkItemRepeats(
        listed,
        ids,
        containers,
        confirmOverContainers,
        new Map(used.map((u) => [u.settlementItemId!, u._count._all])),
      );
    }

    const out: ResolvedItem[] = [];
    for (const [i, item] of items.entries()) {
      const awaited = !item.receiptNo && item.receiptHeld === false;
      if (!item.receiptNo && !item.description && !awaited) {
        throw new BadRequestException(
          `البند ${i + 1}: اكتب رقم الإيصال أو الملاحظات`,
        );
      }
      const common = {
        receiptNo: item.receiptNo ?? null,
        // an awaited receipt takes its kind with its number
        receiptKind: item.receiptNo
          ? (item.receiptKind ?? 'PAYMENT_RECEIPT')
          : null,
        description: item.description ?? null,
        receiptHeld: item.receiptHeld,
      };
      if (item.settlementItemId) {
        const fixed = listed.find((l) => l.id === item.settlementItemId);
        if (!fixed)
          throw new BadRequestException(
            `البند ${i + 1} غير موجود في بنود التصفية`,
          );
        if (!fixed.isActive)
          throw new BadRequestException(`«${fixed.name}» موقوف`);
        // one receipt per container when the item is repeated
        const quantity =
          fixed.perContainer && !repeated.has(fixed.id) ? containers : 1;
        out.push({
          ...common,
          expenseTypeId: fixed.expenseTypeId,
          settlementItemId: fixed.id,
          quantity,
          amount: (prices.get(fixed.id) ?? fixed.price).times(quantity),
        });
        continue;
      }
      const name = (item.expenseType ?? '').replace(/\s+/g, ' ').trim();
      const type = await tx.expenseType.upsert({
        where: { scope_name: { scope: 'SHIPMENT', name } },
        update: {},
        create: { scope: 'SHIPMENT', name },
      });
      out.push({
        ...common,
        expenseTypeId: type.id,
        settlementItemId: null,
        quantity: 1,
        amount: decimal(item.amount!),
      });
    }
    return out;
  }

  /** Rewrites the custody's lines; a receipt keeps its state (held, awaited) by its number. */
  private async createItems(
    tx: Tx,
    custodyId: number,
    items: ResolvedItem[],
    actorId: number,
  ) {
    const before = heldByNumber(
      await tx.custodyItem.findMany({ where: { custodyId } }),
    );
    await tx.custodyItem.deleteMany({ where: { custodyId } });
    for (const [i, line] of (await markNotBillable(tx, items)).entries()) {
      const { receiptHeld: wanted, ...item } = line;
      await tx.custodyItem.create({
        data: {
          custodyId,
          lineNo: i + 1,
          ...item,
          ...receiptHeld(
            wanted,
            before.get(receiptKey(item.receiptNo)),
            actorId,
            !!item.receiptNo,
          ),
        },
      });
    }
  }

  /** Receipt numbers of this custody that also appear on another one: a warning, not an error. */
  private async duplicateReceipts(
    db: Tx | PrismaService,
    custodyId: number,
  ): Promise<DuplicateReceipt[]> {
    return db.$queryRaw<DuplicateReceipt[]>`
      SELECT DISTINCT o."receipt_no" AS "receiptNo", c."custody_no" AS "custodyNo", s."file_no" AS "fileNo"
        FROM "custody_items" mine
        JOIN "custody_items" o ON o."receipt_no" = mine."receipt_no" AND o."custody_id" <> mine."custody_id"
        JOIN "custodies" c ON c."id" = o."custody_id"
        JOIN "shipments" s ON s."id" = c."shipment_id"
       WHERE mine."custody_id" = ${custodyId}`;
  }

  /** Until approval the custody belongs to who issued it (or the CEO). */
  /** Changing or cancelling a custody's issue: the treasury manager only (the CEO holds everything). */
  private assertTreasury(actor: AuthUser) {
    if (!can(actor, 'finance.custody.manage')) {
      throw new ForbiddenException(
        'تعديل بيانات العهدة وإلغاؤها لمدير الخزنة فقط',
      );
    }
  }
}
