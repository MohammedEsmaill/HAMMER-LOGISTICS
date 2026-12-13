import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Res,
  UseFilters,
} from '@nestjs/common';
import type { Response } from 'express';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../auth/auth-user';
import { can, ownsClient } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Portal } from '../auth/decorators/portal.decorator';
import { operationClientWhere } from '../clients/operation-team';
import { READ as ATTACHMENT_READERS } from '../finance/attachments.controller';
import { PORTAL_SECTIONS } from '../portal/portal.service';
import { PrismaService } from '../prisma/prisma.service';
import { shipmentScope } from '../shipments/access-scope';
import { CloudinaryStorage } from './cloudinary.storage';
import { FileSignInFilter } from './file-sign-in.filter';
import { isLocal } from './file-storage';
import { LocalDiskStorage } from './local-disk.storage';

const typeOf = (key: string) =>
  key.endsWith('.png')
    ? 'image/png'
    : key.endsWith('.jpg')
      ? 'image/jpeg'
      : 'application/pdf';

const NOT_FOUND = 'الملف غير موجود';
const NOT_ALLOWED = 'ليس لديك صلاحية لفتح هذا الملف';

/** What a file belongs to: a shipment's paper, a client's paper, or a finance receipt. */
type Owner =
  | {
      kind: 'shipment';
      publicId: string;
      shipmentId: number;
      section: string;
      deleted: boolean;
    }
  | { kind: 'party'; publicId: string; clientId: number }
  | { kind: 'finance'; publicId: string };

/**
 * Serves the uploaded files from this server's disk, to a signed-in user only: the file's
 * record says what it belongs to, and the user must be one who sees that (the shipment,
 * the client's papers, the finance receipts; a client's account: its own shipments'
 * shipping-agency papers and scans). A file no longer on disk (a new computer, a lost
 * folder) is brought back from Cloudinary and kept.
 */
@Controller('files')
@UseFilters(FileSignInFilter)
export class FilesController {
  constructor(
    private readonly disk: LocalDiskStorage,
    private readonly cloud: CloudinaryStorage,
    private readonly prisma: PrismaService,
  ) {}

  @Portal('also')
  @Get(':key')
  async file(
    @Param('key') key: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const path = this.disk.path(key);
    if (!path) throw new NotFoundException(NOT_FOUND);
    const owner = await this.owner(key);
    if (!owner) throw new NotFoundException(NOT_FOUND);
    if (!(await this.mayOpen(user, owner))) {
      throw new ForbiddenException(NOT_ALLOWED);
    }
    if (!existsSync(path)) {
      const bytes = isLocal(owner.publicId)
        ? null
        : await this.cloud.read(owner.publicId);
      if (!bytes) throw new NotFoundException(NOT_FOUND);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes);
    }
    res.setHeader('Content-Type', typeOf(key));
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(path);
  }

  /** The record the file under this key belongs to (by its key, its link, or its pending upload). */
  private async owner(key: string): Promise<Owner | null> {
    const where = {
      OR: [
        { localKey: key },
        { url: `/api/files/${key}` },
        { publicId: `local:${key}` },
      ],
    };
    const doc = await this.prisma.shipmentDocument.findFirst({
      where,
      select: {
        publicId: true,
        shipmentId: true,
        section: true,
        deletedAt: true,
      },
    });
    if (doc) {
      return {
        kind: 'shipment',
        publicId: doc.publicId,
        shipmentId: doc.shipmentId,
        section: doc.section,
        deleted: doc.deletedAt !== null,
      };
    }
    const paper = await this.prisma.partyDocument.findFirst({
      where,
      select: { publicId: true, clientId: true },
    });
    if (paper) return { kind: 'party', ...paper };
    const receipt = await this.prisma.financeAttachment.findFirst({
      where,
      select: { publicId: true },
    });
    return receipt ? { kind: 'finance', ...receipt } : null;
  }

  private async mayOpen(user: AuthUser, owner: Owner): Promise<boolean> {
    const portal = user.portalClientId;
    if (owner.kind === 'shipment') {
      if (portal !== null) {
        if (owner.deleted) return false;
        if (!(PORTAL_SECTIONS as string[]).includes(owner.section)) {
          return false;
        }
        return this.shipmentMatches(owner.shipmentId, { clientId: portal });
      }
      if (can(user, 'finance.shipment-account.view')) {
        const shipment = await this.prisma.shipment.findUnique({
          where: { id: owner.shipmentId },
          select: { clientId: true },
        });
        if (shipment && ownsClient(user, shipment.clientId)) return true;
      }
      let scope: Prisma.ShipmentWhereInput;
      try {
        scope = shipmentScope(user);
      } catch {
        return false;
      }
      return this.shipmentMatches(owner.shipmentId, scope);
    }
    if (portal !== null) return false;
    if (owner.kind === 'party') {
      if (can(user, 'documents.view.all')) return true;
      if (
        !can(user, 'documents.view.own') ||
        user.accountType !== 'EMPLOYEE' ||
        !user.employeeId
      ) {
        return false;
      }
      const client = await this.prisma.client.findFirst({
        where: {
          AND: [{ id: owner.clientId }, operationClientWhere(user.employeeId)],
        },
        select: { id: true },
      });
      return client !== null;
    }
    return ATTACHMENT_READERS.some((p) => can(user, p));
  }

  private async shipmentMatches(id: number, scope: Prisma.ShipmentWhereInput) {
    const found = await this.prisma.shipment.findFirst({
      where: { AND: [{ id }, scope] },
      select: { id: true },
    });
    return found !== null;
  }
}
