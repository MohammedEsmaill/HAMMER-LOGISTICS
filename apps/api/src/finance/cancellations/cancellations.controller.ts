import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CancellationStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { AuthUser } from '../../auth/auth-user';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../../auth/decorators/permissions.decorator';
import { Trim } from '../../common/validation';
import {
  CANCELABLE,
  CancellationsService,
  type CancelableType,
} from './cancellations.service';

class CancelDto {
  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب الإلغاء' })
  @MaxLength(500)
  reason!: string;

  @IsInt()
  @Min(0)
  version!: number;
}

class DeclineDto {
  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب رفض الإلغاء' })
  @MaxLength(500)
  reason!: string;
}

class ListDto {
  @IsOptional()
  @IsEnum(CancellationStatus)
  status?: CancellationStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  page?: number;
}

const typePipe = new ParseEnumPipe(
  Object.fromEntries(CANCELABLE.map((t) => [t, t])),
);

/** Cancelling money documents, and the accounts manager's requests to. */
@Controller('finance/cancellations')
export class CancellationsController {
  constructor(private readonly cancellations: CancellationsService) {}

  @Get()
  @RequireAnyPermission(
    'finance.cancel',
    'finance.cancel.request',
    'finance.approved.edit',
  )
  list(@Query() q: ListDto) {
    return this.cancellations.list(q.status);
  }

  /** Who may do what on this document (its drawer asks). */
  @Get(':type/:id')
  state(
    @CurrentUser() actor: AuthUser,
    @Param('type', typePipe) type: CancelableType,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.cancellations.state(actor, type, id);
  }

  /** Who may cancel is checked by the service (its recorder, the managers). */
  @Post(':type/:id')
  cancel(
    @CurrentUser() actor: AuthUser,
    @Param('type', typePipe) type: CancelableType,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
  ) {
    return this.cancellations.cancel(actor, type, id, dto.reason, dto.version);
  }

  @Post('requests/:id/approve')
  @RequireAnyPermission('finance.cancel', 'finance.approved.edit')
  approve(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.cancellations.decide(actor, id, true);
  }

  @Post('requests/:id/decline')
  @RequireAnyPermission('finance.cancel', 'finance.approved.edit')
  decline(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DeclineDto,
  ) {
    return this.cancellations.decide(actor, id, false, dto.reason);
  }
}
