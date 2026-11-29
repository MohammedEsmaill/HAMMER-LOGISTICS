/** The unloading hours a factory without its own is taken to have. */
export const DEFAULT_HOURS = { from: '08:00', to: '18:00' } as const;

const DAY = 86_400_000;
const CAIRO = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** The Cairo wall-clock time of an instant, as milliseconds on a UTC clock. */
function wall(d: Date): number {
  const p = Object.fromEntries(
    CAIRO.formatToParts(d).map((x) => [x.type, x.value]),
  );
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h * 60 + m) * 60_000;
};

/**
 * The nights a container waited at the factory (بياتة). The time outside the unloading
 * hours is free: the count starts when it arrived inside them, or at the next opening;
 * every closing time passed after that, until it left, is a night.
 *   08:00–18:00: in 22:00, out next day 14:00 → 0; in 15:00, out next day 11:00 → 1;
 *   in 15:00, out two days later 10:00 → 2.
 */
export function demurrageNights(
  arrivedAt: Date,
  leftAt: Date,
  from: string = DEFAULT_HOURS.from,
  to: string = DEFAULT_HOURS.to,
): number {
  const a = wall(arrivedAt);
  const l = wall(leftAt);
  const open = minutes(from);
  const close = minutes(to);
  if (close <= open) return 0;
  const day = Math.floor(a / DAY) * DAY;
  const time = a - day;
  const start = time < open ? day + open : time < close ? a : day + DAY + open;
  if (l <= start) return 0;
  let nights = 0;
  for (let c = Math.floor(start / DAY) * DAY + close; c < l; c += DAY) {
    if (c > start) nights += 1;
  }
  return nights;
}
