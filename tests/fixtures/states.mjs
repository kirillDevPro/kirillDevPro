/** Frozen calendar scenarios, independent of daily refreshes. */
const counts = [0,0,0,0,0,0,0,4,12,15,1,5,2,3,15,0,4,5,13,0,0,0,4,11,16,10,25,8,0,10,12,0,0,0,0,0,0,0,4,0,9,8,6,2,3,8,11,15,2,11,8,26,7,18,5,9,5,3,3,11,4,18,0,12,6,13,13,0,19,11,12,1,0,0,5,11,7,2,5,12,7,2,4,0,0,2,0,0,2,2,0,10,5,0,0,0,0,0,0,1,0,0,0,0,0,0,0,2,0,0,1,2,0,0,0,0,1,0,0,0,2,0,0,1,4,0,1,0,0,0,5,1,6,5,4,1,0,1,1,0,3,1,0,10,1,3,11,13,9,9,20,14,14,4,3,5,19,21,11,9,9,15,11,17,20,15,9,10,31,43,6,14,16,32,42,38,50,12,5,0,2,0,26,1,7,15,28,7,5,11,27,13,11,14,18,37,23,45,6,5,16,26,9,20,23,25,79,0,9,14,37,33,7,11,20,31,20,24,19,27,29,55,1,7,11,35,25,39,21,20,6,14,21,31,31,30,10,51,20,26,30,15,26,7,28,12,15,21,14,17,30,27,51,32,20,4,17,20,10,4,11,15,10,25,6,1,24,51,37,24,49,48,27,29,51,49,30,62,38,66,20,40,89,49,44,40,52,101,48,49,72,66,79,55,22,49,26,38,17,3,11,17,54,52,19,22,56,27,31,34,12,29,55,47,45,22,93,46,63,32,41,16,61,40,123,20,23,46,22,49,32,90,152,77,309,155,106,132,95,227,200,95,0,91,151,163,157,186,269,155,114,126,353,200,163,275,446,339,194,222,340,421,392,1188,75];
const base = {
  "generated": "2026-12-27",
  "private": 10775,
  "total": 13294,
  "years": [
    {
      "year": 2022,
      "total": 1,
      "active": 1
    },
    {
      "year": 2023,
      "total": 1,
      "active": 1
    },
    {
      "year": 2024,
      "total": 60,
      "active": 7
    },
    {
      "year": 2025,
      "total": 3060,
      "active": 234
    },
    {
      "year": 2026,
      "total": 13292,
      "active": 301
    }
  ],
  "merged": 998,
  "additions": 1051413,
  "deletions": 307935,
  "repos": [
    {
      "repo": "Moonbot-Tech/MoonTerminal",
      "stars": 22,
      "merged": 765
    },
    {
      "repo": "Moonbot-Tech/MoonUI",
      "stars": 1,
      "merged": 167
    },
    {
      "repo": "kirillDevPro/auto-refresh-page-monitor",
      "stars": 6,
      "merged": 21
    },
    {
      "repo": "kirillDevPro/auto-sponsor-skipper",
      "stars": 6,
      "merged": 19
    },
    {
      "repo": "kirillDevPro/cloud-control-bot",
      "stars": 36,
      "merged": 17
    },
    {
      "repo": "YuriNachos/claude-scope",
      "stars": 11,
      "merged": 6
    },
    {
      "repo": "Moonbot-Tech/TradesLag",
      "stars": 1,
      "merged": 2
    },
    {
      "repo": "Moonbot-Tech/MoonProto",
      "stars": 8,
      "merged": 1
    }
  ],
  "langs": [
    {
      "lang": "Rust",
      "color": "#dea584",
      "merged": 935
    },
    {
      "lang": "JavaScript",
      "color": "#f1e05a",
      "merged": 40
    },
    {
      "lang": "Python",
      "color": "#3572A5",
      "merged": 17
    },
    {
      "lang": "TypeScript",
      "color": "#3178c6",
      "merged": 6
    }
  ],
  "hours": [
    21,
    4,
    2,
    5,
    2,
    4,
    186,
    47,
    32,
    21,
    31,
    57,
    43,
    38,
    36,
    40,
    50,
    45,
    59,
    70,
    64,
    44,
    48,
    49
  ],
  "project": {
    "downloads": 10479,
    "releases": 150,
    "version": "v0.75.1"
  },
  "name": "Kyrylo"
};
base.days = counts.map((c, i) => [
  new Date(Date.UTC(2025, 11, 28 + i)).toISOString().slice(0, 10), i % 7, c,
]);

/** Return a fresh copy so scenarios cannot mutate one another. */
export function sample() {
  return structuredClone(base);
}

/** Sum only the visible daily counts. */
const total = (d) => d.days.reduce((a, x) => a + x[2], 0);
/** Advance a calendar by a whole number of weeks. */
const shift = (d, days) => {
  // the same counts, the window moved forward by whole weeks
  d.days = d.days.map(([date, wd, c]) => [new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10), wd, c]);
  d.generated = d.days.at(-1)[0];
};

/** Count non-empty days in a year. */
const active = (d, y) => d.days.filter((x) => x[0].startsWith(y) && x[2]).length;
/** Recalculate complete years after moving the window. */
const yearly = (d) => {
  // the years the window covers follow the calendar
  for (const y of d.years) if (y.year >= 2026 && d.days[0][0] <= `${y.year}-01-01`) Object.assign(y, { total: d.days.filter((x) => x[0].startsWith(y.year)).reduce((a, x) => a + x[2], 0), active: active(d, `${y.year}`) });
  return d;
};

export const states = {
  /** Show only public work, with no activity yet today. */
  public() {
    const d = sample();
    d.days = d.days.map(([a, b, c], i) => [a, b, i === 364 ? 0 : Math.round(c * 0.19)]);
    d.private = 0;
    d.total = total(d);
    return yearly(d);
  },
  /** Move to mid-January so two Januaries share the window. */
  january() {
    const d = sample();
    shift(d, 21);
    d.years.push({ year: 2027 });
    return yearly(d);
  },
  /** Create a new longest streak and a second partial August. */
  august() {
    const d = sample();
    shift(d, 224);
    d.days = d.days.map(([a, b, c], i) => [a, b, i < 200 && i % 40 === 0 ? 0 : i > 200 ? c || 3 : c]);
    d.total = total(d);
    d.years.push({ year: 2027 });
    return yearly(d);
  },
  /** Place the record on a Wednesday behind the other bars. */
  today() {
    const d = sample();
    shift(d, 7);
    d.days = [...d.days.slice(3), ...[4, 5, 6].map((i) => [`2027-01-0${i}`, i - 3, i === 6 ? 1500 : 210])];
    d.generated = "2027-01-06";
    d.total = total(d);
    d.years.push({ year: 2027 });
    return yearly(d);
  },
  /** Move the record near the beginning of the window. */
  early() {
    const d = sample();
    d.days[18][2] = 2000;
    d.total = total(d);
    return yearly(d);
  },
  /** Move the record to June after an empty year. */
  june() {
    const d = sample();
    d.days[182][2] = 2000;
    d.total = total(d);
    d.years[3] = { year: 2025, total: 0, active: 0 };
    return yearly(d);
  },
  /** Stress large numbers, duplicate and long names, and grouped rows. */
  large() {
    const d = sample();
    d.days = d.days.map(([a, b, c]) => [a, b, c * 93]); d.total = total(d); d.private = d.total - 90210;
    d.repos = [{ repo: "a/tool", stars: 12345678, merged: 1500 }, { repo: "b/tool", stars: 98765, merged: 900 }, { repo: `org/${"long-repository-name-".repeat(3)}x`, stars: 4321, merged: 300 }, ...d.repos.slice(2), { repo: "x/one", stars: 3, merged: 1 }, { repo: "x/two", stars: 2, merged: 1 }];
    d.merged = d.repos.reduce((a, r) => a + r.merged, 0);
    d.langs = ["Rust", "Other", "Go", "Swift", "Python", "TypeScript", "Kotlin", "Zig", "C"].map((lang, i) => ({ lang, color: i % 3 ? "#3178c6" : null, merged: Math.round(900 / (i + 1)) }));
    const sum = d.langs.reduce((a, l) => a + l.merged, 0);
    d.langs[0].merged += d.merged - sum;
    d.hours = d.hours.map((c, i) => c * 2 + (i === 6 ? d.merged - 1996 : 0));
    return yearly(d);
  },
  /** Show a full calendar with no activity. */
  empty() {
    const d = sample();
    d.days = d.days.map(([a, b]) => [a, b, 0]);
    d.total = d.private = 0;
    d.years = [{ year: 2026, total: 0, active: 0 }];
    d.repos = [];
    d.langs = [];
    d.hours = Array(24).fill(0);
    d.merged = d.additions = d.deletions = 0;
    return d;
  },
};
