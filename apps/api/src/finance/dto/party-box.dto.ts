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
} from 'class-validator';
import { Currency, MoneyDirection } from '@prisma/client';
import { Money, Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

/** A sister company's box in a currency, with what it held when it was opened. */
export class CreatePartyBoxDto {
  @IsEnum(Currency)
  currency!: Currency;

  @IsOptional()
  @Money()
  openingBalance?: number;
}

export class UpdatePartyBoxDto {
  @Money()
  openingBalance!: number;
}

/** Money into or out of the box alone. */
export class CreatePartyBoxEntryDto {
  @IsInt()
  @Min(1)
  boxId!: number;

  @IsEnum(MoneyDirection)
  direction!: MoneyDirection;

  @PositiveMoney()
  amount!: number;

  /** Defaults to today; may be earlier, never later. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  entryDate?: Date;

  /** What it was: «إيجار مخزن», «من عميل …» */
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  description!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

/** The box and the direction stay; the amount, date and words may change. */
export class UpdatePartyBoxEntryDto {
  @IsInt()
  @Min(0)
  version!: number;

  /** a correction: the box it really moved (the same currency) */
  @IsOptional()
  @IsInt()
  @Min(1)
  boxId?: number;

  /** a correction: in or out */
  @IsOptional()
  @IsEnum(MoneyDirection)
  direction?: MoneyDirection;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  entryDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  description?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

export class PartyBoxLinesQueryDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}
