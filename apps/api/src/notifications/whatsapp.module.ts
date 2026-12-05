import { Module } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';

/** The office WhatsApp link, one socket for the whole API (the alerts, a clearer's statement). */
@Module({
  providers: [WhatsappService],
  exports: [WhatsappService],
})
export class WhatsappModule {}
