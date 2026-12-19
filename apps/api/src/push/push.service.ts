import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import webpush from 'web-push';
import { AuthUser } from '../auth/auth-user';
import { SessionService, USER_WITH_OWNER } from '../auth/session.service';
import { InboxService } from '../inbox/inbox.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  hideAmounts,
  inQuiet,
  KIND_GROUP,
  prefsOf,
  type PushPrefs,
} from './push-groups';

interface Message {
  title: string;
  body: string;
  link?: string | null;
  tag: string;
}

const EVERY_MS = 15_000;
const PAGE = 1000;
/** more alerts than this in one round: one line saying how many */
const BURST = 3;
/** the approvals digest: once an hour, again sooner only when the number changes */
const DIGEST_MS = 3_600_000;

/**
 * Web Push: the bell's alerts reach the user's devices with the site closed. Each new
 * bell row (after it is committed) is sent to the devices of its user, by the groups they
 * keep on, out of their quiet hours, the amounts hidden if they asked. The keys (VAPID)
 * are made once on this computer and kept in apps/api/.env, never anywhere else.
 */
@Injectable()
export class PushService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PushService.name);
  private publicKey = '';
  private cursor = 0;
  private timers: NodeJS.Timeout[] = [];
  private busy = false;
  private digests = new Map<number, { count: number; at: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly inbox: InboxService,
  ) {}

  async onModuleInit() {
    this.keys();
    if (process.env.NODE_ENV === 'test') return; // tests call deliver() themselves
    this.cursor = await this.lastInboxId();
    this.timers.push(setInterval(() => void this.deliver(), EVERY_MS));
    this.timers.push(setInterval(() => void this.digest(), 300_000));
  }

  onModuleDestroy() {
    this.timers.forEach(clearInterval);
  }

  /** The keys from .env, made and written there the first time (never logged). */
  private keys() {
    let pub = process.env.VAPID_PUBLIC_KEY;
    let priv = process.env.VAPID_PRIVATE_KEY;
    if (!pub || !priv) {
      const made = webpush.generateVAPIDKeys();
      pub = made.publicKey;
      priv = made.privateKey;
      process.env.VAPID_PUBLIC_KEY = pub;
      process.env.VAPID_PRIVATE_KEY = priv;
      if (process.env.NODE_ENV !== 'test') {
        const file = resolve(process.cwd(), '.env');
        const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
        appendFileSync(
          file,
          `${before && !before.endsWith('\n') ? '\n' : ''}# Web Push keys (made once by the API; keep them here only)\nVAPID_PUBLIC_KEY=${pub}\nVAPID_PRIVATE_KEY=${priv}\n`,
        );
        this.logger.log('Web Push keys created in .env');
      }
    }
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT ?? 'mailto:admin@hammerline.com',
      pub,
      priv,
    );
    this.publicKey = pub;
  }

  config() {
    return { publicKey: this.publicKey };
  }

  private async lastInboxId() {
    const last = await this.prisma.inboxItem.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    return last?.id ?? 0;
  }

  // ───── the user's devices and choices ─────

  devices(actor: AuthUser) {
    return this.prisma.pushSubscription.findMany({
      where: { userId: actor.id },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        label: true,
        createdAt: true,
        lastSentAt: true,
        endpoint: true,
      },
    });
  }

  /** A device turned on (the same browser again replaces its own row). */
  async subscribe(
    actor: AuthUser,
    input: { endpoint: string; p256dh: string; auth: string; label: string },
  ) {
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: input.endpoint },
      create: { ...input, userId: actor.id },
      update: { ...input, userId: actor.id },
      select: {
        id: true,
        label: true,
        createdAt: true,
        lastSentAt: true,
        endpoint: true,
      },
    });
  }

  async remove(actor: AuthUser, id: number) {
    const { count } = await this.prisma.pushSubscription.deleteMany({
      where: { id, userId: actor.id },
    });
    if (!count) throw new NotFoundException('الجهاز غير موجود');
  }

  async prefs(actor: AuthUser): Promise<PushPrefs> {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { pushPrefs: true },
    });
    return prefsOf(u.pushPrefs);
  }

  async setPrefs(actor: AuthUser, input: Partial<PushPrefs>) {
    const next = prefsOf({ ...(await this.prefs(actor)), ...input });
    await this.prisma.user.update({
      where: { id: actor.id },
      data: { pushPrefs: next as object },
    });
    return next;
  }

  /** «إرسال تجربة»: one line to that device now, whatever the hour. */
  async test(actor: AuthUser, id: number) {
    const sub = await this.prisma.pushSubscription.findFirst({
      where: { id, userId: actor.id },
    });
    if (!sub) throw new NotFoundException('الجهاز غير موجود');
    const ok = await this.send(sub, {
      title: 'HAMMER LINE',
      body: 'الإشعارات تعمل على هذا الجهاز ✓',
      link: '/',
      tag: `test-${id}`,
    });
    return { sent: ok };
  }

  // ───── sending ─────

  /** The bell rows written since the last round, to their users' devices. */
  async deliver() {
    if (this.busy) return;
    this.busy = true;
    try {
      // a big batch (a morning scan) goes in pages, all of it this round
      while (await this.deliverPage());
    } catch (e) {
      this.logger.warn(`Web Push round failed: ${(e as Error).message}`);
    } finally {
      this.busy = false;
    }
  }

  /** One page of new bell rows; true when there may be more. */
  private async deliverPage(): Promise<boolean> {
    const rows = await this.prisma.inboxItem.findMany({
      where: { id: { gt: this.cursor } },
      orderBy: { id: 'asc' },
      take: PAGE,
      select: {
        id: true,
        userId: true,
        kind: true,
        title: true,
        body: true,
        link: true,
      },
    });
    if (!rows.length) return false;
    this.cursor = rows[rows.length - 1].id;
    const more = rows.length === PAGE;
    const outgoing = rows.filter((r) => KIND_GROUP[r.kind]);
    const users = [...new Set(outgoing.map((r) => r.userId))];
    if (!users.length) return more;
    const people = await this.prisma.user.findMany({
      where: { id: { in: users }, pushSubscriptions: { some: {} } },
      select: { id: true, pushPrefs: true, pushSubscriptions: true },
    });
    for (const u of people) {
      const prefs = prefsOf(u.pushPrefs);
      if (inQuiet(prefs)) continue; // kept in the bell
      const mine = outgoing.filter(
        (r) => r.userId === u.id && !prefs.off.includes(KIND_GROUP[r.kind]!),
      );
      if (!mine.length) continue;
      const clean = (t: string) => (prefs.hideAmounts ? hideAmounts(t) : t);
      const messages: Message[] =
        mine.length > BURST
          ? [
              {
                title: `لديك ${mine.length} تنبيهات جديدة`,
                body: mine
                  .slice(-3)
                  .map((r) => clean(r.title))
                  .join(' · '),
                link: '/',
                tag: `burst-${mine[mine.length - 1].id}`,
              },
            ]
          : mine.map((r) => ({
              title: clean(r.title),
              body: clean(r.body ?? ''),
              link: r.link,
              tag: `inbox-${r.id}`,
            }));
      for (const sub of u.pushSubscriptions)
        for (const m of messages) await this.send(sub, m);
    }
    return more;
  }

  /**
   * «معاملة مستنياك»: the approvals waiting for each user with a device, as one line,
   * once an hour (sooner when the number changes), never in their quiet hours.
   */
  async digest(now = Date.now()) {
    const people = await this.prisma.user.findMany({
      where: {
        pushSubscriptions: { some: {} },
        deletedAt: null,
        isActive: true,
      },
      include: { ...USER_WITH_OWNER, pushSubscriptions: true },
    });
    for (const u of people) {
      const prefs = prefsOf(u.pushPrefs);
      if (prefs.off.includes('FINANCE') || inQuiet(prefs, new Date(now)))
        continue;
      let actor: AuthUser;
      try {
        this.sessions.assertUsable(u);
        actor = this.sessions.toAuthUser(u);
      } catch {
        continue;
      }
      const { waiting } = await this.inbox.list(actor);
      const count = waiting.reduce((n, w) => n + w.count, 0);
      const last = this.digests.get(u.id);
      if (!count) {
        this.digests.delete(u.id);
        continue;
      }
      if (last && last.count === count && now - last.at < DIGEST_MS) continue;
      if (last && last.count !== count && now - last.at < DIGEST_MS / 4)
        continue;
      this.digests.set(u.id, { count, at: now });
      for (const sub of u.pushSubscriptions)
        await this.send(sub, {
          title: `عندك ${count} معاملة مستنياك`,
          body: waiting.map((w) => `${w.label} (${w.count})`).join(' · '),
          link: '/approvals',
          tag: 'approvals-digest',
        });
    }
  }

  /** One message to one device; a device gone (404/410) is forgotten. */
  private async send(
    sub: { id: number; endpoint: string; p256dh: string; auth: string },
    m: Message,
  ): Promise<boolean> {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(m),
        { TTL: 24 * 3600, urgency: 'high' },
      );
      await this.prisma.pushSubscription.update({
        where: { id: sub.id },
        data: { lastSentAt: new Date() },
      });
      return true;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410)
        await this.prisma.pushSubscription.deleteMany({
          where: { id: sub.id },
        });
      else
        this.logger.warn(
          `Web Push to device ${sub.id} failed (${status ?? 'network'})`,
        );
      return false;
    }
  }
}
