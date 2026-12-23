import {
  ApprovalStatus,
  MoneyDirection,
  OtherMovementKind,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsBoolean,
  IsOptional,
  IsString,
  ValidateIf,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Trim } from '../../common/validation';
import { BankPaymentDto } from '../bank-payment';
import { PositiveMoney } from '../money';

export class CreateTransferDto extends BankPaymentDto {
  /** a visa card funded above its cap: the CEO confirmed it */
  @IsOptional()
  @IsBoolean()
  confirmOverMax?: boolean;

  /** an entry like one already recorded that day: the user confirmed it is another */
  @IsOptional()
  @IsBoolean()
  confirmDuplicate?: boolean;

  @IsInt()
  @Min(1)
  fromAccountId!: number;

  @IsInt()
  @Min(1)
  toAccountId!: number;

  @PositiveMoney()
  amount!: number;

  /** Required when money leaves a bank account: the cheque number or transfer reference. */
  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9-]{1,30}$/, { message: 'رقم الشيك حروف وأرقام فقط' })
  chequeNo?: string;

  /** Defaults to today; may be earlier, never later. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  transferDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

/** Accounts and amount may change; the edit reverses the old lines and posts new ones. */
export class UpdateTransferDto extends BankPaymentDto {
  /** a visa card funded above its cap: the CEO confirmed it */
  @IsOptional()
  @IsBoolean()
  confirmOverMax?: boolean;

  @IsInt()
  @Min(0)
  version!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  fromAccountId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  toAccountId?: number;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Trim()
  @Matches(/^[A-Za-z0-9-]{1,30}$/, { message: 'رقم الشيك حروف وأرقام فقط' })
  chequeNo?: string | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  transferDate?: Date;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

export class CreateOtherMovementDto {
  @IsInt()
  @Min(1)
  accountId!: number;

  @IsEnum(OtherMovementKind)
  kind!: OtherMovementKind;

  /** Only for ADJUSTMENT; FUNDING is always IN and BANK_CHARGES always OUT. */
  @IsOptional()
  @IsEnum(MoneyDirection)
  direction?: MoneyDirection;

  @PositiveMoney()
  amount!: number;

  /** INTEREST needs none (it says what it is) */
  @ValidateIf(
    (o: CreateOtherMovementDto) => o.kind !== 'INTEREST' || !!o.reason,
  )
  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب السبب (3 حروف على الأقل)' })
  @MaxLength(500)
  reason?: string;

  /** INTEREST OUT: the owner's bank account it goes to */
  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  /** CARD_CLAIM IN: the claim on the bank it pays back */
  @IsOptional()
  @IsInt()
  @Min(1)
  claimOfId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  movementDate?: Date;
}

export class UpdateOtherMovementDto {
  @IsInt()
  @Min(0)
  version!: number;

  /** a correction: the box or bank account it really moved (the same currency) */
  @IsOptional()
  @IsInt()
  @Min(1)
  accountId?: number;

  /** a correction: in or out (a settlement only: funding and bank charges are fixed) */
  @IsOptional()
  @IsEnum(MoneyDirection)
  direction?: MoneyDirection;

  @IsOptional()
  @PositiveMoney()
  amount?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب السبب (3 حروف على الأقل)' })
  @MaxLength(500)
  reason?: string;

  /** INTEREST OUT: another of the owners' accounts */
  @IsOptional()
  @IsInt()
  @Min(1)
  beneficiaryId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  movementDate?: Date;
}

export class MovementsQueryDto extends ListQueryDto {
  @IsOptional()
  @IsEnum(ApprovalStatus)
  status?: ApprovalStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  accountId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}
