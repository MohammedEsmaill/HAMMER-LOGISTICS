import { ApprovalStatus, BankPaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsNumber,
  ValidateNested,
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
  portLeftAt?: Date | null;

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

/** A receipt on a transport supplier's invoice: a name from the list (or a new one). */
export class ClaimItemDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  itemId?: number;

  /** a new name: added to the list */
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name?: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @Money()
  unitPrice!: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  receiptNo?: string;

  /** «الإيصال الأصلي معي»: false when paid before the receipt came (left out: held, or as it was) */
  @IsOptional()
  @IsBoolean()
  receiptHeld?: boolean;
}

/** The transport supplier's invoice for a shipment. */
export class CreateClaimDto {
  /** a receipt number already used on another shipment: the user confirmed it is another receipt */
  @IsOptional()
  @IsBoolean()
  confirmReceiptElsewhere?: boolean;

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
  @MinLength(1, { message: 'أدخل رقم فاتورة المورد' })
  @MaxLength(60)
  invoiceNo!: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الفاتورة')
  invoiceDate?: Date;

  /** النولون as on the invoice */
  @Money()
  amount!: number;

  @IsOptional()
  @Money()
  demurrage?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;

  /** the freight is a tax invoice including 14% */
  @IsOptional()
  @IsBoolean()
  freightVatIncluded?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(40)
  taxInvoiceNo?: string | null;

  /** how many بياتات */
  @IsOptional()
  @IsInt()
  @Min(0)
  demurrageCount?: number | null;

  /** the receipts on the invoice (a new list replaces the old) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => ClaimItemDto)
  items?: ClaimItemDto[];

  /** the invoice's total (قيمة التسوية): the parts must add up to it */
  @IsOptional()
  @Money()
  total?: number;
}

export class UpdateClaimDto {
  /** a receipt number already used on another shipment: the user confirmed it is another receipt */
  @IsOptional()
  @IsBoolean()
  confirmReceiptElsewhere?: boolean;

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
  @Money()
  amount?: number;

  @IsOptional()
  @Money()
  demurrage?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  /** the freight is a tax invoice including 14% */
  @IsOptional()
  @IsBoolean()
  freightVatIncluded?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(40)
  taxInvoiceNo?: string | null;

  /** how many بياتات */
  @IsOptional()
  @IsInt()
  @Min(0)
  demurrageCount?: number | null;

  /** the receipts on the invoice (a new list replaces the old) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => ClaimItemDto)
  items?: ClaimItemDto[];

  /** the invoice's total (قيمة التسوية): the parts must add up to it */
  @IsOptional()
  @Money()
  total?: number;
}

/** البياتات as billed to the client (null: as the supplier billed them). */
export class DemurrageBilledDto {
  @IsOptional()
  @Money()
  amount?: number | null;
}

/** A receipt name for the transport suppliers' invoices. */
export class ReceiptItemDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!: string;

  @IsOptional()
  @IsBoolean()
  notBillable?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** a fixed price suggested on the supplier's invoice (null: typed each time) */
  @IsOptional()
  @Money()
  price?: number | null;

  /** the price is per container */
  @IsOptional()
  @IsBoolean()
  perContainer?: boolean;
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
    { message: 'يجب أن يكون الرصيد السابق مبلغاً صحيحاً' },
  )
  openingBalance!: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الرصيد السابق')
  openingDate?: Date;
}
