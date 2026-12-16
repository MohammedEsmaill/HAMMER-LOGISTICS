import { BadRequestException } from '@nestjs/common';
import { AuthUser, can } from '../auth/auth-user';
import { Tx } from '../prisma/prisma.service';
import { businessDate, todayCairo } from './money';

const dayText = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Whether money may be recorded on a day. Today is always open; a past day is closed
 * (it closed by itself after midnight, Cairo) unless the CEO reopened it, until the
 * end of the day it was reopened on.
 */
export async function isDayOpen(tx: Tx, day: Date): Promise<boolean> {
  const today = todayCairo();
  if (day >= today) return true;
  if (await isMonthClosed(tx, day)) return false;
  const row = await tx.journalDay.findUnique({ where: { date: day } });
  return (
    row?.status === 'OPEN' && !!row.reopenedUntil && row.reopenedUntil >= today
  );
}

/** The first day of the day's month. */
export const monthOf = (day: Date) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));

/** A closed month (فترة مقفولة): only the CEO records or changes anything dated in it. */
export async function isMonthClosed(tx: Tx, day: Date): Promise<boolean> {
  const row = await tx.fiscalMonth.findUnique({ where: { month: monthOf(day) } });
  return row?.status === 'CLOSED';
}

const monthText = (d: Date) => d.toISOString().slice(0, 7);

/**
 * Who edits operations of a closed month: the CEO, or whoever was given the right.
 * A closed month's days are closed days too.
 */
const mayEditClosedMonth = (actor?: AuthUser) =>
  !!actor &&
  (can(actor, 'finance.approved.edit') ||
    can(actor, 'finance.edit.closed-month'));

/** Who edits operations of a closed (past) day: the CEO, or whoever was given the right. */
export const mayEditClosedDay = (actor?: AuthUser) =>
  !!actor &&
  (mayEditClosedMonth(actor) || can(actor, 'finance.edit.closed-day'));

/**
 * A business date for a new operation, or a changed date on an edit: never in the
 * future, and on an open day (the CEO's edits excepted).
 */
export async function openDate(
  tx: Tx,
  value: Date | undefined,
  label: string,
  editor?: AuthUser,
): Promise<Date> {
  const day = businessDate(value, label);
  if (!mayEditClosedMonth(editor) && (await isMonthClosed(tx, day))) {
    throw new BadRequestException(
      `شهر ${monthText(day)} مغلق، ولا يمكن تسجيل معاملات عليه إلا من المدير التنفيذي. سجّلها بتاريخ في شهر مفتوح`,
    );
  }
  if (!(await isDayOpen(tx, day)) && !mayEditClosedDay(editor)) {
    throw new BadRequestException(
      `يومية ${dayText(day)} مغلقة، ولا يمكن تسجيل معاملات عليها. سجّلها بتاريخ اليوم، أو اطلب من المدير التنفيذي فتح اليوم`,
    );
  }
  return day;
}

/**
 * A date that may lie in the past (a supplier's invoice date) but not in a closed
 * month, unless the editor may edit closed months.
 */
export async function assertMonthOpen(
  tx: Tx,
  actor: AuthUser,
  ...days: (Date | null | undefined)[]
) {
  if (mayEditClosedMonth(actor)) return;
  for (const day of days)
    if (day && (await isMonthClosed(tx, day)))
      throw new BadRequestException(
        `شهر ${monthText(day)} مغلق: لا تُسجَّل عليه معاملات ولا تُعدَّل إلا لمن له صلاحية «تعديل معاملات الشهور المقفولة»`,
      );
}

/**
 * Editing an operation of a closed day or month: the CEO, or whoever was given the
 * right (a closed day, a closed month).
 */
export async function assertDayEditable(
  tx: Tx,
  actor: AuthUser,
  ...days: (Date | null | undefined)[]
) {
  if (mayEditClosedMonth(actor)) return;
  for (const day of days) {
    if (day && (await isMonthClosed(tx, day))) {
      throw new BadRequestException(
        `هذه المعاملة في شهر ${monthText(day)} المغلق، وتعديلها لمن له صلاحية «تعديل معاملات الشهور المقفولة»`,
      );
    }
    if (day && !mayEditClosedDay(actor) && !(await isDayOpen(tx, day))) {
      throw new BadRequestException(
        `هذه المعاملة على يومية ${dayText(day)} المغلقة، وتعديلها لمن له صلاحية «تعديل معاملات اليوميات المغلقة»`,
      );
    }
  }
}
