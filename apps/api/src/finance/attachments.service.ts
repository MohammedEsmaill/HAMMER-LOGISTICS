import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { isOwnOnly } from '../shipments/access-scope';
import { PrismaService } from '../prisma/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../storage/file-storage';
import { toPdf } from '../storage/to-pdf';
import { APPROVABLE, ApprovableType } from './approvals/approvable';

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const ATTACHMENT_SELECT = {
  id: true,
  name: true,
  fileName: true,
  url: true,
  size: true,
  createdAt: true,
  uploadedBy: {
    select: {
      id: true,
      email: true,
      employee: { select: { fullName: true } },
      clearer: { select: { fullName: true } },
    },
  },
} satisfies Prisma.FinanceAttachmentSelect;

export const attachmentFolder = (type: string, id: number) =>
  `hammer/finance/${type.toLowerCase()}/${id}`;

/**
 * Receipts and papers on a financial document (a card payment, an expense, a transfer
 * ...): optional, any number, each with its name. A photo is kept as a PDF.
 */
@Injectable()
export class AttachmentsService {
  private readonly logger = new Logger(AttachmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async list(type: string, id: number) {
    await this.document(type, id);
    return this.prisma.financeAttachment.findMany({
      where: { docType: type, docId: id, deletedAt: null },
      select: ATTACHMENT_SELECT,
      orderBy: { id: 'asc' },
    });
  }

  async upload(
    actor: AuthUser,
    type: string,
    id: number,
    name: string,
    file: { buffer: Buffer; originalname: string; size: number } | undefined,
  ) {
    await this.document(type, id);
    if (!file || file.size === 0)
      throw new BadRequestException('اختر ملف PDF أو صورة');
    if (file.size > MAX_ATTACHMENT_BYTES)
      throw new BadRequestException('حجم الملف أكبر من 10 ميجابايت');
    const pdf = await toPdf(file.buffer);
    const stored = await this.storage.upload(pdf, {
      folder: attachmentFolder(type, id),
      fileName: randomUUID(),
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.financeAttachment.create({
          data: {
            docType: type,
            docId: id,
            name,
            fileName: Buffer.from(file.originalname, 'latin1')
              .toString('utf8')
              .replace(/\.(jpe?g|png)$/i, '.pdf'),
            url: stored.url,
            publicId: stored.publicId,
            localKey: stored.localKey,
            mimeType: 'application/pdf',
            size: pdf.length,
            uploadedById: actor.id,
          },
          select: ATTACHMENT_SELECT,
        });
        await this.audit.log(
          {
            userId: actor.id,
            action: 'UPLOAD',
            entity: 'finance_attachment',
            entityId: created.id,
            after: { ...created, type, docId: id },
          },
          tx,
        );
        return created;
      });
    } catch (error) {
      await this.storage
        .remove(stored.publicId, stored.localKey)
        .catch((e: unknown) =>
          this.logger.error(`Orphan file ${stored.publicId}: ${String(e)}`),
        );
      throw error;
    }
  }

  /** Who attached it, while the document is not approved; the approvers any time. Kept, hidden. */
  async remove(actor: AuthUser, attachmentId: number) {
    const a = await this.prisma.financeAttachment.findFirst({
      where: { id: attachmentId, deletedAt: null },
    });
    if (!a) throw new NotFoundException('المرفق غير موجود');
    const doc = await this.document(a.docType, a.docId);
    const mayDelete = isOwnOnly(actor)
      ? a.uploadedById === actor.id && doc.approval_status !== 'APPROVED'
      : can(actor, 'finance.approved.edit') ||
        can(actor, 'finance.approve') ||
        (a.uploadedById === actor.id && doc.approval_status !== 'APPROVED');
    if (!mayDelete)
      throw new ForbiddenException(
        'حذف المرفق متاح لصاحبه قبل الاعتماد، أو للمعتمِد',
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.financeAttachment.update({
        where: { id: a.id },
        data: { deletedAt: new Date(), deletedById: actor.id },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'finance_attachment',
          entityId: a.id,
          before: a,
        },
        tx,
      );
    });
  }

  private async document(type: string, id: number) {
    if (!(type in APPROVABLE))
      throw new BadRequestException('نوع المعاملة غير معروف');
    const table = APPROVABLE[type as ApprovableType].table;
    const [doc] = await this.prisma.$queryRaw<{ approval_status: string }[]>`
      SELECT "approval_status"::text AS "approval_status" FROM ${Prisma.raw(`"${table}"`)} WHERE "id" = ${id}`;
    if (!doc) throw new NotFoundException('المعاملة غير موجودة');
    return doc;
  }
}
