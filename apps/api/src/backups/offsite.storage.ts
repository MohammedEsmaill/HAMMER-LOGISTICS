import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import type { Readable } from 'node:stream';
import { AppConfig } from '../config/env.validation';

export interface OffsiteObject {
  key: string;
  size: number;
  modified: string;
}

/**
 * The storage off this server (Cloudflare R2, or any S3-compatible bucket): set by the
 * BACKUP_S3_* lines in .env. Only encrypted files are put there.
 */
@Injectable()
export class OffsiteStorage {
  private readonly client: S3Client | null;
  private readonly bucket: string;

  constructor(config: ConfigService<AppConfig, true>) {
    const endpoint = config.get('BACKUP_S3_ENDPOINT', { infer: true });
    const accessKeyId = config.get('BACKUP_S3_ACCESS_KEY_ID', { infer: true });
    const secretAccessKey = config.get('BACKUP_S3_SECRET_ACCESS_KEY', {
      infer: true,
    });
    this.bucket = config.get('BACKUP_S3_BUCKET', { infer: true }) ?? '';
    this.client =
      endpoint && accessKeyId && secretAccessKey && this.bucket
        ? new S3Client({
            endpoint,
            region: config.get('BACKUP_S3_REGION', { infer: true }) || 'auto',
            forcePathStyle: true,
            credentials: { accessKeyId, secretAccessKey },
          })
        : null;
  }

  get configured() {
    return this.client !== null;
  }

  /** Where it is, for the page (the bucket, never the keys). */
  get where() {
    return this.configured ? this.bucket : null;
  }

  private s3(): S3Client {
    if (!this.client)
      throw new Error('التخزين الخارجي غير مضبوط (BACKUP_S3_*)');
    return this.client;
  }

  async put(key: string, file: string) {
    await new Upload({
      client: this.s3(),
      params: { Bucket: this.bucket, Key: key, Body: createReadStream(file) },
      queueSize: 2,
      partSize: 16 * 1024 * 1024,
    }).done();
  }

  async get(key: string, file: string) {
    const res = await this.s3().send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    await pipeline(res.Body as Readable, createWriteStream(file));
  }

  async list(prefix: string): Promise<OffsiteObject[]> {
    const out: OffsiteObject[] = [];
    let token: string | undefined;
    do {
      const res = await this.s3().send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: token,
        }),
      );
      for (const o of res.Contents ?? [])
        if (o.Key)
          out.push({
            key: o.Key,
            size: o.Size ?? 0,
            modified: (o.LastModified ?? new Date()).toISOString(),
          });
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (token);
    return out;
  }

  async remove(keys: string[]) {
    for (let i = 0; i < keys.length; i += 1000)
      await this.s3().send(
        new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) },
        }),
      );
  }
}
