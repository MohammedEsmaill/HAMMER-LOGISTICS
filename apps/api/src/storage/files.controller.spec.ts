import { ConfigService } from '@nestjs/config';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Response } from 'express';
import { AppConfig } from '../config/env.validation';
import type { PrismaService } from '../prisma/prisma.service';
import { CloudinaryStorage } from './cloudinary.storage';
import { FilesController } from './files.controller';
import { LocalDiskStorage } from './local-disk.storage';

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e.pdf';

async function setup(onCloud: Buffer | null, publicId = 'hammer/shipments/x') {
  const dir = await mkdtemp(join(tmpdir(), 'files-'));
  const config = { get: () => dir } as unknown as ConfigService<
    AppConfig,
    true
  >;
  const disk = new LocalDiskStorage(config);
  const cloud = {
    read: jest.fn(() => Promise.resolve(onCloud)),
  } as unknown as CloudinaryStorage;
  const found = { publicId };
  const prisma = {
    shipmentDocument: { findFirst: () => Promise.resolve(found) },
    partyDocument: { findFirst: () => Promise.resolve(null) },
    financeAttachment: { findFirst: () => Promise.resolve(null) },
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
    await files.file(KEY, res);
    expect(sent).toEqual([join(dir, KEY)]);
    expect(cloud.read).not.toHaveBeenCalled();
  });

  it('brings a file no longer on disk back from Cloudinary, and keeps it', async () => {
    const { dir, files, res, sent } = await setup(Buffer.from('%PDF-cloud'));
    await files.file(KEY, res);
    expect(sent).toEqual([join(dir, KEY)]);
    expect((await readFile(join(dir, KEY))).toString()).toBe('%PDF-cloud');
  });

  it('is not found when neither has it, or the key is not a file key', async () => {
    const { files, res } = await setup(null);
    await expect(files.file(KEY, res)).rejects.toThrow('الملف غير موجود');
    await expect(files.file('../.env', res)).rejects.toThrow('الملف غير موجود');
  });
});
