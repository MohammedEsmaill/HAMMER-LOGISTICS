import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { CardsService, type UnmatchedKind } from './cards.service';
import { PositiveMoney } from './money';

class LostCardDto {
  /** when the bank was told */
  @Type(() => Date)
  @IsDate()
  lostAt!: Date;

  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب رقم البلاغ عند البنك' })
  @MaxLength(60)
  reportNo!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  lastUse?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

class ReplaceCardDto {
  @IsInt()
  @Min(1)
  toAccountId!: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  date?: Date;
}

class UnmatchedLineDto {
  @IsIn(['CARD_CLAIM', 'CARD_LOSS', 'CARD_HOLDER'])
  kind!: UnmatchedKind;

  @PositiveMoney()
  amount!: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  date?: Date;

  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب البيان (3 حروف على الأقل)' })
  @MaxLength(300)
  reason!: string;
}

class RecoverClaimDto {
  /** the card it came back on: the old one, or the one that replaced it */
  @IsInt()
  @Min(1)
  accountId!: number;

  @PositiveMoney()
  amount!: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  date?: Date;
}

/** A visa card lost: reported, its balance moved, its unmatched lines put where they belong. */
@Controller('finance/cards')
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Post(':id/lost')
  @RequireAnyPermission(
    'finance.accounts.manage',
    'finance.movements.create',
    'finance.bank.record',
  )
  lost(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LostCardDto,
  ) {
    return this.cards.reportLost(actor, id, dto);
  }

  @Post(':id/replace')
  @RequireAnyPermission('finance.accounts.manage', 'finance.movements.create')
  replace(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplaceCardDto,
  ) {
    return this.cards.replace(actor, id, dto.toAccountId, dto.date);
  }

  /** From the reconciliation: a statement line with no receipt, put on the bank, the company or the holder. */
  @Post(':id/unmatched')
  @RequirePermissions('finance.bank.reconcile')
  unmatched(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UnmatchedLineDto,
  ) {
    return this.cards.unmatched(actor, id, dto);
  }

  @Get(':id/claims')
  @RequireAnyPermission(
    'finance.balances.view',
    'finance.bank.reconcile',
    'finance.accounts.manage',
  )
  claims(@Param('id', ParseIntPipe) id: number) {
    return this.cards.claims(id);
  }

  @Post('claims/:claimId/recover')
  @RequireAnyPermission('finance.bank.reconcile', 'finance.movements.create')
  recover(
    @CurrentUser() actor: AuthUser,
    @Param('claimId', ParseIntPipe) claimId: number,
    @Body() dto: RecoverClaimDto,
  ) {
    return this.cards.recover(actor, claimId, dto);
  }
}
