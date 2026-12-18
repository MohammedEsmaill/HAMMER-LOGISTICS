import { OfficesController } from './offices.controller';
import { TransportRulesController } from './transport-rules.controller';
import { Module } from '@nestjs/common';
import { LookupsController } from './lookups.controller';
import { LookupsService } from './lookups.service';

@Module({
  controllers: [LookupsController, TransportRulesController, OfficesController],
  providers: [LookupsService],
  exports: [LookupsService],
})
export class LookupsModule {}
