import {
  Body,
  Controller,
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
  CreatePartyDto,
  CreatePartyMovementDto,
  PartyStatementQueryDto,
  UpdatePartyDto,
  UpdatePartyMovementDto,
} from './dto/party.dto';
import {
  CreatePartyBoxDto,
  CreatePartyBoxEntryDto,
  PartyBoxLinesQueryDto,
  UpdatePartyBoxDto,
  UpdatePartyBoxEntryDto,
} from './dto/party-box.dto';
import { PartiesService } from './parties.service';
import { PartyBoxesService } from './party-boxes.service';

/** Reading: who sees the internal accounts, records on them or approves them. */
const READ = [
  'finance.parties.view',
  'finance.parties.record',
  'finance.review',
  'finance.approve',
] as const;

/** Editing a movement: the service lets the author edit until approval, then only the CEO. */
const EDIT = [
  'finance.parties.record',
  'finance.approved.edit',
  'finance.edit.approved',
] as const;

/** The internal accounts: sister companies and owners, and their movements. */
@Controller('finance/parties')
export class PartiesController {
  constructor(private readonly parties: PartiesService) {}

  /** Who only sets the parties up (the moderator) sees them without their balances. */
  @Get()
  @RequireAnyPermission(...READ, 'finance.parties.manage')
  list(@CurrentUser() actor: AuthUser) {
    return this.parties.list(actor);
  }

  @Get('options')
  @RequireAnyPermission(...READ, 'finance.accounts.manage')
  options() {
    return this.parties.options();
  }

  @Post()
  @RequirePermissions('finance.parties.manage')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreatePartyDto) {
    return this.parties.createParty(actor, dto);
  }

  @Patch(':id')
  @RequirePermissions('finance.parties.manage')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePartyDto,
  ) {
    return this.parties.updateParty(actor, id, dto);
  }

  @Get(':id/statement')
  @RequireAnyPermission(...READ)
  statement(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: PartyStatementQueryDto,
  ) {
    return this.parties.statement(id, q);
  }
}

@Controller('finance/party-movements')
export class PartyMovementsController {
  constructor(private readonly parties: PartiesService) {}

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.parties.get(id);
  }

  @Post()
  @RequirePermissions('finance.parties.record')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreatePartyMovementDto) {
    return this.parties.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(...EDIT)
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePartyMovementDto,
  ) {
    return this.parties.update(actor, id, dto);
  }
}

/** A sister company's own cash boxes (one per currency), their statements and entries. */
@Controller('finance/parties/:partyId/boxes')
export class PartyBoxesController {
  constructor(private readonly boxes: PartyBoxesService) {}

  @Get()
  @RequireAnyPermission(...READ)
  list(@Param('partyId', ParseIntPipe) partyId: number) {
    return this.boxes.boxes(partyId);
  }

  @Post()
  @RequirePermissions('finance.parties.manage')
  create(
    @CurrentUser() actor: AuthUser,
    @Param('partyId', ParseIntPipe) partyId: number,
    @Body() dto: CreatePartyBoxDto,
  ) {
    return this.boxes.create(actor, partyId, dto);
  }
}

@Controller('finance/party-boxes')
export class PartyBoxController {
  constructor(private readonly boxes: PartyBoxesService) {}

  @Patch(':id')
  @RequirePermissions('finance.parties.manage')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePartyBoxDto,
  ) {
    return this.boxes.update(actor, id, dto);
  }

  @Get(':id/lines')
  @RequireAnyPermission(...READ)
  lines(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: PartyBoxLinesQueryDto,
  ) {
    return this.boxes.lines(id, q);
  }
}

@Controller('finance/party-box-entries')
export class PartyBoxEntriesController {
  constructor(private readonly boxes: PartyBoxesService) {}

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.boxes.getEntry(id);
  }

  @Post()
  @RequirePermissions('finance.parties.record')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreatePartyBoxEntryDto) {
    return this.boxes.createEntry(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(...EDIT)
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePartyBoxEntryDto,
  ) {
    return this.boxes.updateEntry(actor, id, dto);
  }
}
