import { Body, Controller, Get, Put } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { cleanPrefs } from './ui-prefs';

/** «إعداداتي»: each user's own screens (no permission: their own row only). */
@Controller('me')
export class MeController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('ui-prefs')
  async get(@CurrentUser() actor: AuthUser) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { uiPrefs: true },
    });
    return cleanPrefs(u.uiPrefs);
  }

  /** The whole set at once (the page sends what it holds); what is not known is dropped. */
  @Put('ui-prefs')
  async set(
    @CurrentUser() actor: AuthUser,
    @Body() body: { uiPrefs: unknown },
  ) {
    const prefs = cleanPrefs(body?.uiPrefs);
    await this.prisma.user.update({
      where: { id: actor.id },
      data: { uiPrefs: prefs as object },
    });
    return prefs;
  }
}
