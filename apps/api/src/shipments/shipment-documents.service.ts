import { assertShipmentDataEditable } from './invoiced-lock';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Direction, DocumentSection, Prisma } from '@prisma/client';
import type { Tx } from '../prisma/prisma.service';
import { assertUpload, MAX_UPLOAD_BYTES, toPdf } from '../storage/compress';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../storage/file-storage';
import { shipmentFolder } from '../storage/folders';
import { isOwnOnly, shipmentScope } from './access-scope';

export const MAX_DOCUMENT_BYTES = MAX_UPLOAD_BYTES;

export const DOCUMENT_SELECT = {
  id: true,
  name: true,
  section: true,
  typeId: true,
  fileName: true,
  url: true,
  mimeType: true,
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
} satisfies Prisma.ShipmentDocumentSelect;

export interface UploadedFile {
  buffer: Buffer;
  originalname: string;
  size: number;
}

/** The papers required on a shipment of this direction. */
const requiredOn = (direction: Direction) =>
  direction === 'IMPORT' ? { requiredImport: true } : { requiredExport: true };

/**
 * The required papers of a shipment (its direction's) that are not on it yet. Its
 * invoices are not issued while one is missing.
 */
export async function missingDocuments(
  db: Tx | PrismaService,
  shipmentId: number,
) {
  const shipment = await db.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: { direction: true, client: { select: { specialCase: true } } },
  });
  const [types, present] = await Promise.all([
    db.shipmentDocumentType.findMany({
      where: {
        ...requiredOn(shipment.direction),
        // a special-case client's (حالة خاصة): its transport papers only
        ...(shipment.client.specialCase
          ? { section: 'TRANSPORT' as const }
          : {}),
        isActive: true,
        OR: [{ direction: null }, { direction: shipment.direction }],
      },
      orderBy: [{ section: 'asc' }, { sortOrder: 'asc' }],
      select: { id: true, name: true, section: true },
    }),
    db.shipmentDocument.findMany({
      where: { shipmentId, deletedAt: null, typeId: { not: null } },
      select: { typeId: true },
    }),
  ]);
  const have = new Set(present.map((d) => d.typeId));
  return types.filter((t) => !have.has(t.id));
}

/** Shipment documents: PDF (a photo becomes one), up to 10 MB, filed in four sections by type. */
@Injectable()
export class ShipmentDocumentsService {
  private readonly logger = new Logger(ShipmentDocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async list(actor: AuthUser, shipmentId: number) {
    await this.findShipment(actor, shipmentId);
    return this.prisma.shipmentDocument.findMany({
      where: { shipmentId, deletedAt: null },
      select: DOCUMENT_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  /** The shipment's required papers (its direction's), each with whether it is there. */
  async checklist(actor: AuthUser, shipmentId: number) {
    const shipment = await this.findShipment(actor, shipmentId);
    const [types, present] = await Promise.all([
      this.prisma.shipmentDocumentType.findMany({
        where: {
          ...requiredOn(shipment.direction),
          isActive: true,
          OR: [{ direction: null }, { direction: shipment.direction }],
        },
        orderBy: [{ section: 'asc' }, { sortOrder: 'asc' }],
        select: { id: true, name: true, section: true },
      }),
      this.prisma.shipmentDocument.findMany({
        where: { shipmentId, deletedAt: null, typeId: { not: null } },
        select: { typeId: true },
      }),
    ]);
    const have = new Set(present.map((d) => d.typeId));
    return types.map((t) => ({ ...t, present: have.has(t.id) }));
  }

  async upload(
    actor: AuthUser,
    shipmentId: number,
    input: { typeId?: number; name?: string; section?: DocumentSection },
    file: UploadedFile | undefined,
  ) {
    const shipment = await this.findShipment(actor, shipmentId);
    let name: string;
    let section: DocumentSection;
    if (input.typeId) {
      const type = await this.prisma.shipmentDocumentType.findUnique({
        where: { id: input.typeId },
      });
      if (!type || !type.isActive)
        throw new BadRequestException('نوع المستند غير موجود في القائمة');
      name = type.name;
      section = type.section;
    } else {
      if (!input.name || !input.section)
        throw new BadRequestException(
          'اختر نوع المستند، أو «أخرى» وأدخل اسمه وخانته',
        );
      name = input.name;
      section = input.section;
    }
    this.assertFile(file);
    const pdf = await toPdf(file.buffer);

    const stored = await this.storage.upload(pdf, {
      folder: shipmentFolder(shipment.fileNo, section),
      fileName: randomUUID(),
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const document = await tx.shipmentDocument.create({
          data: {
            shipmentId,
            name,
            section,
            typeId: input.typeId ?? null,
            fileName: decodeFileName(file.originalname).replace(
              /\.(jpe?g|png)$/i,
              '.pdf',
            ),
            url: stored.url,
            publicId: stored.publicId,
            localKey: stored.localKey,
            mimeType: 'application/pdf',
            size: pdf.length,
            uploadedById: actor.id,
          },
          select: DOCUMENT_SELECT,
        });
        await this.audit.log(
          {
            userId: actor.id,
            action: 'UPLOAD',
            entity: 'shipment_document',
            entityId: document.id,
            after: { ...document, shipmentId },
          },
          tx,
        );
        return document;
      });
    } catch (error) {
      // the row was not saved: do not leave an orphan file behind
      await this.storage
        .remove(stored.publicId, stored.localKey)
        .catch((e: unknown) =>
          this.logger.error(`Orphan file ${stored.publicId}: ${String(e)}`),
        );
      throw error;
    }
  }

  /** Moves a document to another section (its file stays where it is). */
  async move(
    actor: AuthUser,
    shipmentId: number,
    documentId: number,
    section: DocumentSection,
  ) {
    await this.findShipment(actor, shipmentId);
    const before = await this.prisma.shipmentDocument.findFirst({
      where: { id: documentId, shipmentId, deletedAt: null },
      select: DOCUMENT_SELECT,
    });
    if (!before) throw new NotFoundException('المستند غير موجود');
    if (isOwnOnly(actor) && before.uploadedBy.id !== actor.id)
      throw new ForbiddenException('لم تقم برفع هذا المستند: لا يمكنك نقله');
    return this.prisma.$transaction(async (tx) => {
      const after = await tx.shipmentDocument.update({
        where: { id: documentId },
        data: { section },
        select: DOCUMENT_SELECT,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'shipment_document',
          entityId: documentId,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** Soft delete: the row and the file stay, hidden from the shipment. */
  async remove(actor: AuthUser, shipmentId: number, documentId: number) {
    await this.findShipment(actor, shipmentId);
    const document = await this.prisma.shipmentDocument.findFirst({
      where: { id: documentId, shipmentId, deletedAt: null },
      select: DOCUMENT_SELECT,
    });
    if (!document) throw new NotFoundException('المستند غير موجود');
    if (isOwnOnly(actor) && document.uploadedBy.id !== actor.id)
      throw new ForbiddenException('لم تقم برفع هذا المستند: لا يمكنك حذفه');
    await this.prisma.$transaction(async (tx) => {
      // a required paper of a shipment whose invoices were issued stays (it was checked
      // when they were issued), unless whoever may edit invoiced shipments removes it
      if (document.typeId) {
        const type = await tx.shipmentDocumentType.findUnique({
          where: { id: document.typeId },
          select: { requiredImport: true, requiredExport: true },
        });
        const shipment = await tx.shipment.findUniqueOrThrow({
          where: { id: shipmentId },
          select: { direction: true, account: { select: { status: true } } },
        });
        const required =
          shipment.direction === 'IMPORT'
            ? type?.requiredImport
            : type?.requiredExport;
        if (required && shipment.account && shipment.account.status !== 'OPEN')
          await assertShipmentDataEditable(tx, actor, shipmentId);
      }
      await tx.shipmentDocument.update({
        where: { id: documentId },
        data: { deletedAt: new Date(), deletedById: actor.id },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'shipment_document',
          entityId: documentId,
          before: { ...document, shipmentId },
        },
        tx,
      );
    });
  }

  private async findShipment(actor: AuthUser, id: number) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { AND: [{ id }, shipmentScope(actor)] },
      select: { id: true, fileNo: true, direction: true },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    return shipment;
  }

  /** A file, not too big; its content (PDF or photo) is checked when it becomes a PDF. */
  private assertFile(
    file: UploadedFile | undefined,
  ): asserts file is UploadedFile {
    assertUpload(file);
  }
}

/** Multer reads multipart file names as latin1; Arabic names need decoding back to UTF-8. */
function decodeFileName(name: string): string {
  return Buffer.from(name, 'latin1').toString('utf8');
}
