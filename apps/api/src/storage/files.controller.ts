import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Public } from '../auth/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryStorage } from './cloudinary.storage';
import { isLocal } from './file-storage';
import { LocalDiskStorage } from './local-disk.storage';

const typeOf = (key: string) =>
  key.endsWith('.png')
    ? 'image/png'
    : key.endsWith('.jpg')
      ? 'image/jpeg'
      : 'application/pdf';

/**
 * Serves the uploaded files from this server's disk. Like a Cloudinary link, the random
 * name is the key: the PDF opens in a new tab, where no access token travels. A file no
 * longer on disk (a new computer, a lost folder) is brought back from Cloudinary and kept.
 */
@Controller('files')
export class FilesController {
  constructor(
    private readonly disk: LocalDiskStorage,
    private readonly cloud: CloudinaryStorage,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Get(':key')
  async file(@Param('key') key: string, @Res() res: Response) {
    const path = this.disk.path(key);
    if (!path) throw new NotFoundException('الملف غير موجود');
    if (!existsSync(path)) {
      const publicId = await this.cloudId(key);
      const bytes = publicId ? await this.cloud.read(publicId) : null;
      if (!bytes) throw new NotFoundException('الملف غير موجود');
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes);
    }
    res.setHeader('Content-Type', typeOf(key));
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(path);
  }

  /** The Cloudinary copy of the file kept on disk under this key, if it went up. */
  private async cloudId(localKey: string): Promise<string | null> {
    const where = { localKey };
    const found =
      (await this.prisma.shipmentDocument.findFirst({
        where,
        select: { publicId: true },
      })) ??
      (await this.prisma.partyDocument.findFirst({
        where,
        select: { publicId: true },
      })) ??
      (await this.prisma.financeAttachment.findFirst({
        where,
        select: { publicId: true },
      }));
    return found && !isLocal(found.publicId) ? found.publicId : null;
  }
}
