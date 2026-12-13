import { Module } from '@nestjs/common';
import { BackupExportService } from './backup-export.service';
import {
  BackupDownloadsController,
  BackupsController,
} from './backups.controller';
import { BackupsService } from './backups.service';
import { OffsiteBackupService } from './offsite-backup.service';
import { OffsiteStorage } from './offsite.storage';

@Module({
  controllers: [BackupsController, BackupDownloadsController],
  providers: [
    BackupsService,
    BackupExportService,
    OffsiteBackupService,
    OffsiteStorage,
  ],
  exports: [BackupsService],
})
export class BackupsModule {}
