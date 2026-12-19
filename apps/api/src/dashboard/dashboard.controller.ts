import { Controller, Get } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';
import { NavCountsService } from './nav-counts.service';

/** Every signed-in user has a dashboard: it holds only what their permissions allow. */
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly navCounts: NavCountsService,
  ) {}

  @Get()
  get(@CurrentUser() actor: AuthUser) {
    return this.dashboard.build(actor);
  }

  /** The numbers beside the sidebar's links (each for who may open its page). */
  @Get('nav-counts')
  counts(@CurrentUser() actor: AuthUser) {
    return this.navCounts.counts(actor);
  }
}
