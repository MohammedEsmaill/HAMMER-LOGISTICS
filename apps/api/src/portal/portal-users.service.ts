import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { PasswordService } from '../auth/password.service';
import { PrismaService, Tx } from '../prisma/prisma.service';

/** The role every client's account carries: no permission (the portal checks the account). */
export const CLIENT_PORTAL_ROLE = 'CLIENT_PORTAL';

const SELECT = {
  id: true,
  email: true,
  displayName: true,
  isActive: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

/** The accounts a client's people sign in to the client portal with. */
@Injectable()
export class PortalUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly audit: AuditService,
  ) {}

  list(clientId: number) {
    return this.prisma.user.findMany({
      where: { clientId, accountType: 'CLIENT', deletedAt: null },
      select: SELECT,
      orderBy: { id: 'asc' },
    });
  }

  /** A new account, with a temporary password changed at its first sign-in. */
  async create(
    actor: AuthUser,
    clientId: number,
    dto: { displayName: string; email: string; password: string },
  ) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, deletedAt: null },
      select: { id: true },
    });
    if (!client) throw new NotFoundException('العميل غير موجود');
    const passwordHash = await this.passwords.hash(dto.password);
    return this.prisma.$transaction(async (tx) => {
      await this.assertEmailFree(tx, dto.email);
      const role = await this.role(tx);
      const user = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          roleId: role,
          accountType: 'CLIENT',
          clientId,
          displayName: dto.displayName,
          mustChangePassword: true,
        },
        select: SELECT,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'user',
          entityId: user.id,
          after: { ...user, clientId, portal: true },
        },
        tx,
      );
      return user;
    });
  }

  /** Stopped (signed out at once) or allowed again; its name. */
  async update(
    actor: AuthUser,
    clientId: number,
    id: number,
    dto: { isActive?: boolean; displayName?: string },
  ) {
    const before = await this.find(clientId, id);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          ...(dto.displayName !== undefined
            ? { displayName: dto.displayName }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.isActive === false ? { sessionId: null } : {}),
        },
        select: SELECT,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'user',
          entityId: id,
          before: {
            isActive: before.isActive,
            displayName: before.displayName,
          },
          after: { isActive: user.isActive, displayName: user.displayName },
        },
        tx,
      );
      return user;
    });
  }

  /** A new temporary password (changed at the next sign-in); signed out, unlocked. */
  async resetPassword(
    actor: AuthUser,
    clientId: number,
    id: number,
    password: string,
  ) {
    await this.find(clientId, id);
    const passwordHash = await this.passwords.hash(password);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          passwordHash,
          mustChangePassword: true,
          sessionId: null,
          failedAttempts: 0,
          lockedUntil: null,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'PASSWORD_RESET',
          entity: 'user',
          entityId: id,
        },
        tx,
      );
    });
    return this.find(clientId, id);
  }

  private async find(clientId: number, id: number) {
    const user = await this.prisma.user.findFirst({
      where: { id, clientId, accountType: 'CLIENT', deletedAt: null },
      select: SELECT,
    });
    if (!user) throw new NotFoundException('الحساب غير موجود');
    return user;
  }

  private async assertEmailFree(tx: Tx, email: string) {
    const taken = await tx.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (taken) throw new ConflictException('هذا البريد مستخدم لحساب آخر');
  }

  /** The clients' role: made the first time it is needed. */
  private async role(tx: Tx): Promise<number> {
    const role = await tx.role.upsert({
      where: { name: CLIENT_PORTAL_ROLE },
      update: {},
      create: {
        name: CLIENT_PORTAL_ROLE,
        description:
          'حسابات العملاء على بوابة العملاء (بلا صلاحيات داخل النظام)',
        permissions: [],
      },
      select: { id: true, permissions: true },
    });
    if (role.permissions.length)
      throw new BadRequestException(
        'لدور حسابات العملاء صلاحيات داخل النظام: أزلها من الأدوار والصلاحيات أولًا',
      );
    return role.id;
  }
}
