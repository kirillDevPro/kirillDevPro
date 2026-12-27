/** Calculate labels, streaks and activity totals from the visible calendar. */
import { MONTHS, WEEKDAYS } from "./theme.mjs";

/** Summarize consecutive days, reconciling the API total with the visible sum. */
export function facts(data) {
  const days = data.days.map(([date, weekday, count], i) => ({ date, weekday, count, week: Math.floor((i + data.days[0][1]) / 7) }));
  const active = days.filter((d) => d.count > 0);
  const best = days.reduce((a, b) => (b.count > a.count ? b : a));
  let run = 0;
  let longest = { length: 0 };
  days.forEach((d, i) => {
    run = d.count ? run + 1 : 0;
    if (run > longest.length) longest = { length: run, from: days[i - run + 1], to: d };
  });
  // today may still be empty: the streak is alive until the day is over
  let current = 0;
  for (let i = days.at(-1).count ? days.length - 1 : days.length - 2; i >= 0 && days[i].count; i--) current++;
  const months = [];
  for (const d of days) {
    const key = d.date.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, name: MONTHS[+key.slice(5) - 1], week: d.week, total: 0, active: 0, days: 0 });
    const m = months.at(-1);
    m.total += d.count; m.days++; m.active += d.count > 0; m.last = d.week;
  }
  const weekdays = WEEKDAYS.map((name, i) => ({ name, total: days.filter((d) => d.weekday === i).reduce((a, d) => a + d.count, 0) }));
  const shown = months.filter((m) => m.total || m.days > 7);
  // the window can hold the same month of two years: only then the year is printed
  for (const m of shown) {
    const twice = shown.some((o) => o !== m && o.name === m.name);
    m.short = m.name.slice(0, 3) + (twice ? ` ’${m.key.slice(2, 4)}` : "");
    m.full = m.name + (twice ? ` ${m.key.slice(0, 4)}` : "");
  }
  const total = days.reduce((a, d) => a + d.count, 0);
  const record = current > 1 && current === longest.length;
  const top = shown.reduce((a, b) => (b.total > a.total ? b : a));
  return { days, active, best, record, peak: best.count || 1, longest, current, months: shown, top, weekdays, total, pub: Math.max(0, Math.min(total, data.total - data.private)), weeks: days.at(-1).week + 1 };
}
