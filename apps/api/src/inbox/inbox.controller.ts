import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { IsIn, IsOptional } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { InboxService } from './inbox.service';

export class InboxQueryDto {
  /** the alerts, or «حركة النظام» (the CEO's and financial relations') */
  @IsOptional()
  @IsIn(['alerts', 'activity'])
  tab?: 'alerts' | 'activity';

  @IsOptional()
  @IsIn(['unread', 'read'])
  read?: 'unread' | 'read';
}

/** The bell: every signed-in user, their own alerts only. */
@Controller('inbox')
export class InboxController {
  constructor(private readonly inbox: InboxService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser, @Query() q: InboxQueryDto) {
    return this.inbox.list(actor, q.tab ?? 'alerts', q.read);
  }

  @Post('read-all')
  @HttpCode(204)
  readAll(@CurrentUser() actor: AuthUser, @Query() q: InboxQueryDto) {
    return this.inbox.readAll(actor, q.tab);
  }

  /** back to unread: to come back to it */
  @Post(':id/unread')
  @HttpCode(204)
  unread(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.inbox.unread(actor, id);
  }

  @Post(':id/read')
  @HttpCode(204)
  read(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.inbox.read(actor, id);
  }
}
