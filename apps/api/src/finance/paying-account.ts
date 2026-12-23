import { BadRequestException } from '@nestjs/common';
import { MoneyAccount } from '@prisma/client';
import { Tx } from '../prisma/prisma.service';

/**
 * The account an office expense is paid from: active and in EGP; the EGP cash box
 * only when cashOnly (general expenses).
 */
export async function egpPayingAccount(
  tx: Tx,
  id: number,
  { cashOnly = false, cardLine = false } = {},
): Promise<MoneyAccount> {
  const account = await tx.moneyAccount.findUnique({ where: { id } });
  if (!account) throw new BadRequestException('الخزنة أو الحساب غير موجود');
  // a lost card's line with no receipt, put on its holder: from the stopped card itself
  const lost = cardLine && account.type === 'CARD' && !!account.lostAt;
  if (!account.isActive && !lost)
    throw new BadRequestException(`${account.name} موقوف`);
  if (account.currency !== 'EGP') {
    throw new BadRequestException(
      'هذا الصرف بالجنيه فقط: اختر خزنة أو حساباً بالجنيه',
    );
  }
  if (cashOnly && account.type !== 'CASH') {
    throw new BadRequestException('تُصرف المصاريف العمومية من خزنة الجنيه فقط');
  }
  return account;
}

export async function egpCashBox(tx: Tx): Promise<MoneyAccount> {
  const box = await tx.moneyAccount.findFirst({
    where: { type: 'CASH', currency: 'EGP' },
  });
  if (!box) throw new BadRequestException('خزنة الجنيه غير موجودة');
  return box;
}
