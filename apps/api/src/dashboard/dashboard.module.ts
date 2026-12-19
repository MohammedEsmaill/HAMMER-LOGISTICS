import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { NafezaModule } from '../nafeza/nafeza.module';
import { PartyDocumentsModule } from '../party-documents/party-documents.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { NavCountsService } from './nav-counts.service';

@Module({
  imports: [FinanceModule, PartyDocumentsModule, NafezaModule],
  controllers: [DashboardController],
  providers: [DashboardService, NavCountsService],
})
export class DashboardModule {}
