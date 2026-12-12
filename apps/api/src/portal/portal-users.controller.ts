import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { PortalUsersService } from './portal-users.service';

export class CreatePortalUserDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم صاحب الحساب' })
  @MaxLength(100)
  displayName!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'البريد الإلكتروني غير صحيح' })
  @MaxLength(150)
  email!: string;

  @IsString()
  @MinLength(8, { message: 'كلمة السر 8 أحرف على الأقل' })
  @MaxLength(100)
  password!: string;
}

export class UpdatePortalUserDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName?: string;
}

export class ResetPortalPasswordDto {
  @IsString()
  @MinLength(8, { message: 'كلمة السر 8 أحرف على الأقل' })
  @MaxLength(100)
  password!: string;
}

/** A client's accounts on the client portal: made, stopped and reset by the staff. */
@Controller('clients/:clientId/portal-users')
@RequirePermissions('clients.portal.manage')
export class PortalUsersController {
  constructor(private readonly users: PortalUsersService) {}

  @Get()
  list(@Param('clientId', ParseIntPipe) clientId: number) {
    return this.users.list(clientId);
  }

  @Post()
  create(
    @CurrentUser() actor: AuthUser,
    @Param('clientId', ParseIntPipe) clientId: number,
    @Body() dto: CreatePortalUserDto,
  ) {
    return this.users.create(actor, clientId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('clientId', ParseIntPipe) clientId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePortalUserDto,
  ) {
    return this.users.update(actor, clientId, id, dto);
  }

  @Post(':id/reset-password')
  reset(
    @CurrentUser() actor: AuthUser,
    @Param('clientId', ParseIntPipe) clientId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPortalPasswordDto,
  ) {
    return this.users.resetPassword(actor, clientId, id, dto.password);
  }
}
