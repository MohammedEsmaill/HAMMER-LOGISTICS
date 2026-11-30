import { Injectable, Logger } from '@nestjs/common';
import { CloudinaryStorage } from './cloudinary.storage';
import { FileExt, FileStorage, isLocal, StoredFile } from './file-storage';
import { LocalDiskStorage } from './local-disk.storage';

/**
 * Every file is written to this server's disk first and opened from there (fast, and
 * whatever the Cloudinary account allows). With Cloudinary configured it also goes up
 * there, the copy off this computer; when that fails (no internet) DocumentSyncService
 * uploads it later. FilesController falls back to Cloudinary when the disk copy is gone.
 */
@Injectable()
export class KeptCopyStorage implements FileStorage {
  private readonly logger = new Logger(KeptCopyStorage.name);

  constructor(
    private readonly disk: LocalDiskStorage,
    private readonly cloud: CloudinaryStorage,
  ) {}

  async upload(
    file: Buffer,
    options: { folder: string; fileName: string; ext?: FileExt },
  ): Promise<StoredFile> {
    const local = await this.disk.upload(file, options);
    if (!this.cloud.configured) return local;
    try {
      const up = await this.cloud.upload(file, options);
      // opened from this computer; Cloudinary keeps the copy
      return {
        url: local.url,
        publicId: up.publicId,
        localKey: local.localKey,
      };
    } catch {
      this.logger.warn(
        `Kept ${local.localKey} on disk until Cloudinary is reachable`,
      );
      return local;
    }
  }

  async remove(publicId: string, localKey?: string | null): Promise<void> {
    if (!isLocal(publicId) && this.cloud.configured)
      await this.cloud.remove(publicId);
    if (localKey || isLocal(publicId))
      await this.disk.remove(publicId, localKey);
  }
}
