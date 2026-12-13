import { ConfigService } from '@nestjs/config';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Response } from 'express';
import type { AuthUser } from '../auth/auth-user';
import { AppConfig } from '../config/env.validation';
import type { PrismaService } from '../prisma/prisma.service';
import { CloudinaryStorage } from './cloudinary.storage';
import { FilesController } from './files.controller';
import { LocalDiskStorage } from './local-disk.storage';

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e.pdf';

/** the CEO: sees every shipment */
const CEO = {
  id: 1,
  accountType: 'EMPLOYEE',
  role: { id: 1, name: 'CEO', isSystem: true },
  roles: ['CEO'],
  permissions: new Set(),
  clientIds: null,
  portalClientId: null,
} as unknown as AuthUser;

/** a client's portal account */
const PORTAL = {
  ...CEO,
  role: { id: 2, name: 'CLIENT_PORTAL', isSystem: false },
  roles: ['CLIENT_PORTAL'],
  accountType: 'CLIENT',
  clientIds: [7],
  portalClientId: 7,
} as unknown as AuthUser;

async function setup(
  onCloud: Buffer | null,
  doc: { publicId: string; section?: string } | null = {
    publicId: 'hammer/shipments/x',
  },
) {
  const dir = await mkdtemp(join(tmpdir(), 'files-'));
  const config = { get: () => dir } as unknown as ConfigService<
    AppConfig,
    true
  >;
  const disk = new LocalDiskStorage(config);
  const cloud = {
    read: jest.fn(() => Promise.resolve(onCloud)),
  } as unknown as CloudinaryStorage;
  const found = doc && {
    shipmentId: 3,
    section: 'SHIPPING_AGENCY',
    deletedAt: null,
    ...doc,
  };
  const prisma = {
    shipmentDocument: { findFirst: () => Promise.resolve(found) },
    partyDocument: { findFirst: () => Promise.resolve(null) },
    financeAttachment: { findFirst: () => Promise.resolve(null) },
    shipment: {
      findFirst: () => Promise.resolve({ id: 3 }),
      findUnique: () => Promise.resolve({ clientId: 7 }),
    },
  } as unknown as PrismaService;
  const sent: string[] = [];
  const res = {
    setHeader: () => undefined,
    sendFile: (p: string) => sent.push(p),
  } as unknown as Response;
  return {
    dir,
    cloud,
    sent,
    res,
    files: new FilesController(disk, cloud, prisma),
  };
}

describe('FilesController', () => {
  it('opens the copy on disk', async () => {
    const { dir, files, res, sent, cloud } = await setup(null);
    await writeFile(join(dir, KEY), '%PDF-disk');
    await files.file(KEY, CEO, res);
    expect(sent).toEqual([join(dir, KEY)]);
    expect(cloud.read).not.toHaveBeenCalled();
  });

  it('brings a file no longer on disk back from Cloudinary, and keeps it', async () => {
    const { dir, files, res, sent } = await setup(Buffer.from('%PDF-cloud'));
    await files.file(KEY, CEO, res);
    expect(sent).toEqual([join(dir, KEY)]);
    expect((await readFile(join(dir, KEY))).toString()).toBe('%PDF-cloud');
  });

  it('is not found when neither has it, no record owns it, or the key is not a file key', async () => {
    const { files, res } = await setup(null);
    await expect(files.file(KEY, CEO, res)).rejects.toThrow('الملف غير موجود');
    await expect(files.file('../.env', CEO, res)).rejects.toThrow(
      'الملف غير موجود',
    );
    const orphan = await setup(Buffer.from('%PDF'), null);
    await expect(orphan.files.file(KEY, CEO, orphan.res)).rejects.toThrow(
      'الملف غير موجود',
    );
  });

  it("refuses a client's account a paper outside the portal's sections", async () => {
    const { dir, files, res } = await setup(null, {
      publicId: 'x',
      section: 'CUSTOMS',
    });
    await writeFile(join(dir, KEY), '%PDF-disk');
    await expect(files.file(KEY, PORTAL, res)).rejects.toThrow(
      'ليس لديك صلاحية لفتح هذا الملف',
    );
  });
});
