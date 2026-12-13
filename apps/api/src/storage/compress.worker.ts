import { HttpException } from '@nestjs/common';
import { parentPort } from 'node:worker_threads';
import { doCompressJob, type CompressJob } from './compress';
import type { WorkerReply } from './compress-pool';

/** A compress worker: takes one job at a time from the pool and answers it. */
parentPort?.on('message', (job: CompressJob) => {
  // a Buffer arrives as a plain Uint8Array
  const bytes = Buffer.from(
    job.bytes.buffer,
    job.bytes.byteOffset,
    job.bytes.length,
  );
  doCompressJob({ ...job, bytes }).then(
    (result) =>
      parentPort!.postMessage({ ok: true, result } satisfies WorkerReply),
    (e: unknown) =>
      parentPort!.postMessage({
        ok: false,
        message: e instanceof Error ? e.message : String(e),
        status: e instanceof HttpException ? e.getStatus() : undefined,
      } satisfies WorkerReply),
  );
});
