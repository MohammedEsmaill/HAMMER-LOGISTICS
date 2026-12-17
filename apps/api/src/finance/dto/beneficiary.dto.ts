import { BeneficiaryKind, Currency } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ValidateIf,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Trim } from '../../common/validation';

const AccountNumber = () =>
  Matches(/^[A-Za-z0-9 -]{4,40}$/, {
    message: 'رقم الحساب أو الـ IBAN: من 4 إلى 34 حرفاً أو رقماً',
  });

export class CreateBeneficiaryDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم المستفيد' })
  @MaxLength(150)
  name!: string;

  @IsEnum(BeneficiaryKind)
  kind!: BeneficiaryKind;

  /** kind CLEARER: the clearer whose account it is. */
  @IsOptional()
  @IsInt()
  @Min(1)
  clearerId?: number;

  /** kind CLEARER / EMPLOYEE: his debit visa (else his bank account) */
  @IsOptional()
  @IsBoolean()
  debitCard?: boolean;

  /** kind EMPLOYEE: the employee whose account it is. */
  @IsOptional()
  @IsInt()
  @Min(1)
  employeeId?: number;

  /** kind PARTY: the sister company or owner whose account it is. */
  @IsOptional()
  @IsInt()
  @Min(1)
  partyId?: number;

  /** kind PARTY: the account's currency. */
  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  /** a shipping agency or a representative may be added by name alone; the rest need a bank */
  @ValidateIf(
    (o: CreateBeneficiaryDto) =>
      (o.kind !== 'SHIPPING_AGENCY' && o.kind !== 'AGENCY_REP') ||
      !!o.bankName ||
      !!o.accountNumber,
  )
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم البنك' })
  @MaxLength(100)
  bankName?: string;

  @ValidateIf(
    (o: CreateBeneficiaryDto) =>
      (o.kind !== 'SHIPPING_AGENCY' && o.kind !== 'AGENCY_REP') ||
      !!o.bankName ||
      !!o.accountNumber,
  )
  @Trim()
  @AccountNumber()
  accountNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateBeneficiaryDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  bankName?: string;

  @IsOptional()
  @Trim()
  @AccountNumber()
  accountNumber?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** kind CLEARER: his debit visa (else his bank account) */
  @IsOptional()
  @IsBoolean()
  debitCard?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

export class BeneficiariesQueryDto extends ListQueryDto {
  @IsOptional()
  @IsEnum(BeneficiaryKind)
  kind?: BeneficiaryKind;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clearerId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  partyId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  employeeId?: number;

  /** with how many payments went to each (the treasury's list of payees) */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  withUse?: boolean;

  /** false lists the stopped ones too. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  activeOnly?: boolean;
}
