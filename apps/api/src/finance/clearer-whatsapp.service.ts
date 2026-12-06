import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { openContact } from '../common/crypto/personal-data';
import { whatsappNumber } from '../notifications/whatsapp-number';
import { WhatsappService } from '../notifications/whatsapp.service';
import { PrismaService } from '../prisma/prisma.service';
import { HolderLedgerService } from './holder-ledger.service';

const money = (d: Prisma.Decimal | number) =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(d));
const dmy = (d: Date) =>
  d.toISOString().slice(0, 10).split('-').reverse().join('/');
const dm = (d: Date) => dmy(d).slice(0, 5);

/** «كشف الحساب» to the clearer on WhatsApp: a summary, and the statement as a file. */
@Injectable()
export class ClearerWhatsappService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgers: HolderLedgerService,
    private readonly whatsapp: WhatsappService,
    private readonly audit: AuditService,
  ) {}

  /** The message the statement goes with: his two numbers and his last five movements. */
  async summary(clearerId: number) {
    const st = await this.ledgers.clearer(clearerId);
    const b = st.position.balance;
    const last = st.lines.slice(-5).map((l) => {
      const amount = l.credit.isZero()
        ? `−${money(l.debit)}`
        : `+${money(l.credit)}`;
      return `• ${dm(l.date)} ${l.description} · ${amount}`;
    });
    return [
      `*كشف حساب · ${st.holder.name}*`,
      `حتى ${dmy(new Date())}`,
      '',
      `العهد المفتوحة (${st.position.openCount}): ${money(st.position.openTotal)} ج`,
      `المستحقات: ${money(b.abs())} ج (${b.isNegative() ? 'مدين' : 'دائن'})`,
      ...(last.length ? ['', `آخر ${last.length} حركات:`, ...last] : []),
      '',
      'الكشف كامل في الملف المرفق.',
      '— HAMMER LINE',
    ].join('\n');
  }

  async send(actor: AuthUser, clearerId: number, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('لم يتم إرسال الكشف');
    const clearer = await this.prisma.clearer.findUnique({
      where: { id: clearerId },
      select: { id: true, fullName: true, phone: true },
    });
    if (!clearer) throw new BadRequestException('المستخلص غير موجود');
    const number = whatsappNumber(openContact({ phone: clearer.phone }).phone);
    if (!number)
      throw new BadRequestException(
        `لا يوجد رقم موبايل صحيح لـ ${clearer.fullName}: أضفه من بيانات المستخلص`,
      );
    if (!this.whatsapp.ready)
      throw new BadRequestException(
        'واتساب النظام غير متصل: اربطه من الإعدادات أولاً',
      );
    const caption = await this.summary(clearerId);
    const name = `كشف حساب ${clearer.fullName} ${new Date().toISOString().slice(0, 10)}.xlsx`;
    try {
      await this.whatsapp.sendDocument(
        `${number}@s.whatsapp.net`,
        file.buffer,
        name,
        file.mimetype ||
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        caption,
      );
    } catch (e) {
      throw new BadRequestException(
        `لم يتم إرسال الكشف: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
    await this.audit.log({
      userId: actor.id,
      action: 'SEND',
      entity: 'clearer_statement',
      entityId: clearerId,
      after: { to: number, file: name },
    });
    return { sentTo: number };
  }
}
