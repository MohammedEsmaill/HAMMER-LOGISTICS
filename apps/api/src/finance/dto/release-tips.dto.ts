import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { NotFuture, Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

/** A line of إكراميات الصرف: an item of the list and what was paid for it. */
export class ReleaseTipLineDto {
  @IsInt()
  @Min(1)
  itemId!: number;

  @PositiveMoney()
  amount!: number;
}

export class CreateReleaseTipsDto {
  @IsInt()
  @Min(1)
  shipmentId!: number;

  /** the clearer who paid them from his custody */
  @IsInt()
  @Min(1)
  clearerId!: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'أضف بنداً واحداً على الأقل' })
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => ReleaseTipLineDto)
  lines!: ReleaseTipLineDto[];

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

export class UpdateReleaseTipsDto {
  @IsInt()
  @Min(0)
  version!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  shipmentId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  clearerId?: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'أضف بنداً واحداً على الأقل' })
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => ReleaseTipLineDto)
  lines?: ReleaseTipLineDto[];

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

/** An item of «بنود إكراميات الصرف». */
export class ReleaseTipItemDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم البند' })
  @MaxLength(80)
  name!: string;
}

export class UpdateReleaseTipItemDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم البند' })
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
