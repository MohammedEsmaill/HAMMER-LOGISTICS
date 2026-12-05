import { Module } from '@nestjs/common';
import { InboxModule } from '../inbox/inbox.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { ShareLinkService } from './share-link.service';
import { WhatsappModule } from './whatsapp.module';

@Module({
  imports: [InboxModule, WhatsappModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, ShareLinkService],
  exports: [NotificationsService, WhatsappModule],
})
export class NotificationsModule {}
