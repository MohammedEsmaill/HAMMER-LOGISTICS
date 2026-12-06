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
  MinLength,
} from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Money, NATIONAL_ID, Trim } from '../../common/validation';

/** Fee prices (the whole clearers module is CEO-only). */
export class ClearerPricesDto {
  @Money()
  importFinalBase!: number;

  @Money()
  importTemporaryBase!: number;

  @Money()
  importExtraContainer!: number;

  @Money()
  exportBase!: number;

  @Money()
  exportExtraContainer!: number;
}

export class CreateClearerDto {
  @Trim()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  fullName!: string;

  @Trim()
  @IsString()
  @MaxLength(20)
  phone!: string;

  @Trim()
  @Matches(NATIONAL_ID, { message: 'يجب أن يكون الرقم القومي 14 رقماً' })
  nationalId!: string;

  /** جهة التخليص: Egyptian ports / airports the clearer works in. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsInt({ each: true })
  portIds?: number[];

  /** جهة التخليص: free zones the clearer works in. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsInt({ each: true })
  freeZoneIds?: number[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  /** works on permit copies only: a custody balance his copies come off */
  @IsOptional()
  @IsBoolean()
  permitCopiesOnly?: boolean;

  // fee prices: the CEO enters them with the clearer
  @Money()
  importFinalBase!: number;

  @Money()
  importTemporaryBase!: number;

  @Money()
  importExtraContainer!: number;

  @Money()
  exportBase!: number;

  @Money()
  exportExtraContainer!: number;
}

export class UpdateClearerDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @Trim()
  @Matches(NATIONAL_ID, { message: 'يجب أن يكون الرقم القومي 14 رقماً' })
  nationalId?: string;

  /** جهة التخليص: Egyptian ports / airports the clearer works in. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsInt({ each: true })
  portIds?: number[];

  /** جهة التخليص: free zones the clearer works in. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsInt({ each: true })
  freeZoneIds?: number[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  /** works on permit copies only: a custody balance his copies come off */
  @IsOptional()
  @IsBoolean()
  permitCopiesOnly?: boolean;
}

export class ClearersQueryDto extends ListQueryDto {
  /** Only the clearers working in this port / free zone. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  portId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  freeZoneId?: number;
}

/** The clearer's balance from before the system: + owed to him, − he owes the company. */
export class ClearerOpeningDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  openingBalance!: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  openingDate?: Date;
}
