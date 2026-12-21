import { Module } from '@nestjs/common';
import { EinvoiceController } from './einvoice.controller';
import { EinvoiceService } from './einvoice.service';
import { EtaClient } from './eta-client';

@Module({
  controllers: [EinvoiceController],
  providers: [EinvoiceService, EtaClient],
  exports: [EtaClient, EinvoiceService],
})
export class EinvoiceModule {}
