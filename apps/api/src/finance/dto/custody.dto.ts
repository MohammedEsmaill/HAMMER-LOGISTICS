import {
  ApprovalStatus,
  BankPaymentMethod,
  CustodyHolder,
  CustodyStatus,
  ReceiptKind,
  ClearerPaymentKind,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDate,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  NotEquals,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Trim } from '../../common/validation';
import { BankPaymentDto } from '../bank-payment';
import { PositiveMoney } from '../money';

export class IssueCustodyDto extends BankPaymentDto {
  /** a clearer's: the shipment already has custodies (or he holds 25 or more): the user confirmed */
  @IsOptional()
  @IsBoolean()
  confirmed?: boolean;

  /** a transfer to a shipping line on a shipment already billed: it goes on a supplementary STATEMENT */
  @IsOptional()
  @IsBoolean()
  confirmBilled?: boolean;

  /** عهدة سابقة: given before the system; recorded, no money moves */
  @IsOptional()
  @IsBoolean()
  prior?: boolean;

  @IsInt()
  @Min(1)
  shipmentId!: number;

  @IsEnum(CustodyHolder)
  holderType!: CustodyHolder;

  /** AGENT: an active employee of the agents department. */
  @IsOptional()
  @IsInt()
  @Min(1)
  agentEmployeeId?: number;

  /** A purpose of «أغراض التحويل» (not for a clearer custody). */
  @IsOptional()
  @IsInt()
  @Min(1)
  purposeId?: number;

  /** BANK_TRANSFER: the bank account paid from (EGP or USD). CLEARER: an EGP bank, to pay by transfer. */
  @IsOptional()
  @IsInt()
  @Min(1)
  bankAccountId?: number;

  /** Paid by bank: the external account paid (for a clearer custody, his own account). */
  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9/-]{1,40}$/, { message: 'رقم التحويل حروف وأرقام فقط' })
  transferRef?: string;

  /** A transfer to a shipping line: the receipt of the agency's invoice it pays (digits and dashes). */
  @IsOptional()
  @Trim()
  @Matches(/^[0-9]+(-[0-9]+)*$/, {
    message: 'رقم الإيصال أرقام وشرطة فقط (مثل 861-26)',
  })
  @MaxLength(30)
  receiptNo?: string;
  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;

  /** A shipping-line transfer or a USD spend: its bank's charges billed to the client (default) or the company's */
  @IsOptional()
  @IsBoolean()
  chargesOnClient?: boolean;

  /** The customs duties: on the client's statement (default), or the company bears them */
  @IsOptional()
  @IsBoolean()
  onStatement?: boolean;

  /** A transfer to a shipping line paid by the agencies' representative's visa: who */
  @IsOptional()
  @IsInt()
  @Min(1)
  repId?: number;

  @PositiveMoney()
  amount!: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  issueDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

/** While the custody is open: the amount, date, notes, and (by bank) the method, reference and charges. */
export class UpdateIssueDto extends BankPaymentDto {
  @IsInt()
  @Min(0)
  version!: number;

  /** a correction: the bank account it was really paid from (null: the cash box, a clearer's) */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  bankAccountId?: number | null;

  /** While open: moved to the right shipment */
  @IsOptional()
  @IsInt()
  @Min(1)
  shipmentId?: number;

  /** A transfer to a shipping line: the agency it was paid to */
  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9/-]{1,40}$/, { message: 'رقم التحويل حروف وأرقام فقط' })
  transferRef?: string;

  /** A transfer to a shipping line: the receipt of the agency's invoice it pays (digits and dashes). */
  @IsOptional()
  @Trim()
  @Matches(/^[0-9]+(-[0-9]+)*$/, {
    message: 'رقم الإيصال أرقام وشرطة فقط (مثل 861-26)',
  })
  @MaxLength(30)
  receiptNo?: string;
  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;

  /** A shipping-line transfer or a USD spend: its bank's charges billed to the client (default) or the company's */
  @IsOptional()
  @IsBoolean()
  chargesOnClient?: boolean;

  /** The customs duties: on the client's statement (default), or the company bears them */
  @IsOptional()
  @IsBoolean()
  onStatement?: boolean;

  /** A transfer to a shipping line: paid by the representative's visa (null: by bank to the agency) */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  repId?: number | null;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  purposeId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  issueDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

export class CustodyItemDto {
  /**
   * A fixed-price settlement item (clearer custodies only): its name and amount come
   * from the price list, so expenseType and amount are not sent.
   */
  @IsOptional()
  @IsInt()
  @Min(1)
  settlementItemId?: number;

  /** By name: a new type joins the shipment expense list automatically. */
  @ValidateIf((o: CustodyItemDto) => !o.settlementItemId)
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب نوع المصروف' })
  @MaxLength(100)
  expenseType?: string;

  @ValidateIf((o: CustodyItemDto) => !o.settlementItemId)
  @PositiveMoney()
  amount?: number;

  /** Digits and dashes, e.g. 861-26 (number - year). */
  @IsOptional()
  @Trim()
  @Matches(/^[0-9]+(-[0-9]+)*$/, {
    message: 'رقم الإيصال أرقام وشرطة فقط (مثل 861-26)',
  })
  @MaxLength(30)
  receiptNo?: string;
  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;

  /** What the receipt is: it sets the statement line (default PAYMENT RECEIPT NO). */
  @IsOptional()
  @IsEnum(ReceiptKind)
  receiptKind?: ReceiptKind;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  description?: string;
}

export class SettleCustodyDto {
  @IsInt()
  @Min(0)
  version!: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'يجب أن تحتوي التصفية على بند واحد على الأقل' })
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CustodyItemDto)
  items!: CustodyItemDto[];

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  settlementDate?: Date;

  /** an item on more receipts than the shipment's containers: the user confirmed it */
  @IsOptional()
  @IsBoolean()
  confirmOverContainers?: boolean;

  /** A clearer's overspend: the account it is paid from (the custody's own when left out). */
  @IsOptional()
  @IsInt()
  @Min(1)
  extraAccountId?: number;

  /** From a bank: by transfer or cheque, with its reference. */
  @IsOptional()
  @IsEnum(BankPaymentMethod)
  extraPaymentMethod?: BankPaymentMethod;

  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9/-]{1,40}$/, { message: 'رقم التحويل حروف وأرقام فقط' })
  extraReference?: string;
}

export class CustodiesQueryDto extends ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  shipmentId?: number;

  @IsOptional()
  @IsEnum(CustodyStatus)
  status?: CustodyStatus;

  @IsOptional()
  @IsEnum(CustodyHolder)
  holderType?: CustodyHolder;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clearerId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  agentEmployeeId?: number;

  @IsOptional()
  @IsEnum(ApprovalStatus)
  approvalStatus?: ApprovalStatus;
}

/** سداد للمستخلص: a sum paid to the clearer on his account (it lowers his balance). */
export class PayFeeDto extends BankPaymentDto {
  @IsInt()
  @Min(1)
  clearerId!: number;

  /** CUSTODY: a permit-copy clearer's custody (his copies come off it); PAYMENT by default */
  @IsOptional()
  @IsEnum(ClearerPaymentKind)
  kind?: ClearerPaymentKind;

  @PositiveMoney()
  amount!: number;

  /** The EGP cash box (default) or an EGP bank account; a bank pays into the clearer's account. */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9/-]{1,40}$/, { message: 'رقم التحويل حروف وأرقام فقط' })
  transferRef?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  paymentDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateFeePaymentDto extends BankPaymentDto {
  @IsInt()
  @Min(0)
  version!: number;

  /** a correction: the EGP box or bank account it was really paid from */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountId?: number;

  /** a correction: the clearer's own account it was transferred to (a bank payment) */
  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9/-]{1,40}$/, { message: 'رقم التحويل حروف وأرقام فقط' })
  transferRef?: string;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  paymentDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

/** CEO: change a fee by an amount (+ or −) with the reason. */
export class AdjustFeeDto {
  @IsInt()
  @Min(1)
  feeId!: number;

  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'المبلغ رقم موجب أو سالب (رقمان عشريان على الأكثر)' },
  )
  @NotEquals(0, { message: 'لا يمكن أن يكون مبلغ التسوية صفراً' })
  amount!: number;

  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب التسوية' })
  @MaxLength(500)
  notes!: string;
}

/** A CEO adjustment corrected (a rejected one goes back to review). */
export class UpdateFeeAdjustmentDto {
  @IsInt()
  @Min(0)
  version!: number;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'المبلغ رقم موجب أو سالب (رقمان عشريان على الأكثر)' },
  )
  @NotEquals(0, { message: 'لا يمكن أن يكون مبلغ التسوية صفراً' })
  amount?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب التسوية' })
  @MaxLength(500)
  notes?: string;
}

export class FeesQueryDto extends ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clearerId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  shipmentId?: number;

  /** Only the fees not paid yet (to pick one to pay). */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  unpaid?: boolean;
}

export class CancelCustodyDto {
  @IsInt()
  @Min(0)
  version!: number;

  @Trim()
  @IsString()
  @MinLength(5, { message: 'اكتب سبب الإلغاء (5 حروف على الأقل)' })
  @MaxLength(500)
  reason!: string;
}

/** The clearers' reports: a period and a clearer (both optional). */
export class ClearerReportQueryDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clearerId?: number;
}

/** A shipment item billed to the client or not (إكراميات). */
/** A shipment item changed: billed to the client or not, renamed, stopped. */
export class NotBillableDto {
  @IsOptional()
  @IsBoolean()
  notBillable?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ShipmentTypeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;
}
