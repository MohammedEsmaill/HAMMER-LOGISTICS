import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PUSH_GROUPS, type PushGroup } from './push-groups';
import { PushService } from './push.service';

class SubscribeDto {
  @IsUrl({ protocols: ['https'], require_tld: false })
  @MaxLength(1000)
  endpoint!: string;

  @IsString()
  @MaxLength(200)
  p256dh!: string;

  @IsString()
  @MaxLength(100)
  auth!: string;

  @IsString()
  @MaxLength(80)
  label!: string;
}

class QuietDto {
  @IsBoolean()
  on!: boolean;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  from!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  to!: string;
}

class PrefsDto {
  @IsOptional()
  @IsArray()
  @IsIn(PUSH_GROUPS, { each: true })
  off?: PushGroup[];

  @IsOptional()
  @ValidateNested()
  @Type(() => QuietDto)
  quiet?: QuietDto;

  @IsOptional()
  @IsBoolean()
  hideAmounts?: boolean;
}

/** «إعداداتي ← الإشعارات»: each user their own devices and choices. */
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get('config')
  config() {
    return this.push.config();
  }

  @Get('devices')
  devices(@CurrentUser() actor: AuthUser) {
    return this.push.devices(actor);
  }

  @Post('devices')
  subscribe(@CurrentUser() actor: AuthUser, @Body() dto: SubscribeDto) {
    return this.push.subscribe(actor, dto);
  }

  @Delete('devices/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.push.remove(actor, id);
  }

  @Post('devices/:id/test')
  test(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.push.test(actor, id);
  }

  @Get('prefs')
  prefs(@CurrentUser() actor: AuthUser) {
    return this.push.prefs(actor);
  }

  @Put('prefs')
  setPrefs(@CurrentUser() actor: AuthUser, @Body() dto: PrefsDto) {
    return this.push.setPrefs(actor, dto);
  }
}
