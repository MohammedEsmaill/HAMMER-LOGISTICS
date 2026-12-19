import {
  Currency,
  CollectionMethod,
  InvoiceType,
  PaymentStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Money, Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

/** How one settlement item shows on the client statement; null clears an override. */
export class StatementOverrideDto {
  @IsOptional()
  @IsBoolean()
  excluded?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @IsOptional()
  @PositiveMoney()
  amount?: number | null;
}

/** A line other than a settlement item taken off the client's account, or put back. */
export class StatementExclusionDto {
  @IsIn(['CARD', 'CARD_FEE', 'PERMIT', 'T_ITEM', 'T_DEMURRAGE'])
  source!: 'CARD' | 'CARD_FEE' | 'PERMIT' | 'T_ITEM' | 'T_DEMURRAGE';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  id!: number;

  @IsBoolean()
  excluded!: boolean;
}

export class ExtraLineDto {
  @IsEnum(Currency)
  currency!: Currency;

  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب وصف البند' })
  @MaxLength(200)
  description!: string;

  /** the total; or the count × the unit price */
  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'العدد رقم' })
  @Min(0.01, { message: 'العدد أكبر من صفر' })
  quantity?: number;

  @IsOptional()
  @PositiveMoney()
  unitPrice?: number;

  /** the invoice it is billed on (STATEMENT when left out) */
  @IsOptional()
  @IsEnum(InvoiceType)
  target?: InvoiceType;
}

/**
 * A statement line's invoice, and a transport line's count × price as billed (null puts
 * either back as it was).
 */
export class StatementLineDto {
  @IsIn([
    'ITEM',
    'EXTRA',
    'CARD',
    'CARD_FEE',
    'PERMIT',
    'T_ITEM',
    'T_DEMURRAGE',
  ])
  source!:
    | 'ITEM'
    | 'EXTRA'
    | 'CARD'
    | 'CARD_FEE'
    | 'PERMIT'
    | 'T_ITEM'
    | 'T_DEMURRAGE';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  id!: number;

  @IsOptional()
  @IsEnum(InvoiceType)
  target?: InvoiceType | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'العدد رقم' })
  @Min(0.01, { message: 'العدد أكبر من صفر' })
  quantity?: number | null;

  @IsOptional()
  @Money()
  unitPrice?: number | null;
}

/** The CLEARANCE and TRUCKING lines on the statement (null: back to the quote / suggestion). */
export class StatementPricingDto {
  @IsOptional()
  @Money()
  clearanceBasePrice?: number | null;

  @IsOptional()
  @IsInt({ message: 'عدد الحاويات رقم صحيح' })
  @Min(0)
  clearanceExtraCount?: number | null;

  @IsOptional()
  @Money()
  clearanceExtraPrice?: number | null;

  @IsOptional()
  @IsInt({ message: 'عدد الحاويات رقم صحيح' })
  @Min(1, { message: 'العدد أكبر من صفر' })
  truckingCount?: number | null;

  @IsOptional()
  @Money()
  truckingPrice?: number | null;
}

export class ClearanceLineDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب وصف السطر' })
  @MaxLength(200)
  description!: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'الكمية رقم' })
  @Min(0.01)
  quantity!: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'السعر رقم (رقمان عشريان على الأكثر)' },
  )
  @Min(0)
  unitPrice!: number;
}

export class FinishDto {
  @IsInt()
  @Min(0)
  version!: number;

  /** no clearer expenses on the shipment: it finishes without a settlement */
  @IsOptional()
  @IsBoolean()
  noSettlement?: boolean;

  /** the company the invoices go out in the name of (the factory's when left out) */
  @IsOptional()
  @IsInt()
  @Min(1)
  issuingCompanyId?: number;

  /**
   * The CLEARANCE line typed by who issues the invoices, while the quote does not price
   * it (company settings): its amount, and its text (CLEARANCE when left out).
   */
  @IsOptional()
  @PositiveMoney()
  clearanceAmount?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  clearanceDescription?: string;

  /**
   * The TRUCKING invoice's price (before VAT): what the transport suppliers billed + 15%
   * when left out; 0 with no demurrage issues none.
   */
  @IsOptional()
  @Money()
  truckingAmount?: number;

  /** The tax the client withholds on the TRUCKING invoice (W.H.T). */
  @IsOptional()
  @Money()
  truckingWht?: number;

  /** Lines added to the CLEARANCE invoice after the CLEARANCE line from the quote. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ClearanceLineDto)
  clearanceLines?: ClearanceLineDto[];

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  invoiceDate?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  valueDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  customerRef?: string;

  /** The certificate number is not recorded yet: finish anyway (a warning, not a block). */
  @IsOptional()
  @IsBoolean()
  confirmNoCertificate?: boolean;

  /** The shipment has not reached its last stage (released): issue anyway (a warning). */
  @IsOptional()
  @IsBoolean()
  confirmEarlyStage?: boolean;

  /** Original receipts still awaited on the shipment: the CEO alone issues anyway. */
  @IsOptional()
  @IsBoolean()
  confirmPendingReceipts?: boolean;

  /** Custodies asked for from the shipment and not paid yet: issue anyway (a warning). */
  @IsOptional()
  @IsBoolean()
  confirmOpenRequests?: boolean;

  /** A sea import's Nafeza work not finished (holds, papers): issue anyway (a warning). */
  @IsOptional()
  @IsBoolean()
  confirmNafeza?: boolean;
}

/** «نبّه»: the problems to tell their owners about (all of them when left out). */
export class PrecheckNotifyDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  keys?: string[];
}

export class ReopenDto {
  @IsInt()
  @Min(0)
  version!: number;

  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب إعادة الفتح' })
  @MaxLength(500)
  reason!: string;
}

/** An invoice the collection pays first, and how much of it. */
export class CollectionTargetDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  invoiceId!: number;

  @PositiveMoney()
  amount!: number;
}

export class CreateCollectionDto {
  /** chosen invoices (of one shipment or several): paid first; the rest on the account */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CollectionTargetDto)
  targets?: CollectionTargetDto[];

  /** No longer taken: a collection is a payment on the client's account (refused when sent). */
  @IsOptional()
  @IsInt()
  @Min(1)
  shipmentId?: number;

  /** The client paying: the payment goes on its account, oldest first. */
  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsEnum(Currency)
  currency!: Currency;

  @PositiveMoney()
  amount!: number;

  @IsEnum(CollectionMethod)
  method!: CollectionMethod;

  /** TRANSFER: the bank account of the currency that received it. */
  @IsOptional()
  @IsInt()
  @Min(1)
  bankAccountId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  collectionDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  reference?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;

  /** A transfer or a cheque already in the account; without it, it waits for confirmation. */
  @IsOptional()
  @IsBoolean()
  deposited?: boolean;

  /** CHEQUE: its number and the day it is due. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  chequeNo?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  chequeDueDate?: Date;
}

export class UpdateCollectionDto {
  @IsInt()
  @Min(0)
  version!: number;

  /** a correction: the client who really paid (the choice of invoices starts again) */
  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;

  /** a correction: how it was paid */
  @IsOptional()
  @IsEnum(CollectionMethod)
  method?: CollectionMethod;

  /** a correction: the bank account that really received it (a transfer, a cheque) */
  @IsOptional()
  @IsInt()
  @Min(1)
  bankAccountId?: number;

  /** the chosen invoices again (a new list replaces the old) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CollectionTargetDto)
  targets?: CollectionTargetDto[];

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  collectionDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  reference?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  chequeNo?: string | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  chequeDueDate?: Date | null;
}

/** «تأكيد الإيداع»: the day the transfer or the cheque reached the account. */
export class DepositCollectionDto {
  @IsInt()
  @Min(0)
  version!: number;

  @Type(() => Date)
  @IsDate()
  depositDate!: Date;
}

/** «ارتد / لم يُودَع»: why the cheque or the transfer never reached the account. */
export class BounceCollectionDto {
  @IsInt()
  @Min(0)
  version!: number;

  @Trim()
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

/** Undoing a confirmation (only who confirmed it). */
export class CollectionVersionDto {
  @IsInt()
  @Min(0)
  version!: number;
}

export class AccountsQueryDto extends ListQueryDto {
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

  @IsOptional()
  @IsEnum(['OPEN', 'ISSUED', 'FINISHED'])
  status?: 'OPEN' | 'ISSUED' | 'FINISHED';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clientId?: number;

  /** The clients whose accountant is this employee ("my clients"). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  accountantId?: number;

  /**
   * Where the shipment is: under operation, released waiting for its invoices,
   * invoices issued (in approval), finished.
   */
  @IsOptional()
  @IsEnum(['OPERATING', 'RELEASED', 'ISSUED', 'FINISHED'])
  phase?: 'OPERATING' | 'RELEASED' | 'ISSUED' | 'FINISHED';

  @IsOptional()
  @IsEnum(['IMPORT', 'EXPORT'])
  direction?: 'IMPORT' | 'EXPORT';

  @IsOptional()
  @IsEnum(['SEA', 'AIR', 'FREE_ZONE'])
  mode?: 'SEA' | 'AIR' | 'FREE_ZONE';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clearerId?: number;

  /** the clearer's custody settlement: closed (saved) or not yet */
  @IsOptional()
  @IsEnum(['CLOSED', 'NOT_CLOSED'])
  settlement?: 'CLOSED' | 'NOT_CLOSED';

  /** shipments with a VAT invoice still without its tax serial */
  @IsOptional()
  @IsEnum(['MISSING'])
  taxSerial?: 'MISSING';

  /** registered from / to */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}

/** A client statement's period; without it, the whole account. */
export class ClientLedgerQueryDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}

/** «أرباح وخسائر العملاء»: the period (the accounts finished in it), and one client or all. */
export class ClientProfitQueryDto {
  @Type(() => Date)
  @IsDate()
  from!: Date;

  @Type(() => Date)
  @IsDate()
  to!: Date;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clientId?: number;
}

/** The e-invoice serial of a VAT invoice; empty takes it off. */
export class TaxSerialDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  serial?: string | null;
}

/** A line's new price on an approved invoice, why, and the new e-invoice serial when it has one. */
export class InvoiceAdjustmentDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  lineId!: number;

  @Money()
  unitPrice!: number;

  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب التعديل' })
  @MaxLength(300)
  reason!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  taxSerial?: string;
}

/** A request rejected: why. */
export class RejectAdjustmentDto {
  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب الرفض' })
  @MaxLength(300)
  reason!: string;
}
