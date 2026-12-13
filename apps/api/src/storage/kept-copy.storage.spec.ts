import { ConfigService } from '@nestjs/config';
import { mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppConfig } from '../config/env.validation';
import { CloudinaryStorage } from './cloudinary.storage';
import { DocumentSyncService } from './document-sync.service';
import { KeptCopyStorage } from './kept-copy.storage';
import { LocalDiskStorage } from './local-disk.storage';

const PDF = Buffer.from('%PDF-1.7');

async function setup(cloud: Partial<CloudinaryStorage>) {
  const dir = await mkdtemp(join(tmpdir(), 'kept-'));
  const config = { get: () => dir } as unknown as ConfigService<
    AppConfig,
    true
  >;
  const disk = new LocalDiskStorage(config);
  const soon = jest.fn();
  const sync = { soon } as unknown as DocumentSyncService;
  return {
    dir,
    soon,
    kept: new KeptCopyStorage(disk, cloud as CloudinaryStorage, sync),
  };
}

describe('KeptCopyStorage', () => {
  it('keeps the file on disk and opens it from there at once; Cloudinary takes it a moment later', async () => {
    const upload = jest.fn();
    const { dir, kept, soon } = await setup({ configured: true, upload });
    const stored = await kept.upload(PDF, {
      folder: 'hammer/shipments/HL26-0001/جمارك',
      fileName: 'f',
    });
    expect(stored.publicId).toBe(`local:${stored.localKey}`);
    expect(stored.url).toBe(`/api/files/${stored.localKey}`);
    expect(await readdir(dir)).toEqual([stored.localKey]);
    // not waited for: the sync takes it up
    expect(upload).not.toHaveBeenCalled();
    expect(soon).toHaveBeenCalledTimes(1);
  });

  it('without Cloudinary, keeps the file on disk only', async () => {
    const upload = jest.fn();
    const { kept, soon } = await setup({ configured: false, upload });
    const stored = await kept.upload(PDF, { folder: 'x', fileName: 'f' });
    expect(stored.publicId).toMatch(/^local:/);
    expect(upload).not.toHaveBeenCalled();
    expect(soon).not.toHaveBeenCalled();
  });
});
