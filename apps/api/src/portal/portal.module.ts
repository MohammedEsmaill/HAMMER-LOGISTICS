import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FinanceModule } from '../finance/finance.module';
import { SettingsModule } from '../settings/settings.module';
import { PortalUsersController } from './portal-users.controller';
import { PortalUsersService } from './portal-users.service';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';

/** The client portal, and its accounts. */
@Module({
  imports: [AuthModule, FinanceModule, SettingsModule],
  controllers: [PortalController, PortalUsersController],
  providers: [PortalService, PortalUsersService],
})
export class PortalModule {}
