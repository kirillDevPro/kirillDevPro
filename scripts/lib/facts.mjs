/** Calculate labels, streaks and activity totals from the visible calendar. */
import { MONTHS, WEEKDAYS } from "./theme.mjs";

/** Derive height and colour scales from active days in the visible year. */
function activityScale(active) {
  const sorted = active.map(d => d.count).sort((a, b) => a - b);
  /** Return an observed count, using a nonzero denominator for an empty calendar. */
  const quantile = q => sorted[Math.floor(sorted.length * q)] ?? 1;
  const peak = sorted.at(-1) ?? 1, usual = quantile(0.9);
  const steps = [0.2, 0.4, 0.62, 0.84, 0.975].map(quantile);
  return {
    /** Reserve the top 46% for unusually busy days, even when a single record dominates. */
    height(count) {
      if (count <= usual) return 0.54 * (count / usual) ** 0.75;
      return 0.54 + 0.46 * ((count - usual) / (peak - usual)) ** 0.8;
    },
    /** Return the palette index for a daily contribution count. */
    level(count) {
      return steps.filter(step => count >= step).length;
    },
  };
}

/** Summarize streaks, scales and monthly records for the visible calendar. */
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
  let mostMerged = null;
  for (const m of shown) {
    m.merged = data.mergedByMonth?.[m.key] ?? 0;
    if (m.merged > (mostMerged?.merged ?? 0)) mostMerged = m;
    const twice = shown.some((o) => o !== m && o.name === m.name);
    m.short = m.name.slice(0, 3) + (twice ? ` ’${m.key.slice(2, 4)}` : "");
    m.full = m.name + (twice ? ` ${m.key.slice(0, 4)}` : "");
  }
  const total = days.reduce((a, d) => a + d.count, 0);
  const record = current > 1 && current === longest.length;
  const top = shown.reduce((a, b) => (b.total > a.total ? b : a));
  return {
    days, active, best, record, ...activityScale(active), longest, current, months: shown,
    top, mostMerged, weekdays, total, pub: Math.max(0, Math.min(total, data.total - data.private)),
    weeks: days.at(-1).week + 1,
  };
}
