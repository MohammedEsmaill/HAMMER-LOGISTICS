import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../common/validation';
import { PositiveMoney } from '../money';

export class CreateCustodyRequestDto {
  @IsInt()
  @Min(1)
  shipmentId!: number;

  @PositiveMoney()
  amount!: number;

  /** why it is needed (the fees, the floors…) */
  @Trim()
  @IsString()
  @Length(3, 300, { message: 'اكتب سبب الطلب' })
  reason!: string;
}

class Versioned {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}

export class CancelCustodyRequestDto extends Versioned {}

export class RejectCustodyRequestDto extends Versioned {
  @Trim()
  @IsString()
  @Length(3, 300, { message: 'اكتب سبب الرفض' })
  reason!: string;
}

/** The auditor's: what is given and how (the cash box, or a bank to the clearer's account). */
export class ForwardCustodyRequestDto extends Versioned {
  @PositiveMoney()
  amount!: number;

  @IsInt()
  @Min(1)
  sourceAccountId!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  note?: string;
}

/** Given now: by the auditor (amount and how), or by the treasury on one he sent (as set). */
export class PayCustodyRequestDto extends Versioned {
  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  sourceAccountId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  note?: string;

  @IsOptional()
  @IsBoolean()
  confirmed?: boolean;
}
