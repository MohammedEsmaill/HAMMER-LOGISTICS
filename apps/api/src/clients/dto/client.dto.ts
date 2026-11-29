import { Direction } from '@prisma/client';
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
  @Matches(TAX_NUMBER, { message: 'الرقم الضريبي لازم يكون 9 أرقام' })
  taxNumber!: string;

  @Trim()
  @IsString()
  @MaxLength(50)
  commercialRegister!: string;

  @Trim()
  @IsString()
  @MaxLength(255)
  address!: string;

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
  @Matches(TAX_NUMBER, { message: 'الرقم الضريبي لازم يكون 9 أرقام' })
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

  /** SCAN registers this client's shipments (WAY OUT). */
  @IsOptional()
  @IsBoolean()
  scanRegisters?: boolean;

  /** The balance from before the system: + owed by the client, - paid in advance. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'الرصيد السابق لازم يكون مبلغ صحيح' },
  )
  openingEgp?: number;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'الرصيد السابق لازم يكون مبلغ صحيح' },
  )
  openingUsd?: number;

  /** The day the opening balance stood at (its age counts from it). */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الرصيد السابق')
  openingDate?: Date;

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

  /** SCAN registers this client's shipments (WAY OUT). */
  @IsOptional()
  @IsBoolean()
  scanRegisters?: boolean;

  /** The balance from before the system: + owed by the client, - paid in advance. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'الرصيد السابق لازم يكون مبلغ صحيح' },
  )
  openingEgp?: number;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'الرصيد السابق لازم يكون مبلغ صحيح' },
  )
  openingUsd?: number;

  /** The day the opening balance stood at (its age counts from it). */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الرصيد السابق')
  openingDate?: Date;
}

export class ClientsQueryDto extends ListQueryDto {}

export class ClientOptionsQueryDto {
  /** Narrows an operation employee's clients to one direction (registration). */
  @IsOptional()
  @IsEnum(Direction)
  direction?: Direction;
}
