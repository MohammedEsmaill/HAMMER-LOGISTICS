import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isEncrypted } from '../common/crypto/personal-data';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { feedActivity } from './activity-feed';

/** Fields that never go into the audit trail. */
const SECRET_FIELDS = new Set(['passwordHash', 'sessionId', 'nationalIdHash', 'phoneHash']);
/** Personal numbers: the trail says they changed, never what they are. */
const MASKED_FIELDS = new Set(['nationalId']);

export interface AuditEntry {
  userId: number | null;
  action: string;
  entity: string;
  entityId: string | number;
  before?: object | null;
  after?: object | null;
  ip?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Pass the transaction client so the audit row commits or rolls back with the change. */
  async log(entry: AuditEntry, tx: Tx = this.prisma): Promise<void> {
    const row = await tx.auditLog.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        entity: entry.entity,
        entityId: String(entry.entityId),
        before: this.snapshot(entry.before),
        after: this.snapshot(entry.after),
        ip: entry.ip,
      },
    });
    // «حركة النظام»: the CEO and financial relations hear of it
    await feedActivity(tx, row);
  }

  private snapshot(
    value: object | null | undefined,
  ): Prisma.InputJsonValue | typeof Prisma.JsonNull {
    if (!value) return Prisma.JsonNull;
    const clean = Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !SECRET_FIELDS.has(k))
        .map(([k, v]) => [k, MASKED_FIELDS.has(k) || (typeof v === 'string' && isEncrypted(v)) ? '***' : v]),
    );
    return JSON.parse(JSON.stringify(clean)) as Prisma.InputJsonValue;
  }
}
