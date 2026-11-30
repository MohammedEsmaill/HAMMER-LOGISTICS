import type { PrismaService } from '../prisma/prisma.service';
import type { CloudinaryStorage } from './cloudinary.storage';
import { DocumentSyncService } from './document-sync.service';
import type { LocalDiskStorage } from './local-disk.storage';

describe('DocumentSyncService', () => {
  it('renames the files that went up without their type, and keeps the new id', async () => {
    const saved: unknown[] = [];
    const table = (rows: object[]) => ({
      findMany: jest.fn((args: { where: { publicId?: unknown } }) =>
        // the upload pass looks for local files; the rename pass for unnamed ones
        Promise.resolve('AND' in args.where ? rows : []),
      ),
      update: jest.fn((args: unknown) => {
        saved.push(args);
        return Promise.resolve();
      }),
    });
    const prisma = {
      shipmentDocument: table([
        { id: 1, publicId: 'hammer/shipments/x/abc', localKey: 'k.pdf' },
      ]),
      partyDocument: table([]),
      financeAttachment: table([
        { id: 7, publicId: 'hammer/finance/card/1/def', localKey: 'q.jpg' },
      ]),
    } as unknown as PrismaService;
    const cloud = {
      configured: true,
      addExtension: jest.fn((id: string, ext: string) =>
        Promise.resolve(`${id}.${ext}`),
      ),
    } as unknown as CloudinaryStorage;
    const sync = new DocumentSyncService(prisma, {} as LocalDiskStorage, cloud);
    await sync.run();
    expect(saved).toEqual([
      { where: { id: 1 }, data: { publicId: 'hammer/shipments/x/abc.pdf' } },
      { where: { id: 7 }, data: { publicId: 'hammer/finance/card/1/def.jpg' } },
    ]);
  });
});
