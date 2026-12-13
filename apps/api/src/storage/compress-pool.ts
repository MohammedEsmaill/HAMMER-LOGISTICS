import { Logger } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import * as compress from './compress';
import type { CompressJob, CompressResult } from './compress';

/** The worker's file, built next to this one (absent when run from the sources, in tests). */
const WORKER_FILE = join(__dirname, 'compress.worker.js');
/** As many workers as the server has cores, up to 4: each takes one picture at a time. */
const SIZE = Math.max(1, Math.min(4, availableParallelism()));

const logger = new Logger('CompressPool');

interface Task {
  job: CompressJob;
  resolve: (r: CompressResult) => void;
  reject: (e: Error) => void;
}
interface Slot {
  worker: Worker;
  task: Task | null;
}

export type WorkerReply =
  | { ok: true; result: CompressResult }
  | { ok: false; message: string; status?: number };

const slots: Slot[] = [];
const queue: Task[] = [];
let broken = false;

/** An error from the worker as it was thrown there (a refused photo stays a 400). */
function errorOf(reply: Extract<WorkerReply, { ok: false }>): Error {
  const e = new Error(reply.message) as Error & { status?: number };
  if (reply.status) e.status = reply.status;
  return e;
}

function spawn(): Slot | null {
  try {
    const worker = new Worker(WORKER_FILE);
    worker.unref();
    const slot: Slot = { worker, task: null };
    let answered = false;
    let gone = false;
    worker.on('message', (reply: WorkerReply) => {
      answered = true;
      const task = slot.task;
      slot.task = null;
      if (task) {
        if (reply.ok) task.resolve(reply.result);
        else task.reject(errorOf(reply));
      }
      next();
    });
    const lost = (why: unknown) => {
      if (gone) return;
      gone = true;
      const i = slots.indexOf(slot);
      if (i >= 0) slots.splice(i, 1);
      // one that never started (no worker file, no threads): no more workers
      if (!answered) broken = true;
      logger.warn(`A compress worker stopped: ${String(why)}`);
      // its job done here; a new worker takes the next ones
      const task = slot.task;
      slot.task = null;
      if (task) inline(task);
      next();
    };
    worker.on('error', lost);
    worker.on('exit', (code) => code !== 0 && lost(`exit ${code}`));
    slots.push(slot);
    return slot;
  } catch (e) {
    broken = true;
    logger.warn(`Compressing on the main thread: ${String(e)}`);
    return null;
  }
}

function next() {
  while (queue.length) {
    let slot = slots.find((s) => !s.task);
    if (!slot && !broken && slots.length < SIZE) slot = spawn() ?? undefined;
    if (!slot) {
      if (broken && !slots.length) {
        // no workers at all: done here, one by one
        const task = queue.shift()!;
        inline(task);
        continue;
      }
      return;
    }
    const task = queue.shift()!;
    slot.task = task;
    slot.worker.postMessage(task.job);
  }
}

function inline(task: Task) {
  compress.doCompressJob(task.job).then(task.resolve, task.reject);
}

/** The workers started ahead (at the server's start), so the first upload does not wait for them. */
export function warmCompressPool() {
  if (!existsSync(WORKER_FILE)) return;
  while (!broken && slots.length < SIZE && spawn());
}

/**
 * A compress job on a worker thread, so decoding and encoding the pictures never holds
 * up the other users' requests, and a scan's pages are done side by side. Run from the
 * sources (the tests) it is done on this thread.
 */
export function runCompressJob(job: CompressJob): Promise<CompressResult> {
  return new Promise((resolve, reject) => {
    const task = { job, resolve, reject };
    if (!existsSync(WORKER_FILE)) broken = true;
    queue.push(task);
    next();
  });
}
