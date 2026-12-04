import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import {
  CreateBankAccountDto,
  LedgerQueryDto,
  UpdateAccountDto,
} from './dto/account.dto';
import { MoneyAccountsService } from './money-accounts.service';

@Controller('finance/accounts')
export class MoneyAccountsController {
  constructor(private readonly accounts: MoneyAccountsService) {}

  /** Who records movements needs the accounts to pick from, with their balances. */
  @Get()
  @RequireAnyPermission(
    'finance.balances.view',
    'finance.movements.create',
    'finance.accounts.manage',
    'finance.parties.record',
    'finance.bank.record',
    'assets.transact',
  )
  list(@CurrentUser() actor: AuthUser) {
    return this.accounts.list(actor);
  }

  @Post()
  @RequirePermissions('finance.accounts.manage')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateBankAccountDto) {
    return this.accounts.createBank(actor, dto);
  }

  @Patch(':id')
  @RequirePermissions('finance.accounts.manage')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.accounts.update(actor, id, dto);
  }

  /** The CEO / moderator delete a bank account or a visa card (balance zero). */
  @Delete(':id')
  @RequirePermissions('finance.accounts.manage')
  remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.accounts.remove(actor, id);
  }

  @Get(':id/movements')
  @RequirePermissions('finance.balances.view')
  ledger(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: LedgerQueryDto,
  ) {
    return this.accounts.ledger(actor, id, query);
  }
}
