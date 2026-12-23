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
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { CardPaymentsService } from './card-payments.service';
import {
  CardItemDto,
  CardPaymentsQueryDto,
  CreateCardPaymentDto,
  UpdateCardPaymentDto,
} from './dto/card-payment.dto';

/** The treasury manager and the accountant record; the reviewers and the journal read. */
const RECORD = ['finance.custody.manage', 'finance.bank.record'] as const;
const READ = [
  ...RECORD,
  'finance.journal.view',
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.review',
  'finance.approve',
] as const;

@Controller('finance/card-payments')
export class CardPaymentsController {
  constructor(private readonly cards: CardPaymentsService) {}

  @Get('items')
  @RequireAnyPermission(...READ, 'lookups.manage')
  items() {
    return this.cards.items();
  }

  @Post('items')
  @RequireAnyPermission('lookups.manage', 'finance.custody.manage')
  addItem(@CurrentUser() actor: AuthUser, @Body() dto: CardItemDto) {
    return this.cards.addItem(actor, dto.name);
  }

  @Delete('items/:id')
  @RequireAnyPermission('lookups.manage', 'finance.custody.manage')
  removeItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.cards.removeItem(actor, id);
  }

  /** The clearers' debit cards a receipt may be paid from, each with its owner's position. */
  @Get('debit-cards')
  @RequireAnyPermission(...READ)
  debitCards() {
    return this.cards.debitCards();
  }

  @Get()
  @RequireAnyPermission(...READ)
  list(@Query() q: CardPaymentsQueryDto) {
    return this.cards.list(q);
  }

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.cards.get(id);
  }

  @Post()
  @RequireAnyPermission(...RECORD)
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateCardPaymentDto) {
    return this.cards.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCardPaymentDto,
  ) {
    return this.cards.update(actor, id, dto);
  }
}
