import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ArrayMaxSize,
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { BlReaderService, MAX_BL_BYTES } from './bl-reader.service';

class ReadBlDto {
  /** the carrier chosen by hand, when its bill was not known */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  carrier?: string;
}

class SaveTemplateDto {
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  carrier!: string;

  /** words printed on every bill of this carrier, to know it */
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  detect!: string[];

  /** { field: { box: [x0, y0, x1, y1], page } }, checked by the service */
  @IsObject()
  fields!: Record<
    string,
    { box?: [number, number, number, number]; page?: number; pattern?: string }
  >;
}

@Controller('bl-reader')
export class BlReaderController {
  constructor(private readonly reader: BlReaderService) {}

  /** multipart/form-data: "file" (the bill: PDF or a photo), optional "carrier". */
  @Post('read')
  @RequirePermissions('shipments.create')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_BL_BYTES + 1024 * 1024 },
    }),
  )
  read(
    @Body() dto: ReadBlDto,
    @UploadedFile()
    file: { buffer: Buffer; mimetype: string; size: number } | undefined,
  ) {
    if (!file) throw new BadRequestException('ارفع البوليصة');
    return this.reader.read(file, dto.carrier);
  }

  /** The carriers' templates: built in, and taught from the settings screen. */
  @Get('templates')
  @RequireAnyPermission('lookups.manage', 'shipments.create')
  templates() {
    return this.reader.templates();
  }

  /** Teaches a carrier's template: its words and where its fields sit. */
  @Put('templates')
  @RequirePermissions('lookups.manage')
  save(@CurrentUser() actor: AuthUser, @Body() dto: SaveTemplateDto) {
    return this.reader.saveTemplate(actor, dto.carrier, dto);
  }
}
