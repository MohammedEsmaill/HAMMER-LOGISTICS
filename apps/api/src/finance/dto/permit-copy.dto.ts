import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  IsBoolean,
} from 'class-validator';
import { Money, NotFuture, Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

/** نسخة السماح on a temporary-admission shipment. */
export class CreatePermitCopyDto {
  /** a receipt number already used on another shipment: the user confirmed it is another receipt */
  @IsOptional()
  @IsBoolean()
  confirmReceiptElsewhere?: boolean;

  @IsInt()
  @Min(1)
  shipmentId!: number;

  /** the clearer who got it and paid it */
  @IsInt()
  @Min(1)
  clearerId!: number;

  /** the copy's price (260), billed to the client */
  @PositiveMoney()
  amount!: number;

  /** the tip (110): our cost, not billed */
  @IsOptional()
  @Money()
  tip?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1, { message: 'اكتب رقم الإيصال' })
  @MaxLength(30)
  reference?: string;
  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('التاريخ')
  copyDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdatePermitCopyDto {
  /** a receipt number already used on another shipment: the user confirmed it is another receipt */
  @IsOptional()
  @IsBoolean()
  confirmReceiptElsewhere?: boolean;

  @IsInt()
  @Min(0)
  version!: number;

  /** a correction: the shipment it was really for (temporary admission, account open) */
  @IsOptional()
  @IsInt()
  @Min(1)
  shipmentId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  clearerId?: number;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Money()
  tip?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  reference?: string | null;
  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('التاريخ')
  copyDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

export class DeletePermitCopyDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  version!: number;
}
