import { toPrune } from './retention';

const name = (day: string) => `hammer_${day}_03-00-00_auto.dump`;

/** A daily backup for each of the n days before today. */
function days(today: string, n: number) {
  const out: string[] = [];
  const t = new Date(`${today}T00:00:00Z`);
  for (let i = 0; i < n; i++) {
    const d = new Date(t.getTime() - i * 86_400_000);
    out.push(name(d.toISOString().slice(0, 10)));
  }
  return out;
}

describe('how long the copies off the server are kept', () => {
  it('a month of dailies, a weekly for 12 weeks, a monthly for a year', () => {
    const today = '2026-12-13';
    const all = days(today, 500);
    const pruned = new Set(toPrune(all, today));
    const kept = all.filter((n) => !pruned.has(n));
    // the last 31 days (0..30) all kept
    for (const n of all.slice(0, 31)) expect(kept).toContain(n);
    // weeks 31..84 days old: one per week
    const weekly = kept.filter((n) => {
      const age = all.indexOf(n);
      return age > 30 && age <= 84;
    });
    expect(weekly.length).toBeGreaterThanOrEqual(7);
    // (one more where a week straddles two months: that month's own copy)
    expect(weekly.length).toBeLessThanOrEqual(11);
    // nothing older than a year
    expect(kept.some((n) => all.indexOf(n) > 365)).toBe(false);
    // about 31 + 8 + 9 kept, far fewer than 500
    expect(kept.length).toBeLessThan(55);
  });

  it('keeps several of the same day while it is recent, ignores other files', () => {
    const today = '2026-12-13';
    const manual = 'hammer_2026-12-12_10-00-00_manual.dump';
    expect(toPrune([name('2026-12-12'), manual, 'notes.txt'], today)).toEqual(
      [],
    );
  });
});
