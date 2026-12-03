import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

/** A receipt number: letters, digits, dashes and slashes (optional, with a warning). */
const RECEIPT = /^[A-Za-z0-9/-]{1,30}$/;

/** A receipt paid in cash (out of the custodies, or the clearer's own money). */
export class SettlementCashLineDto {
  /** a fixed-price settlement item: its price comes from the list */
  @IsOptional()
  @IsInt()
  @Min(1)
  settlementItemId?: number;

  @ValidateIf((o: SettlementCashLineDto) => !o.settlementItemId)
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب البند' })
  @MaxLength(100)
  expenseType?: string;

  @ValidateIf((o: SettlementCashLineDto) => !o.settlementItemId)
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Trim()
  @Matches(RECEIPT, { message: 'رقم الإيصال حروف وأرقام وشرطة بس' })
  receiptNo?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  description?: string;
}

/** A receipt paid with one of the clearer's cards: out of the card at once, with the bank's commission. */
export class SettlementCardLineDto {
  /** an existing card payment of the shipment being edited */
  @IsOptional()
  @IsInt()
  @Min(1)
  id?: number;

  @IsInt()
  @Min(1)
  accountId!: number;

  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب البند' })
  @MaxLength(100)
  expenseType!: string;

  @PositiveMoney()
  amount!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  commission?: number;

  @IsOptional()
  @Trim()
  @Matches(RECEIPT, { message: 'رقم الإيصال حروف وأرقام وشرطة بس' })
  receiptNo?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  paymentDate?: Date;
}

export class SaveSettlementDto {
  @IsInt()
  @Min(1)
  shipmentId!: number;

  /** the settlement's version when it is being edited (or saved from the clearer's draft) */
  @IsOptional()
  @IsInt()
  @Min(0)
  version?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  settlementDate?: Date;

  /** فئة المستخلص (0 allowed) */
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  fee!: number;

  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => SettlementCashLineDto)
  items!: SettlementCashLineDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => SettlementCardLineDto)
  cards?: SettlementCardLineDto[];

  /** some receipts have no number: the accountant confirmed it */
  @IsOptional()
  @IsBoolean()
  confirmNoReceipt?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

/** The clearer's own entry: lines as he writes them, waiting for the accountant. */
export class SettlementDraftDto {
  @IsInt()
  @Min(1)
  shipmentId!: number;

  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => SettlementCashLineDto)
  items!: SettlementCashLineDto[];

  /** card receipts: the card, the item, the amount, the receipt */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => SettlementCardLineDto)
  cards?: SettlementCardLineDto[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
