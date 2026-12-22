import { Controller, Get, Query } from '@nestjs/common';
import { DocumentSection, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { shipmentScope } from './access-scope';
import {
  missingDocumentsWhere,
  missingSections,
  sectionsOf,
} from './document-sections';
import { activeShipmentWhere, shipmentKind, stageLabel } from './stages';

class MissingDocumentsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsOptional()
  @IsEnum(DocumentSection)
  section?: DocumentSection;
}

/** At most this many shipments listed (the oldest first). */
const LIMIT = 500;

/**
 * «مستندات غير مكتملة»: the shipments under operation whose papers are not complete (a part
 * with no file yet), the oldest first: the SCAN desk's work list.
 */
@Controller('missing-documents')
export class MissingDocumentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequireAnyPermission('shipments.view.all', 'shipments.view.own')
  async list(
    @CurrentUser() actor: AuthUser,
    @Query() q: MissingDocumentsQueryDto,
  ) {
    const where: Prisma.ShipmentWhereInput = {
      AND: [
        shipmentScope(actor),
        activeShipmentWhere(),
        missingDocumentsWhere(q.section),
        q.clientId ? { clientId: q.clientId } : {},
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.shipment.findMany({
        where,
        select: {
          id: true,
          fileNo: true,
          certificateNo: true,
          direction: true,
          mode: true,
          currentStage: true,
          createdAt: true,
          client: { select: { id: true, name: true } },
          documents: {
            where: { deletedAt: null },
            select: { section: true },
            distinct: ['section'],
          },
        },
        orderBy: { createdAt: 'asc' },
        take: LIMIT,
      }),
      this.prisma.shipment.count({ where }),
    ]);
    return {
      total,
      items: rows.map(({ documents, ...s }) => {
        const present = documents.map((d) => d.section);
        return {
          ...s,
          stageLabel: stageLabel(
            shipmentKind(s.direction, s.mode),
            s.currentStage,
          ),
          sections: sectionsOf(s.direction, s.mode),
          present,
          missing: missingSections(s, present),
        };
      }),
    };
  }
}
