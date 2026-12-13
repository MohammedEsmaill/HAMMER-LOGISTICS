import { Injectable } from '@nestjs/common';
import { CloudinaryStorage } from './cloudinary.storage';
import { DocumentSyncService } from './document-sync.service';
import { FileExt, FileStorage, isLocal, StoredFile } from './file-storage';
import { LocalDiskStorage } from './local-disk.storage';

/**
 * Every file is written to this server's disk and opened from there (fast, and whatever
 * the Cloudinary account allows); the user has it at once. With Cloudinary configured,
 * DocumentSyncService takes the copy off this computer a few seconds later (and again
 * later when the internet is down). FilesController falls back to Cloudinary when the
 * disk copy is gone.
 */
@Injectable()
export class KeptCopyStorage implements FileStorage {
  constructor(
    private readonly disk: LocalDiskStorage,
    private readonly cloud: CloudinaryStorage,
    private readonly sync: DocumentSyncService,
  ) {}

  async upload(
    file: Buffer,
    options: { folder: string; fileName: string; ext?: FileExt },
  ): Promise<StoredFile> {
    const local = await this.disk.upload(file, options);
    if (this.cloud.configured) this.sync.soon();
    return local;
  }

  async remove(publicId: string, localKey?: string | null): Promise<void> {
    if (!isLocal(publicId) && this.cloud.configured)
      await this.cloud.remove(publicId);
    if (localKey || isLocal(publicId))
      await this.disk.remove(publicId, localKey);
  }
}
