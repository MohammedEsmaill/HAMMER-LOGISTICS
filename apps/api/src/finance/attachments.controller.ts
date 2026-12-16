import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsString, MaxLength, MinLength } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import {
  AttachmentsService,
  MAX_ATTACHMENT_BYTES,
} from './attachments.service';

class AttachmentDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم المرفق' })
  @MaxLength(120)
  name!: string;
}

/** Who records money, and who reviews it. */
const RECORD = [
  'finance.movements.create',
  'finance.bank.record',
  'finance.custody.manage',
  'finance.expenses.manage',
  'finance.fees.pay',
  'finance.parties.record',
  'finance.payroll.manage',
  'finance.collections.manage',
] as const;
/** the reviewers, and the client accountant (from the shipment account) */
export const READ = [
  ...RECORD,
  'finance.journal.view',
  'finance.review',
  'finance.approve',
  'finance.statement.manage',
] as const;

@Controller('finance/attachments/:type/:id')
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Get()
  @RequireAnyPermission(...READ)
  list(@Param('type') type: string, @Param('id', ParseIntPipe) id: number) {
    return this.attachments.list(type, id);
  }

  /** multipart/form-data: "file" (PDF or a photo) + "name". */
  @Post()
  @RequireAnyPermission(...RECORD)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_ATTACHMENT_BYTES + 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() actor: AuthUser,
    @Param('type') type: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AttachmentDto,
    @UploadedFile()
    file: { buffer: Buffer; originalname: string; size: number } | undefined,
  ) {
    return this.attachments.upload(actor, type, id, dto.name, file);
  }

  @Delete(':attachmentId')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approve',
    'finance.approved.edit',
    'finance.edit.approved',
  )
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() actor: AuthUser,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
  ) {
    return this.attachments.remove(actor, attachmentId);
  }
}
