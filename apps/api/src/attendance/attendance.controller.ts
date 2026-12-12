import {
  Body,
  Controller,
  Get,
  HttpCode,
  Ip,
  Post,
  Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { todayCairo } from '../finance/money';
import { AttendanceService } from './attendance.service';

export class ActivityPingDto {
  /** seconds since the user last moved on the page */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(86_400)
  idleSec!: number;
}

export class AttendanceDayDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
}

export class AttendanceMonthDto {
  @Matches(/^\d{4}-\d{2}$/)
  month!: string;
}

/** Every signed-in user's page pings here; the report is for who holds users.attendance. */
@Controller()
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post('me/activity')
  @HttpCode(200)
  ping(
    @CurrentUser() actor: AuthUser,
    @Body() dto: ActivityPingDto,
    @Ip() ip: string,
  ) {
    return this.attendance.ping(actor, dto.idleSec, ip);
  }

  @Get('attendance/day')
  @RequirePermissions('users.attendance')
  day(@Query() q: AttendanceDayDto) {
    return this.attendance.day(
      q.date ?? todayCairo().toISOString().slice(0, 10),
    );
  }

  @Get('attendance/month')
  @RequirePermissions('users.attendance')
  month(@Query() q: AttendanceMonthDto) {
    return this.attendance.month(q.month);
  }
}
