import { InboxKind } from '@prisma/client';
import { PrismaService, Tx } from '../prisma/prisma.service';

export interface Alert {
  kind: InboxKind;
  /** once per event and user */
  key: string;
  title: string;
  body: string;
  link: string;
  shipmentId?: number;
  /** who caused it does not get it */
  exceptUserId?: number;
}

/**
 * The active users whose own roles (main or extra) hold this permission. The CEO's
 * all-powerful role is left out: its alerts would be everyone's.
 */
export async function usersWithPermission(
  db: Tx | PrismaService,
  permission: string,
): Promise<number[]> {
  const role = { isSystem: false, permissions: { has: permission } };
  const users = await db.user.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      OR: [{ role }, { extraRoles: { some: { role } } }],
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

/** One alert in the bell of each of these users, once per key. */
export async function alertUsers(
  db: Tx | PrismaService,
  userIds: number[],
  alert: Alert,
) {
  const users = [...new Set(userIds)].filter((u) => u !== alert.exceptUserId);
  if (!users.length) return;
  await db.inboxItem.createMany({
    data: users.map((userId) => ({
      userId,
      kind: alert.kind,
      title: alert.title,
      body: alert.body,
      link: alert.link,
      dedupeKey: alert.key,
      shipmentId: alert.shipmentId,
    })),
    skipDuplicates: true,
  });
}
