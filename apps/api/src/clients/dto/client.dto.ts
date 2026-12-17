import { BillingSystem, Direction } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsNumber,
  IsBoolean,
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import {
  EGYPT_MOBILE,
  Money,
  NotFuture,
  TAX_NUMBER,
  Trim,
} from '../../common/validation';

export class CreateFactoryDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @Trim()
  @Matches(TAX_NUMBER, { message: 'يجب أن يكون الرقم الضريبي 9 أرقام' })
  taxNumber!: string;

  @Trim()
  @IsString()
  @MaxLength(50)
  commercialRegister!: string;

  @Trim()
  @IsString()
  @MaxLength(255)
  address!: string;

  /** the area it is in (المناطق): the trucking route's end; null removes */
  @IsOptional()
  @IsInt()
  @Min(1)
  zoneId?: number | null;

  /** the area by its name, typed freely: a new name becomes a new area; empty removes */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  zone?: string | null;

  /** مواعيد التعتيق: from and to, "08:00" and "18:00" */
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'أدخل الموعد بصيغة مثل 08:00',
  })
  unloadingFrom?: string | null;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'أدخل الموعد بصيغة مثل 18:00',
  })
  unloadingTo?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  contactName?: string | null;

  @IsOptional()
  @Trim()
  @Matches(EGYPT_MOBILE, { message: 'رقم الموبايل غير صحيح' })
  contactMobile?: string | null;

  /** The factory's CLEARANCE quotation */
  @IsOptional()
  @Money()
  quoteFinalBase?: number;

  @IsOptional()
  @Money()
  quoteTemporaryBase?: number;

  @IsOptional()
  @Money()
  quoteImportExtraContainer?: number;

  @IsOptional()
  @Money()
  quoteExportBase?: number;

  @IsOptional()
  @Money()
  quoteExportExtraContainer?: number;

  /** which invoices it gets, with VAT or not (ضريبي by default) */
  @IsOptional()
  @IsEnum(BillingSystem, { message: 'اختر نظام الفوترة' })
  billingSystem?: BillingSystem;

  /** the company its invoices are issued in the name of (the first when left out) */
  @IsOptional()
  @IsInt()
  @Min(1)
  issuingCompanyId?: number | null;

  /** its address as the tax portal wants it (the e-invoice's receiver) */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  etaGovernorate?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  etaCity?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  etaStreet?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(50)
  etaBuildingNumber?: string | null;
}

export class UpdateFactoryDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @Matches(TAX_NUMBER, { message: 'يجب أن يكون الرقم الضريبي 9 أرقام' })
  taxNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(50)
  commercialRegister?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(255)
  address?: string;

  /** the area it is in (المناطق): the trucking route's end; null removes */
  @IsOptional()
  @IsInt()
  @Min(1)
  zoneId?: number | null;

  /** the area by its name, typed freely: a new name becomes a new area; empty removes */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  zone?: string | null;

  /** مواعيد التعتيق: from and to, "08:00" and "18:00" */
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'أدخل الموعد بصيغة مثل 08:00',
  })
  unloadingFrom?: string | null;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'أدخل الموعد بصيغة مثل 18:00',
  })
  unloadingTo?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  contactName?: string | null;

  @IsOptional()
  @Trim()
  @Matches(EGYPT_MOBILE, { message: 'رقم الموبايل غير صحيح' })
  contactMobile?: string | null;

  @IsOptional()
  @Money()
  quoteFinalBase?: number;

  @IsOptional()
  @Money()
  quoteTemporaryBase?: number;

  @IsOptional()
  @Money()
  quoteImportExtraContainer?: number;

  @IsOptional()
  @Money()
  quoteExportBase?: number;

  @IsOptional()
  @Money()
  quoteExportExtraContainer?: number;

  /** which invoices it gets, with VAT or not (ضريبي by default) */
  @IsOptional()
  @IsEnum(BillingSystem, { message: 'اختر نظام الفوترة' })
  billingSystem?: BillingSystem;

  /** the company its invoices are issued in the name of (the first when left out) */
  @IsOptional()
  @IsInt()
  @Min(1)
  issuingCompanyId?: number | null;

  /** its address as the tax portal wants it (the e-invoice's receiver) */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  etaGovernorate?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  etaCity?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  etaStreet?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(50)
  etaBuildingNumber?: string | null;
}

export class CreateClientDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @Trim()
  @Matches(EGYPT_MOBILE, { message: 'رقم الموبايل غير صحيح' })
  mobile!: string;

  @Trim()
  @IsEmail({}, { message: 'الإيميل غير صحيح' })
  email!: string;

  @IsInt()
  @Min(1)
  importOperationEmployeeId!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  exportOperationEmployeeId?: number | null;

  /** Optional reviewer of the import shipments (OPERATION department). */
  @IsOptional()
  @IsInt()
  @Min(1)
  importReviewerEmployeeId?: number | null;

  /** Optional reviewer of the export shipments; needs an export operation employee. */
  @IsOptional()
  @IsInt()
  @Min(1)
  exportReviewerEmployeeId?: number | null;

  /** The accountant who handles the client's account (accounts department); null removes. */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountantEmployeeId?: number | null;

  /** SCAN registers this client's shipments. */
  @IsOptional()
  @IsBoolean()
  scanRegisters?: boolean;

  /** حالة خاصة (the CEO alone sets it): pays its own costs, we clear only. */
  @IsOptional()
  @IsBoolean()
  specialCase?: boolean;

  /** The balance from before the system: + owed by the client, - paid in advance. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'يجب أن يكون الرصيد السابق مبلغاً صحيحاً' },
  )
  openingEgp?: number;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'يجب أن يكون الرصيد السابق مبلغاً صحيحاً' },
  )
  openingUsd?: number;

  /** The day the opening balance stood at (its age counts from it). */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الرصيد السابق')
  openingDate?: Date;

  /** بياتة: per truck per night past the factory's unloading hours */
  @IsOptional()
  @Money()
  demurrageRate?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateFactoryDto)
  factories?: CreateFactoryDto[];
}

export class UpdateClientDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @Matches(EGYPT_MOBILE, { message: 'رقم الموبايل غير صحيح' })
  mobile?: string;

  @IsOptional()
  @Trim()
  @IsEmail({}, { message: 'الإيميل غير صحيح' })
  email?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  importOperationEmployeeId?: number;

  /** null removes the export operation employee (export shipments then go to the import one). */
  @IsOptional()
  @IsInt()
  @Min(1)
  exportOperationEmployeeId?: number | null;

  /** null removes the reviewer. */
  @IsOptional()
  @IsInt()
  @Min(1)
  importReviewerEmployeeId?: number | null;

  /** null removes the reviewer. */
  @IsOptional()
  @IsInt()
  @Min(1)
  exportReviewerEmployeeId?: number | null;

  /** The accountant who handles the client's account (accounts department); null removes. */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountantEmployeeId?: number | null;

  /** SCAN registers this client's shipments. */
  @IsOptional()
  @IsBoolean()
  scanRegisters?: boolean;

  /** حالة خاصة (the CEO alone sets it): pays its own costs, we clear only. */
  @IsOptional()
  @IsBoolean()
  specialCase?: boolean;

  /** The balance from before the system: + owed by the client, - paid in advance. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'يجب أن يكون الرصيد السابق مبلغاً صحيحاً' },
  )
  openingEgp?: number;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'يجب أن يكون الرصيد السابق مبلغاً صحيحاً' },
  )
  openingUsd?: number;

  /** The day the opening balance stood at (its age counts from it). */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الرصيد السابق')
  openingDate?: Date;

  /** بياتة: per truck per night past the factory's unloading hours */
  @IsOptional()
  @Money()
  demurrageRate?: number;
}

export class ClientsQueryDto extends ListQueryDto {}

/** «من الـ ACID»: the shipment's ACID, and the direction it is registered in. */
export class ClientByAcidQueryDto {
  @Matches(/^\d{19}$/, { message: 'الـ ACID 19 رقماً' })
  acid!: string;

  @IsOptional()
  @IsEnum(Direction)
  direction?: Direction;
}

export class ClientOptionsQueryDto {
  /** Narrows an operation employee's clients to one direction (registration). */
  @IsOptional()
  @IsEnum(Direction)
  direction?: Direction;
}
