import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryStorage } from './cloudinary.storage';
import { FileExt } from './file-storage';
import { partyFolder, shipmentFolder } from './folders';
import { LocalDiskStorage } from './local-disk.storage';

const BATCH = 20;

/**
 * Uploads the files still on this server's disk only: every new one a few seconds after
 * it is saved (the user does not wait for Cloudinary), those saved while the internet
 * was down, and the old ones from before Cloudinary was configured. Every minute too
 * while Cloudinary is configured; the copy on disk stays as a backup.
 */
@Injectable()
export class DocumentSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DocumentSyncService.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  /** a pass asked for while one runs: run again after it */
  private again = false;
  private soonTimer?: NodeJS.Timeout;
  /** files missing from disk: logged once, not retried every minute */
  private readonly missing = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly disk: LocalDiskStorage,
    private readonly cloud: CloudinaryStorage,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || !this.cloud.configured) return;
    setTimeout(() => void this.run(), 30_000).unref();
    this.timer = setInterval(() => void this.run(), 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.soonTimer) clearTimeout(this.soonTimer);
  }

  /** A new file was saved: a pass in a few seconds (once its record is written). */
  soon() {
    if (process.env.NODE_ENV === 'test' || !this.cloud.configured) return;
    if (this.soonTimer) return;
    this.soonTimer = setTimeout(() => {
      this.soonTimer = undefined;
      void this.run();
    }, 3_000);
    this.soonTimer.unref();
  }

  /** One pass; returns how many files went up. */
  async run(): Promise<number> {
    if (!this.cloud.configured) return 0;
    if (this.running) {
      this.again = true;
      return 0;
    }
    this.running = true;
    this.again = false;
    let done = 0;
    try {
      const shipments = await this.prisma.shipmentDocument.findMany({
        where: { publicId: { startsWith: 'local:' }, deletedAt: null },
        select: {
          id: true,
          localKey: true,
          section: true,
          shipment: { select: { fileNo: true } },
        },
        take: BATCH,
      });
      for (const d of shipments) {
        const up = await this.push(
          d.localKey,
          shipmentFolder(d.shipment.fileNo, d.section),
        );
        if (!up) continue;
        await this.prisma.shipmentDocument.update({
          where: { id: d.id },
          data: up,
        });
        done++;
      }
      const parties = await this.prisma.partyDocument.findMany({
        where: { publicId: { startsWith: 'local:' } },
        select: {
          id: true,
          localKey: true,
          client: { select: { name: true } },
          factory: { select: { name: true } },
        },
        take: BATCH,
      });
      for (const d of parties) {
        const up = await this.push(
          d.localKey,
          partyFolder(d.client, d.factory),
        );
        if (!up) continue;
        await this.prisma.partyDocument.update({
          where: { id: d.id },
          data: up,
        });
        done++;
      }
      const attachments = await this.prisma.financeAttachment.findMany({
        where: { publicId: { startsWith: 'local:' }, deletedAt: null },
        select: { id: true, localKey: true, docType: true, docId: true },
        take: BATCH,
      });
      for (const d of attachments) {
        const up = await this.push(
          d.localKey,
          `hammer/finance/${d.docType.toLowerCase()}/${d.docId}`,
        );
        if (!up) continue;
        await this.prisma.financeAttachment.update({
          where: { id: d.id },
          data: up,
        });
        done++;
      }
      done += await this.nameOldFiles();
    } catch (e) {
      // still offline: the next pass tries again
      this.logger.warn(`Upload pass stopped: ${String(e)}`);
    } finally {
      this.running = false;
    }
    if (done) this.logger.log(`Uploaded ${done} file(s) to Cloudinary`);
    if (this.again) this.soon();
    return done;
  }

  /**
   * The files that went up before their names carried their type (a download had no
   * .pdf and Windows could not open it): renamed on Cloudinary, a few each pass.
   */
  private async nameOldFiles(): Promise<number> {
    const unnamed = {
      AND: [
        { NOT: { publicId: { startsWith: 'local:' } } },
        { NOT: { publicId: { endsWith: '.pdf' } } },
        { NOT: { publicId: { endsWith: '.jpg' } } },
        { NOT: { publicId: { endsWith: '.png' } } },
      ],
    };
    const select = { id: true, publicId: true, localKey: true } as const;
    const tables = [
      {
        rows: await this.prisma.shipmentDocument.findMany({
          where: unnamed,
          select,
          take: BATCH,
        }),
        save: (id: number, publicId: string) =>
          this.prisma.shipmentDocument.update({
            where: { id },
            data: { publicId },
          }),
      },
      {
        rows: await this.prisma.partyDocument.findMany({
          where: unnamed,
          select,
          take: BATCH,
        }),
        save: (id: number, publicId: string) =>
          this.prisma.partyDocument.update({
            where: { id },
            data: { publicId },
          }),
      },
      {
        rows: await this.prisma.financeAttachment.findMany({
          where: unnamed,
          select,
          take: BATCH,
        }),
        save: (id: number, publicId: string) =>
          this.prisma.financeAttachment.update({
            where: { id },
            data: { publicId },
          }),
      },
    ];
    let renamed = 0;
    for (const t of tables) {
      for (const r of t.rows) {
        if (this.missing.has(r.publicId)) continue;
        const ext = (r.localKey?.split('.').pop() ?? 'pdf') as FileExt;
        try {
          await t.save(r.id, await this.cloud.addExtension(r.publicId, ext));
          renamed++;
        } catch (e) {
          // not on Cloudinary (deleted there by hand): left as it is
          this.missing.add(r.publicId);
          this.logger.warn(
            `Could not rename ${r.publicId} on Cloudinary: ${String(e)}`,
          );
        }
      }
    }
    if (renamed)
      this.logger.log(
        `Renamed ${renamed} file(s) on Cloudinary to carry their type`,
      );
    return 0;
  }

  private async push(localKey: string | null, folder: string) {
    if (!localKey || this.missing.has(localKey)) return null;
    const file = await this.disk.read(localKey);
    if (!file) {
      this.missing.add(localKey);
      this.logger.error(
        `${localKey} is not on disk: it cannot go up to Cloudinary`,
      );
      return null;
    }
    const ext = localKey.split('.').pop() as FileExt;
    const stored = await this.cloud.upload(file, {
      folder,
      fileName: randomUUID(),
      ext,
    });
    // the link stays on this computer's copy; Cloudinary keeps the other one
    return { publicId: stored.publicId };
  }
}
