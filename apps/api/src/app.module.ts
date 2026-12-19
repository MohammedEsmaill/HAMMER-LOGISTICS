import { PortalModule } from './portal/portal.module';
import { EinvoiceModule } from './einvoice/einvoice.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BackupsModule } from './backups/backups.module';
import { IntegrityModule } from './integrity/integrity.module';
import { InboxModule } from './inbox/inbox.module';
import { PushModule } from './push/push.module';
import { MeModule } from './me/me.module';
import { PartyDocumentsModule } from './party-documents/party-documents.module';
import { SearchModule } from './search/search.module';
import { ClearersModule } from './clearers/clearers.module';
import { ClientsModule } from './clients/clients.module';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { PayloadTooLargeFilter } from './common/filters/payload-too-large.filter';
import { validateEnv } from './config/env.validation';
import { EmployeesModule } from './employees/employees.module';
import { LookupsModule } from './lookups/lookups.module';
import { NafezaModule } from './nafeza/nafeza.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { RolesModule } from './roles/roles.module';
import { FinanceModule } from './finance/finance.module';
import { HealthController } from './health/health.controller';
import { SettingsModule } from './settings/settings.module';
import { ShipmentsModule } from './shipments/shipments.module';
import { BlReaderModule } from './bl-reader/bl-reader.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';
import { AttendanceModule } from './attendance/attendance.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    PrismaModule,
    AuditModule,
    StorageModule,
    AuthModule,
    RolesModule,
    UsersModule,
    EmployeesModule,
    ClearersModule,
    ClientsModule,
    LookupsModule,
    NafezaModule,
    ShipmentsModule,
    BlReaderModule,
    FinanceModule,
    EinvoiceModule,
    SettingsModule,
    NotificationsModule,
    BackupsModule,
    IntegrityModule,
    InboxModule,
    PushModule,
    MeModule,
    AttendanceModule,
    PartyDocumentsModule,
    DashboardModule,
    SearchModule,
    PortalModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
    { provide: APP_FILTER, useClass: PayloadTooLargeFilter },
  ],
})
export class AppModule {}
