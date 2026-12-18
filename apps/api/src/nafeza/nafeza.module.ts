import { Module } from '@nestjs/common';
import { AcidsService } from './acids.service';
import { NafezaController } from './nafeza.controller';
import { NafezaService } from './nafeza.service';

@Module({
  controllers: [NafezaController],
  providers: [NafezaService, AcidsService],
  exports: [NafezaService, AcidsService],
})
export class NafezaModule {}
