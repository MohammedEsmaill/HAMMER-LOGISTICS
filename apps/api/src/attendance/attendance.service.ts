import { BadRequestException, Injectable } from '@nestjs/common';
import { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';

/** A minute with no movement on the page stops counting after this many (agreed: 10). */
export const IDLE_LIMIT_SEC = 10 * 60;
/** Pings closer than this (a missed ping or two) keep one stretch going. */
const JOIN_GAP_MS = 150_000;
/** One ping a minute is enough: closer ones change nothing. */
const MIN_PING_MS = 30_000;
/** Seen within this long: «متصل الآن». */
const ONLINE_MS = 3 * 60_000;
/** Each stretch counts its last ping's minute too. */
const PING_MS = 60_000;
const DAY_MS = 86_400_000;
const SIGN_INS = ['LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'LOGIN_LOCKED', 'UNLOCK'];

/** Cairo's midnight of a day (YYYY-MM-DD), as an instant (Cairo keeps summer time). */
export function cairoMidnight(day: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
    throw new BadRequestException('التاريخ غير صحيح');
  const noon = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(noon.getTime()) || noon.toISOString().slice(0, 10) !== day)
    throw new BadRequestException('التاريخ غير صحيح');
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(noon),
  );
  return new Date(noon.getTime() - (hour - 12) * 3_600_000 - 12 * 3_600_000);
}

const cairoDay = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d);

interface Span {
  userId: number;
  startedAt: Date;
  endedAt: Date;
  ip: string | null;
}

/** A stretch's minutes within [from, to). */
const within = (s: Span, from: Date, to: Date) =>
  Math.max(
    0,
    Math.min(s.endedAt.getTime() + PING_MS, to.getTime()) -
      Math.max(s.startedAt.getTime(), from.getTime()),
  );

/**
 * الحضور وساعات العمل: when each user signed in and out, how long between their first
 * and last activity, and how long they actually worked on the system (the page showing,
 * and something moved within the last 10 minutes), with what they recorded.
 */
@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  /** A minute of activity from the web: it extends the user's stretch, or starts one. */
  async ping(actor: AuthUser, idleSec: number, ip?: string) {
    if (idleSec >= IDLE_LIMIT_SEC) return { counted: false };
    const now = new Date();
    const last = await this.prisma.userActivitySpan.findFirst({
      where: { userId: actor.id },
      orderBy: { endedAt: 'desc' },
    });
    if (last && now.getTime() - last.endedAt.getTime() <= JOIN_GAP_MS) {
      if (now.getTime() - last.endedAt.getTime() >= MIN_PING_MS)
        await this.prisma.userActivitySpan.update({
          where: { id: last.id },
          data: { endedAt: now },
        });
    } else
      await this.prisma.userActivitySpan.create({
        data: {
          userId: actor.id,
          startedAt: now,
          endedAt: now,
          ip: ip ?? null,
        },
      });
    return { counted: true };
  }

  private async users() {
    return this.prisma.user.findMany({
      // the staff: not the clients' portal accounts
      where: { deletedAt: null, accountType: { not: 'CLIENT' } },
      select: {
        id: true,
        email: true,
        isActive: true,
        role: { select: { name: true, description: true } },
        employee: { select: { fullName: true } },
        clearer: { select: { fullName: true } },
      },
      orderBy: { id: 'asc' },
    });
  }

  private async operations(from: Date, to: Date) {
    const rows = await this.prisma.auditLog.groupBy({
      by: ['userId'],
      where: {
        createdAt: { gte: from, lt: to },
        action: { notIn: SIGN_INS },
        userId: { not: null },
      },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.userId!, r._count._all]));
  }

  /** One day: each user's first sign-in, last activity, presence, actual work, timeline. */
  async day(day: string) {
    const from = cairoMidnight(day);
    const to = new Date(from.getTime() + DAY_MS);
    const [users, spans, signs, ops] = await Promise.all([
      this.users(),
      this.prisma.userActivitySpan.findMany({
        where: {
          startedAt: { lt: to },
          endedAt: { gte: new Date(from.getTime() - PING_MS) },
        },
        orderBy: { startedAt: 'asc' },
      }),
      this.prisma.auditLog.findMany({
        where: {
          createdAt: { gte: from, lt: to },
          action: { in: ['LOGIN', 'LOGOUT'] },
          userId: { not: null },
        },
        select: { userId: true, action: true, createdAt: true, ip: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.operations(from, to),
    ]);
    const now = Date.now();
    const rows = users.map((u) => {
      const mine = spans.filter((s) => s.userId === u.id);
      const ins = signs.filter((s) => s.userId === u.id);
      const activeMs = mine.reduce((t, s) => t + within(s, from, to), 0);
      const starts = [
        ...ins.filter((s) => s.action === 'LOGIN').map((s) => s.createdAt),
        ...mine.map((s) => (s.startedAt < from ? from : s.startedAt)),
      ];
      const ends = mine.map(
        (s) => new Date(Math.min(s.endedAt.getTime() + PING_MS, to.getTime())),
      );
      const first = starts.length
        ? new Date(Math.min(...starts.map((d) => d.getTime())))
        : null;
      const last = ends.length
        ? new Date(Math.max(...ends.map((d) => d.getTime())))
        : null;
      return {
        user: {
          id: u.id,
          name:
            u.employee?.fullName ??
            u.clearer?.fullName ??
            u.email.split('@')[0],
          email: u.email,
          role: u.role.description ?? u.role.name,
          isActive: u.isActive,
        },
        firstAt: first,
        lastAt: last,
        presenceMin:
          first && last
            ? Math.max(
                0,
                Math.round((last.getTime() - first.getTime()) / 60_000),
              )
            : 0,
        activeMin: Math.round(activeMs / 60_000),
        operations: ops.get(u.id) ?? 0,
        online: mine.some((s) => now - s.endedAt.getTime() < ONLINE_MS),
        spans: mine.map((s) => ({
          from: s.startedAt < from ? from : s.startedAt,
          to: new Date(Math.min(s.endedAt.getTime() + PING_MS, to.getTime())),
        })),
        signs: ins.map((s) => ({
          action: s.action,
          at: s.createdAt,
          ip: s.ip,
        })),
      };
    });
    return { day, from, to, rows };
  }

  /** A month: per user, the days they worked, their actual hours in all and per day. */
  async month(month: string) {
    if (!/^\d{4}-\d{2}$/.test(month))
      throw new BadRequestException('الشهر غير صحيح');
    const from = cairoMidnight(`${month}-01`);
    const [y, m] = month.split('-').map(Number);
    const next =
      m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
    const to = cairoMidnight(`${next}-01`);
    const [users, spans, ops] = await Promise.all([
      this.users(),
      this.prisma.userActivitySpan.findMany({
        where: { startedAt: { lt: to }, endedAt: { gte: from } },
      }),
      this.operations(from, to),
    ]);
    const rows = users.map((u) => {
      const perDay = new Map<string, number>();
      for (const s of spans.filter((x) => x.userId === u.id)) {
        const d = cairoDay(s.startedAt);
        perDay.set(d, (perDay.get(d) ?? 0) + within(s, from, to));
      }
      const totalMin = Math.round(
        [...perDay.values()].reduce((t, v) => t + v, 0) / 60_000,
      );
      const days = [...perDay.values()].filter((v) => v > 0).length;
      return {
        user: {
          id: u.id,
          name:
            u.employee?.fullName ??
            u.clearer?.fullName ??
            u.email.split('@')[0],
          email: u.email,
          role: u.role.description ?? u.role.name,
          isActive: u.isActive,
        },
        days,
        totalMin,
        averageMin: days ? Math.round(totalMin / days) : 0,
        operations: ops.get(u.id) ?? 0,
        perDay: Object.fromEntries(
          [...perDay].map(([d, ms]) => [d, Math.round(ms / 60_000)]),
        ),
      };
    });
    return { month, rows };
  }
}
