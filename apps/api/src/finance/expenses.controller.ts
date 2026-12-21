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
  CreateExpenseDto,
  ExpensesQueryDto,
  UpdateExpenseDto,
  CreateExpenseTypeDto,
  UpdateExpenseTypeDto,
} from './dto/expense.dto';
import { ExpensesService } from './expenses.service';
import type { ExpenseCategory } from '@prisma/client';

const READ = [
  'finance.expenses.manage',
  'finance.expenses.report',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.journal.view',
  'finance.bank.record',
] as const;

@Controller('finance/expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('types')
  @RequireAnyPermission(...READ, 'lookups.add', 'lookups.manage')
  types() {
    return this.expenses.types();
  }

  /** The main items, with the ones taken off the list. */
  @Get('categories')
  @RequireAnyPermission(...READ, 'lookups.add', 'lookups.manage')
  categories() {
    return this.expenses.categories();
  }

  /** Takes a main item off the list (nothing under it) or brings it back: the CEO and the moderator. */
  @Delete('categories/:key')
  @RequirePermissions('lookups.manage')
  hideCategory(@CurrentUser() actor: AuthUser, @Param('key') key: string) {
    return this.expenses.setCategoryHidden(actor, key as ExpenseCategory, true);
  }

  @Post('categories/:key/restore')
  @RequirePermissions('lookups.manage')
  restoreCategory(@CurrentUser() actor: AuthUser, @Param('key') key: string) {
    return this.expenses.setCategoryHidden(actor, key as ExpenseCategory, false);
  }

  /** Deletes a sub item nothing was recorded on: the CEO and the moderator. */
  @Delete('types/:id')
  @RequirePermissions('lookups.manage')
  removeType(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.expenses.removeType(actor, id);
  }

  /** A new item on the fixed list: from the fixed lists, or the treasury manager from the expense form. */
  @Post('types')
  @RequireAnyPermission('lookups.manage', 'finance.expenses.manage')
  createType(@CurrentUser() actor: AuthUser, @Body() dto: CreateExpenseTypeDto) {
    return this.expenses.createType(
      actor,
      dto.name,
      dto.category,
      dto.requiresReceipt ?? true,
    );
  }

  /** Moves a type under another main item, or renames it (the fixed lists). */
  @Patch('types/:id')
  @RequireAnyPermission('finance.expenses.manage', 'finance.approved.edit', 'finance.edit.approved', 'lookups.manage')
  setCategory(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExpenseTypeDto,
  ) {
    return this.expenses.setCategory(
      actor,
      id,
      dto.category,
      dto.name,
      dto.requiresReceipt,
    );
  }

  @Get('report')
  @RequirePermissions('finance.expenses.report')
  report(@Query() q: ExpensesQueryDto) {
    return this.expenses.report(q);
  }

  @Get()
  @RequireAnyPermission(...READ)
  list(@Query() q: ExpensesQueryDto) {
    return this.expenses.list(q);
  }

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.expenses.get(id);
  }

  /** Cash: the treasury manager. From a bank: the accountant too (the service checks). */
  @Post()
  @RequireAnyPermission('finance.expenses.manage', 'finance.bank.record')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateExpenseDto) {
    return this.expenses.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(
    'finance.expenses.manage',
    'finance.bank.record',
    'finance.approved.edit', 'finance.edit.approved',
  )
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expenses.update(actor, id, dto);
  }
}
