import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Direction, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentTypeDto, UpdateDocumentTypeDto } from './dto/document.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';

const SELECT = {
  id: true,
  section: true,
  name: true,
  requiredImport: true,
  requiredExport: true,
  direction: true,
  sortOrder: true,
  isActive: true,
} satisfies Prisma.ShipmentDocumentTypeSelect;

/** Required on each direction, never on one the paper is not for. */
const requiredFor = (
  direction: Direction | null,
  requiredImport: boolean,
  requiredExport: boolean,
) => ({
  requiredImport: requiredImport && direction !== 'EXPORT',
  requiredExport: requiredExport && direction !== 'IMPORT',
});

/**
 * The fixed list of shipment papers (the fixed lists screen): per section, required
 * or not, for import, export or both. A type in use is stopped, never deleted; one
 * no shipment has used yet may be deleted.
 */
@Controller('shipment-document-types')
export class ShipmentDocumentTypesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequireAnyPermission(
    'shipments.view.all',
    'shipments.view.own',
    'lookups.manage',
  )
  list() {
    return this.prisma.shipmentDocumentType.findMany({
      select: SELECT,
      orderBy: [{ section: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  @Post()
  @RequirePermissions('lookups.manage')
  async create(@CurrentUser() actor: AuthUser, @Body() dto: DocumentTypeDto) {
    return this.prisma.$transaction(async (tx) => {
      const name = dto.name.replace(/\s+/g, ' ').trim();
      const taken = await tx.shipmentDocumentType.findUnique({
        where: { section_name: { section: dto.section, name } },
      });
      if (taken) throw new BadRequestException(`«${name}» موجود في هذه الخانة`);
      const last = await tx.shipmentDocumentType.aggregate({
        where: { section: dto.section },
        _max: { sortOrder: true },
      });
      const created = await tx.shipmentDocumentType.create({
        data: {
          section: dto.section,
          name,
          // a paper of one direction only is required on that one only
          requiredImport:
            (dto.requiredImport ?? false) && dto.direction !== 'EXPORT',
          requiredExport:
            (dto.requiredExport ?? false) && dto.direction !== 'IMPORT',
          direction: dto.direction ?? null,
          sortOrder: (last._max.sortOrder ?? 0) + 1,
        },
        select: SELECT,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'shipment_document_type',
          entityId: created.id,
          after: created,
        },
        tx,
      );
      return created;
    });
  }

  @Patch(':id')
  @RequirePermissions('lookups.manage')
  async update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDocumentTypeDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.shipmentDocumentType.findUnique({
        where: { id },
        select: SELECT,
      });
      if (!before) throw new NotFoundException('نوع المستند غير موجود');
      const name = dto.name?.replace(/\s+/g, ' ').trim();
      if (name && name !== before.name) {
        const taken = await tx.shipmentDocumentType.findUnique({
          where: { section_name: { section: before.section, name } },
        });
        if (taken)
          throw new BadRequestException(`«${name}» موجود في هذه الخانة`);
      }
      const after = await tx.shipmentDocumentType.update({
        where: { id },
        data: {
          name,
          ...requiredFor(
            dto.direction !== undefined ? dto.direction : before.direction,
            dto.requiredImport ?? before.requiredImport,
            dto.requiredExport ?? before.requiredExport,
          ),
          direction: dto.direction,
          isActive: dto.isActive,
        },
        select: SELECT,
      });
      // the papers already filed carry the new name too
      if (name && name !== before.name)
        await tx.shipmentDocument.updateMany({
          where: { typeId: id },
          data: { name },
        });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'shipment_document_type',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** Only a type no paper was filed under: one in use is stopped instead. */
  @Delete(':id')
  @RequirePermissions('lookups.manage')
  async remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.shipmentDocumentType.findUnique({
        where: { id },
        select: { ...SELECT, _count: { select: { documents: true } } },
      });
      if (!before) throw new NotFoundException('نوع المستند غير موجود');
      if (before._count.documents)
        throw new BadRequestException(
          `«${before.name}» مرفوع على ${before._count.documents} مستند في الشحنات: أوقفه بدلاً من الحذف`,
        );
      await tx.shipmentDocumentType.delete({ where: { id } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'shipment_document_type',
          entityId: id,
          before,
        },
        tx,
      );
    });
    return { ok: true };
  }
}
