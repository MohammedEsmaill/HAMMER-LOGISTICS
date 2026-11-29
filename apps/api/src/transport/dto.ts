import { ApprovalStatus, BankPaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsNumber,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ListQueryDto } from '../common/dto/list-query.dto';
import { Money, NotFuture, Trim } from '../common/validation';
import { PositiveMoney } from '../finance/money';

/** A container's trip: when it got to the factory and when it left (null clears). */
export class TripDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  arrivedAt?: Date | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  leftAt?: Date | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  notes?: string | null;
}

/** The transport supplier's invoice for a shipment. */
export class CreateClaimDto {
  @IsInt()
  @Min(1)
  shipmentId!: number;

  /** the shipment's supplier when left out */
  @IsOptional()
  @IsInt()
  @Min(1)
  supplierId?: number;

  @Trim()
  @IsString()
  @MinLength(1, { message: 'اكتب رقم فاتورة المورد' })
  @MaxLength(60)
  invoiceNo!: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الفاتورة')
  invoiceDate?: Date;

  @PositiveMoney()
  amount!: number;

  @IsOptional()
  @Money()
  demurrage?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateClaimDto {
  @IsInt()
  @Min(0)
  version!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  supplierId?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  invoiceNo?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الفاتورة')
  invoiceDate?: Date;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Money()
  demurrage?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

/** Money paid to a transport supplier. */
export class CreateTransportPaymentDto {
  @IsInt()
  @Min(1)
  supplierId!: number;

  @IsInt()
  @Min(1)
  accountId!: number;

  @PositiveMoney()
  amount!: number;

  @IsOptional()
  @Money()
  bankCharges?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الصرف')
  paymentDate?: Date;

  @IsOptional()
  @IsEnum(BankPaymentMethod)
  paymentMethod?: BankPaymentMethod;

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
}

export class UpdateTransportPaymentDto {
  @IsInt()
  @Min(0)
  version!: number;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Money()
  bankCharges?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الصرف')
  paymentDate?: Date;

  @IsOptional()
  @IsEnum(BankPaymentMethod)
  paymentMethod?: BankPaymentMethod | null;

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
}

export class TransportDocsQueryDto extends ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  shipmentId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  supplierId?: number;

  @IsOptional()
  @IsEnum(ApprovalStatus)
  status?: ApprovalStatus;
}

/** A supplier's balance from before the system: + owed to it, - paid to it in advance. */
export class SupplierOpeningDto {
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'الرصيد السابق لازم يكون مبلغ صحيح' },
  )
  openingBalance!: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الرصيد السابق')
  openingDate?: Date;
}
