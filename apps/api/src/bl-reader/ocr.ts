import * as path from 'node:path';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { createWorker, type Worker } from 'tesseract.js';
import type { Word } from './pages';

/** The English model ships with the API (no download): the server reads offline. */
const LANG_PATH = path.join(
  path.dirname(require.resolve('@tesseract.js-data/eng/package.json')),
  '4.0.0_best_int',
);

interface OcrWord {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}
interface OcrBlock {
  paragraphs: { lines: { words: OcrWord[] }[] }[];
}

/** One OCR worker for the API, one page at a time (a page takes a few seconds). */
@Injectable()
export class OcrService implements OnModuleDestroy {
  private worker: Promise<Worker> | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  private get() {
    this.worker ??= createWorker('eng', 1, {
      langPath: LANG_PATH,
      cacheMethod: 'none',
      gzip: true,
    }).then(async (w) => {
      // keep the spaces between words; a page is mostly one block of text
      await w.setParameters({ preserve_interword_spaces: '1' });
      return w;
    });
    return this.worker;
  }

  /** A page's words (read as one block of text: the bills' layout reads best so). */
  read(png: Buffer, width: number, height: number): Promise<Word[]> {
    const run = this.queue.then(async () => {
      const worker = await this.get();
      const { data } = await worker.recognize(png, {}, { blocks: true });
      const words: Word[] = [];
      for (const block of (data.blocks ?? []) as unknown as OcrBlock[])
        for (const p of block.paragraphs)
          for (const line of p.lines)
            for (const w of line.words) {
              const text = w.text.trim();
              if (!text) continue;
              words.push({
                text,
                x0: w.bbox.x0 / width,
                y0: w.bbox.y0 / height,
                x1: w.bbox.x1 / width,
                y1: w.bbox.y1 / height,
                conf: w.confidence,
              });
            }
      return words;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async onModuleDestroy() {
    if (this.worker) await (await this.worker).terminate();
  }
}
