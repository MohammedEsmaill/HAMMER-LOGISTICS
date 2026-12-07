import { Module } from '@nestjs/common';
import { BlReaderController } from './bl-reader.controller';
import { BlReaderService } from './bl-reader.service';
import { OcrService } from './ocr';

/** «املأ من البوليصة»: reading a bill of lading into the new-shipment form. */
@Module({
  controllers: [BlReaderController],
  providers: [BlReaderService, OcrService],
})
export class BlReaderModule {}
