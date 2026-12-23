import { ApprovalStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  IsBoolean,
} from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Money, NotFuture, Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

/** A shipment receipt paid with the visa card. */
export class CreateCardPaymentDto {
  /** a receipt number already used on another shipment: the user confirmed it is another receipt */
  @IsOptional()
  @IsBoolean()
  confirmReceiptElsewhere?: boolean;

  /** the company's visa card (or debitCardId) */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountId?: number;

  /** a clearer's own debit card (a beneficiary): paid from his money, owed to him */
  @IsOptional()
  @IsInt()
  @Min(1)
  debitCardId?: number;

  @IsInt()
  @Min(1)
  shipmentId!: number;

  /** the clearer who paid it; the shipment's clearer when left out */
  @IsOptional()
  @IsInt()
  @Min(1)
  clearerId?: number;

  /** the item (أرضيات ...): an expense type paid with the card */
  @IsInt()
  @Min(1)
  expenseTypeId!: number;

  @PositiveMoney()
  amount!: number;

  @IsOptional()
  @Money()
  commission?: number;

  /** the receipt or operation number (optional: a warning in the form) */
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1, { message: 'اكتب رقم الإيصال أو العملية' })
  @MaxLength(60)
  reference?: string;
  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الصرف')
  paymentDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateCardPaymentDto {
  /** a receipt number already used on another shipment: the user confirmed it is another receipt */
  @IsOptional()
  @IsBoolean()
  confirmReceiptElsewhere?: boolean;

  @IsInt()
  @Min(0)
  version!: number;

  /** moved to another card (recorded on the wrong one) */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountId?: number;

  /** moved to a clearer's debit card */
  @IsOptional()
  @IsInt()
  @Min(1)
  debitCardId?: number;

  /** moved to another shipment (recorded on the wrong one): both accounts open */
  @IsOptional()
  @IsInt()
  @Min(1)
  shipmentId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  clearerId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  expenseTypeId?: number;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Money()
  commission?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  reference?: string;
  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الصرف')
  paymentDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

export class CardPaymentsQueryDto extends ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  shipmentId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  accountId?: number;

  @IsOptional()
  @IsEnum(ApprovalStatus)
  status?: ApprovalStatus;
}

/** A new item paid with the card (the fixed lists). */
export class CardItemDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;
}
