import { ConflictException } from '@nestjs/common';

/** The API's answer when an entry looks like one already recorded: it asks before saving. */
export const POSSIBLE_DUPLICATE = 'POSSIBLE_DUPLICATE';

/**
 * An entry like one already recorded (the same amount to the same party on the same
 * day): refused with a question until the user confirms it is another one.
 */
export function askIfDuplicate(found: string | null, confirmed?: boolean) {
  if (!found || confirmed) return;
  throw new ConflictException({
    code: POSSIBLE_DUPLICATE,
    message: `${found}. تأكد أنها حركة مختلفة ثم أكّد التسجيل`,
  });
}
