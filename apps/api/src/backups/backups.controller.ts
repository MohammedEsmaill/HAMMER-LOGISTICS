import {
  BadRequestException,
  Controller,
  Body,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { Public } from '../auth/decorators/public.decorator';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { BackupExportService } from './backup-export.service';
import { BackupsService } from './backups.service';

export class ExportDto {
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password!: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;
}

/** Backups: the CEO only. */
@Controller('backups')
@RequirePermissions('backups.manage')
export class BackupsController {
  constructor(
    private readonly backups: BackupsService,
    private readonly exports: BackupExportService,
  ) {}

  @Get()
  async status() {
    return {
      ...(await this.backups.status()),
      export: {
        progress: this.exports.progress,
        lastError: this.exports.lastError,
        files: await this.exports.list(),
      },
    };
  }

  /** The full copy for the CEO's computer: a ZIP with its own password. */
  @Post('export')
  @HttpCode(202)
  export(@CurrentUser() actor: AuthUser, @Body() dto: ExportDto) {
    return this.exports.start(actor, dto);
  }

  @Post('exports/:name/ticket')
  @HttpCode(200)
  ticket(@Param('name') name: string) {
    return this.exports.ticket(name);
  }

  @Delete('exports/:name')
  @HttpCode(204)
  async removeExport(
    @CurrentUser() actor: AuthUser,
    @Param('name') name: string,
  ) {
    await this.exports.remove(actor, name);
  }

  @Post()
  create(@CurrentUser() actor: AuthUser) {
    return this.backups.create('MANUAL', actor.email);
  }

  /** The newest backup restored into a spare database and counted. */
  @Post('verify')
  @HttpCode(200)
  verify() {
    return this.backups.verify();
  }

  @Get('offsite')
  offsite() {
    return this.backups.offsiteList();
  }

  @Post('offsite/sync')
  @HttpCode(200)
  syncOffsite() {
    return this.backups.syncOffsite();
  }

  @Post('offsite/:name/fetch')
  @HttpCode(200)
  fetchOffsite(@CurrentUser() actor: AuthUser, @Param('name') name: string) {
    return this.backups.fetchOffsite(actor, name);
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      dest: tmpdir(),
      limits: { fileSize: 4 * 1024 ** 3 },
    }),
  )
  upload(
    @CurrentUser() actor: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('اختر ملف النسخة');
    return this.backups.upload(actor, file.path);
  }

  @Get(':name/download')
  download(
    @Param('name') name: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = this.backups.path(name);
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${name}"`,
    });
    return new StreamableFile(createReadStream(file));
  }

  @Post(':name/restore')
  @HttpCode(200)
  restore(@CurrentUser() actor: AuthUser, @Param('name') name: string) {
    return this.backups.restore(actor, name);
  }

  @Delete(':name')
  @HttpCode(204)
  async remove(@CurrentUser() actor: AuthUser, @Param('name') name: string) {
    await this.backups.remove(actor, name);
  }
}

/**
 * A full copy's download by its one-time link (a minute, from the CEO's page): the
 * browser saves it straight to disk, however large, with no token in the address bar.
 */
@Controller('backup-downloads')
export class BackupDownloadsController {
  constructor(private readonly exports: BackupExportService) {}

  @Public()
  @Get(':ticket')
  download(
    @Param('ticket') ticket: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const t = this.exports.redeem(ticket);
    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${t.name}"`,
      'Cache-Control': 'no-store',
    });
    return new StreamableFile(createReadStream(t.file));
  }
}
