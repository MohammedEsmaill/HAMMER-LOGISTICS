import { Module } from '@nestjs/common';
import {
  IssuingCompaniesController,
  IssuingCompaniesService,
} from './issuing-companies';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

@Module({
  controllers: [SettingsController, IssuingCompaniesController],
  providers: [SettingsService, IssuingCompaniesService],
  exports: [SettingsService],
})
export class SettingsModule {}
