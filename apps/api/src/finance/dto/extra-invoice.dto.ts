import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDate,
  IsIn,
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
import { NotFuture, Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

/** A line typed by hand: what, how many, at what price. */
export class ExtraInvoiceLineDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب بيان البند' })
  @MaxLength(200)
  description!: string;

  @Type(() => Number)
  @IsInt({ message: 'العدد رقم صحيح' })
  @Min(1)
  quantity!: number;

  @PositiveMoney()
  unitPrice!: number;
}

export class CreateExtraInvoiceDto {
  @IsInt()
  @Min(1)
  shipmentId!: number;

  @IsInt()
  @Min(1)
  issuingCompanyId!: number;

  /** the next of the company's numbers, or as the accountant typed it */
  @Trim()
  @IsString()
  @Matches(/^[A-Za-z0-9/-]{1,30}$/, {
    message: 'رقم الفاتورة حروف إنجليزية وأرقام فقط',
  })
  invoiceNo!: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('التاريخ')
  invoiceDate?: Date;

  /** 0 or 14 */
  @Type(() => Number)
  @IsIn([0, 14], { message: 'الضريبة 0% أو 14%' })
  vatRate!: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'أضف بنداً واحداً على الأقل' })
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => ExtraInvoiceLineDto)
  lines!: ExtraInvoiceLineDto[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateExtraInvoiceDto extends CreateExtraInvoiceDto {
  @IsInt()
  @Min(0)
  version!: number;
}

export class ExtraInvoicesQueryDto extends ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  issuingCompanyId?: number;

  @IsOptional()
  @IsIn(['PENDING', 'REVIEWED', 'MANAGER_APPROVED', 'APPROVED', 'REJECTED'])
  status?: string;
}

export class NextExtraNumberDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  issuingCompanyId!: number;
}

export class ExtraInvoiceVersionDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  version!: number;
}
