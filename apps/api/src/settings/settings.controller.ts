import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  IsBoolean,
  IsInt,
  Max,
  Min,
} from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { SettingsService } from './settings.service';

export class CompanySettingsDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(5)
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  taxNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  crNumber?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsEmail({}, { each: true, message: 'إيميل غير صحيح' })
  @Type(() => String)
  emails?: string[];

  /** the CLEARANCE invoice from the factory's quote (true), or typed (false) */
  @IsOptional()
  @IsBoolean()
  quoteClearance?: boolean;

  /** a clearer's custody given straight by finance (true), or asked for only (false) */
  @IsOptional()
  @IsBoolean()
  directClearerCustody?: boolean;

  /** the morning card checks: not reconciled for this many days, receipts behind a funding */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  cardReconcileDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  cardReceiptDays?: number;
}

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Printed on every invoice: any signed-in user may read it. */
  @Get('company')
  company() {
    return this.settings.company();
  }

  @Patch('company')
  @RequirePermissions('settings.manage')
  update(@CurrentUser() actor: AuthUser, @Body() dto: CompanySettingsDto) {
    return this.settings.updateCompany(actor, dto);
  }
}
