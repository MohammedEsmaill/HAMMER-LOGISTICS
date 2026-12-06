import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
  required: true,
  direction: true,
  sortOrder: true,
  isActive: true,
} satisfies Prisma.ShipmentDocumentTypeSelect;

/**
 * The fixed list of shipment papers (the fixed lists screen): per section, required
 * or not, for import, export or both. A type in use is stopped, never deleted.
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
          required: dto.required ?? false,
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
          required: dto.required,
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
}
