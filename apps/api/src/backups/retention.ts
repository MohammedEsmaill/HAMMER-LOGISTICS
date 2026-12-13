const DAY_MS = 86_400_000;

/** How long the copies off the server are kept. */
export const OFFSITE_KEEP = { dailyDays: 30, weeklyDays: 84, monthlyDays: 365 };

/** The Cairo day of a backup's name: hammer_2026-11-16_02-00-05_auto.dump. */
const dayOf = (name: string) => /_(\d{4}-\d{2}-\d{2})_/.exec(name)?.[1] ?? null;

/** Monday of the day's week, as its key. */
function weekOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * The copies to delete: every one of the last 30 days is kept; older, the newest of
 * each week for 12 weeks, and the newest of each month for a year.
 */
export function toPrune(names: string[], today: string): string[] {
  const now = new Date(`${today}T00:00:00Z`).getTime();
  const weeks = new Set<string>();
  const months = new Set<string>();
  const out: string[] = [];
  for (const name of [...names].sort().reverse()) {
    const day = dayOf(name);
    if (!day) continue;
    const age = (now - new Date(`${day}T00:00:00Z`).getTime()) / DAY_MS;
    const week = weekOf(day);
    const month = day.slice(0, 7);
    // a kept copy stands for its week and its month (newest first)
    const keep =
      age <= OFFSITE_KEEP.dailyDays ||
      (age <= OFFSITE_KEEP.weeklyDays && !weeks.has(week)) ||
      (age <= OFFSITE_KEEP.monthlyDays && !months.has(month));
    if (keep) {
      weeks.add(week);
      months.add(month);
      continue;
    }
    out.push(name);
  }
  return out;
}
