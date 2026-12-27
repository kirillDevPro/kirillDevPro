/** Dashboard behavior with moving calendar windows and changing project counts. */
import assert from "node:assert/strict";
import test from "node:test";
import { sample, states } from "./fixtures/states.mjs";
import { facts } from "../scripts/lib/facts.mjs";
import { desktopLayout, hero, phoneLayout } from "../scripts/lib/hero.mjs";
import { THEMES } from "../scripts/lib/theme.mjs";
import { stats } from "../scripts/lib/cards.mjs";
import { compact } from "../scripts/lib/svg.mjs";
import { checkBracket, checkLabels } from "./labels.mjs";

/** Replacing the sum of days with the calendar total would overstate visible activity. */
test("the public count uses the API total and the headline sums the days", () => {
  const f = facts(sample());
  assert.equal(f.total, 13292);
  assert.equal(f.pub, 2519);
  assert.equal(f.current, 22);
});

/** Starting at an empty today would erase a streak before the day ends. */
test("a streak survives today but not a second empty day", () => {
  const data = states.public();
  assert.equal(facts(data).current, 21);
  data.days.at(-2)[2] = 0;
  assert.equal(facts(data).current, 0);
});

/** Missing language metadata must not remove a PR from the stack or break the SVG. */
test("unknown language and colour use grey, and release tags stay plain text", () => {
  const data = sample();
  data.langs = [{ lang: "Other", merged: 1 }, { lang: "Rust", color: null, merged: 997 }];
  data.project.version = "v1<&>";
  const svg = stats(data, { theme: "light" });
  assert.match(svg, />Other<\/text>/);
  assert.match(svg, />Rust<\/text>/);
  assert.equal(svg.match(/stroke="#8b949e"/g).length, 2);
  assert.match(svg, /v1&lt;&amp;&gt;/);
});

/** Keep the approved short right leg even if another placement also has room. */
test("the September bracket keeps its approved coordinates", () => {
  const data = sample();
  data.mergedByMonth = { "2026-09": 218 };
  const svg = hero(data, { theme: "dark", at: 16 });
  assert.ok(svg.includes('d="M892.46 527.95L981.34 476.64"'));
  assert.ok(svg.includes('d="M904.46 521.02V593.02H954.46"'));
  assert.ok(svg.includes('<text x="966.46" y="605.02" font-size="42" fill="#a371f7" font-weight="700">218</text>'));
  assert.ok(svg.includes('<text x="966.46" y="635.02" font-size="22" fill="#f0f6fc">PRs merged in September</text>'));
});

/** A past record outside the window must not suppress the visible merge leader. */
test("the bracket ranks only visible months and stays off phones", () => {
  const data = sample();
  const options = { theme: "dark", at: 16 };
  const plain = hero(data, options);
  const phone = hero(data, { ...options, phone: true });
  assert.ok(!plain.includes("merged in"));
  data.mergedByMonth = { "2025-09": 300, "2026-08": 181, "2026-09": 218 };
  const marked = hero(data, options);
  assert.ok(marked.includes(">218</text>") && marked.includes(">PRs merged in September</text>"));
  checkLabels(marked);
  assert.ok(hero(data, { ...options, phone: true }) === phone);
  data.mergedByMonth = { "2026-01": 250, "2026-09": 218 };
  assert.equal(facts(data).mostMerged.key, "2026-01");
  assert.ok(hero(data, options) === plain);
});

/** A refresh must retain the real October winner even when the usual caption would be clipped. */
test("the bracket shows the live October merge record", () => {
  const data = sample();
  data.mergedByMonth = {
    "2026-06": 2, "2026-07": 72, "2026-08": 182, "2026-09": 213,
    "2026-10": 218, "2026-11": 115, "2026-12": 196,
  };
  checkBracket(hero(data, { theme: "dark", at: 16 }), facts(data).months.find(m => m.key === "2026-10"), 218);
});

/** Force each eligible month to win, including partial months with a year in the label. */
function checkWinners(data, count) {
  for (const month of facts(data).months.slice(2)) {
    data.mergedByMonth = { [month.key]: count };
    checkBracket(hero(data, { theme: "dark", at: 16 }), month, count);
  }
}

/** Moving the caption or its leader into the tiles must fail even with wide totals or no columns. */
test("the bracket fits every eligible month in all fixture layouts", () => {
  for (const make of Object.values(states)) checkWinners(make(), 1234);
});

/** Yield successive GitHub calendars, keeping the opening Sunday through Saturday. */
function* windows(start, length, daily) {
  const data = sample();
  const history = data.days.map(d => d[2]), recent = history.slice(-21);
  const first = new Date(start);
  const back = 364 + first.getUTCDay();
  data.days = [];
  for (let i = 0; i < back + length; i++) {
    const date = new Date(first.getTime() + (i - back) * 864e5);
    data.generated = date.toISOString().slice(0, 10);
    const count = daily ?? history[i] ?? recent[(i - history.length) % recent.length];
    data.days.push([data.generated, date.getUTCDay(), count]);
    if (i < back) continue;
    if (data.days.length > 371) data.days.splice(0, 7);
    assert.equal(data.days[0][1], 0);
    assert.equal(data.days.length, 365 + date.getUTCDay());
    yield data;
  }
}

/** Slow because each partial month and weekday alignment needs its own rendered leader. */
test("the bracket clears the front edge over 365 GitHub windows", () => {
  let i = 0;
  for (const data of windows("2026-12-28", 365)) {
    // Reuse the day's columns and labels while still checking every winner against them.
    const f = facts(data), layout = desktopLayout(data, f, THEMES.dark);
    const count = i++ % 2 ? 218 : 1234;
    for (const month of f.months.slice(2)) {
      data.mergedByMonth = { [month.key]: count };
      checkBracket(layout.draw(facts(data).mostMerged), month, count);
    }
  }
});

/** Overestimating the caption width can hide a bracket that fits between the labels and tiles. */
for (const [start, winner, daily = 200] of [
  ["2028-10-29", "2027-12"], ["2029-12-30", "2029-02"], ["2030-09-29", "2029-11"],
  ["2030-12-29", "2030-02"], ["2029-10-07", "2028-12"],
  // September's wider caption still reaches the streak tile if all letters use one width.
  ["2030-07-21", "2029-09"],
  ["2029-09-02", "2029-02"], ["2027-04-04", "2026-09"],
  // Five-digit totals leave a narrower gap for September's leader.
  ["2027-04-04", "2026-09", 500],
]) {
  test(`the bracket clears labels and streak tile for the week of ${start} at ${daily} per day`, () => {
    for (const data of windows(start, 7, daily)) {
      data.mergedByMonth = { [winner]: 218 };
      const month = facts(data).months.find(m => m.key === winner);
      assert.ok(month, "missing month " + winner);
      checkBracket(hero(data, { theme: "dark", at: 16 }), month, 218);
    }
  });
}

/** Keeping both equally long months obscures the year suffix with the next five-digit total. */
test("phone labels keep the later month on a tie", () => {
  for (const [start, length, kept] of [["2027-08-01", 7, "Sep"], ["2028-05-01", 6, "Jun"]]) {
    for (const data of windows(start, length, 1300)) {
      const labels = checkLabels(hero(data, { theme: "dark", phone: true, at: 16 }));
      assert.ok(labels.some(label => label.value === kept));
    }
  }
});

/** A zero-height bar draws only a top face and must not emit unused side gradients. */
test("empty bars do not register side gradients", () => {
  const svg = stats(states.empty(), { theme: "dark" });
  assert.ok(!svg.includes("<linearGradient"));
});

/** Repeated quantiles must not divide by zero or push a sparse calendar beyond its scale. */
test("empty and single-day activity have bounded heights", () => {
  const data = states.empty();
  for (const count of [0, 1]) {
    data.days.at(-1)[2] = data.total = count;
    const f = facts(data);
    assert.equal(f.height(0), 0);
    if (count) assert.ok(f.height(count) > 0 && f.height(count) <= 1);
    for (const theme of ["dark", "light"]) for (const phone of [true, false]) {
      for (const draw of [hero, stats]) {
        const svg = draw(data, { theme, phone, at: 16 });
        assert.ok(!/NaN|undefined|Infinity/.test(svg));
        checkLabels(svg);
      }
    }
  }
});

/** All theme and size variants must survive sparse or oversized data. */
for (const [name, make] of Object.entries(states)) {
  test(name + " draws all eight pictures", () => {
    const data = make();
    if (data.merged) data.mergedByMonth = { "2026-09": 218 };
    for (const theme of ["dark", "light"]) for (const phone of [true, false]) {
      const options = { theme, phone, at: 16 };
      const calendar = hero(data, options);
      const cards = stats(data, options);
      for (const svg of [calendar, cards]) {
        assert.match(svg, /^<svg .*<\/svg>\s*$/s);
        assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script/);
        assert.match(svg, /prefers-reduced-motion/);
        checkLabels(svg);
      }
      assert.match(cards, phone ? /Last 14 days/ : /Last 30 days/);
      if (!phone) {
        assert.ok(calendar.includes("1 column = 1 day, taller = more."));
        assert.ok(calendar.includes("Under each month is its total."));
      }
      if (name === "public") assert.doesNotMatch(calendar, / private<\/text>/);
      if (name === "january") assert.match(calendar, /January 2027/);
      if (name === "august") assert.match(calendar, /my longest yet/);
      if (name === "june") assert.doesNotMatch(cards, /against 2025/);
      if (name === "large") {
        assert.match(cards, /a\/tool/);
        assert.match(cards, /b\/tool/);
        assert.match(cards, /4 more projects/);
        assert.match(cards, /Other/);
        assert.match(cards, /#8b949e/);
      }
    }
  });
}

/** Rounding thousands up to four digits wastes the space reserved for compact counts. */
test("compact counts switch to millions before rounding to 1000K", () => {
  assert.equal(compact(999499), "999K");
  for (const count of [999500, 999999, 1000000]) assert.equal(compact(count), "1.00M");
});

/** The bold final year must not cover the previous total when all seven years fit the card. */
test("seven years leave room for adjacent six-digit phone totals", () => {
  const data = sample();
  data.years = [1, 1, 60, 3060, 90000, 96613, 104335].map((total, i) => ({ year: 2020 + i, total, active: 1 }));
  const svg = stats(data, { theme: "dark", phone: true, at: 16 });
  assert.ok(svg.includes(">96,613</text>") && svg.includes(">104,335</text>"));
  checkLabels(svg);
});

/** Tall early bars must leave enough room for both the active-day and total labels. */
test("year values clear the growth summary even after an earlier peak", () => {
  const data = sample();
  const totals = [20000, 18000, 6000, 10000, 25000];
  data.years.forEach((y, i) => { y.total = totals[i]; });
  for (const phone of [true, false]) {
    const svg = stats(data, { theme: "dark", phone, at: 16 });
    assert.match(svg, />active days: /);
    checkLabels(svg);
  }
});

/** Two months starting in week zero must have distinct, consecutive visible intervals. */
test("a partial first month has time on screen before the next month", () => {
  const data = sample();
  data.days[0][2] = 2;
  const svg = hero(data, { theme: "dark" });
  const [, end] = svg.match(/@keyframes m0\{0%\{opacity:1\}([\d.]+)%,100%/);
  const [, start] = svg.match(/@keyframes m1\{0%\{opacity:0\}([\d.]+)%\{opacity:1\}/) ?? [];
  assert.ok(Number(end) > 0);
  assert.equal(start, end);
});

/** Slow because a record can cross the month summary or another plane only at some offsets. */
test("phone record clears all labels across 365 windows and both calendar halves", () => {
  const { days } = sample();
  const recent = days.slice(-21).map(d => d[2]);
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2026, 11, 28 + i));
    days.shift();
    days.push([date.toISOString().slice(0, 10), date.getUTCDay(), recent[i % recent.length]]);
    for (const offset of [0, 1, 3, 7, 14, 30, 160, 190, 209, 220]) {
      const row = days.at(-1 - offset), old = row[2];
      row[2] = 1500;
      const { record, labels } = phoneLayout(facts({ days, total: 0, private: 0 }));
      row[2] = old;
      const { x, y, anchor, off } = record;
      const width = Math.max(5 * 42 * 0.62, record.small.length * 22 * 0.52) * 1.1;
      const left = anchor === "end" ? x - off - width : x + off;
      const right = left + width;
      assert.ok(left >= 0 && right <= 720);
      const occupied = [[0, 0, 720, 310], [0, 310, 315, 535], ...labels.flatMap(l => l.boxes)];
      for (const [l, t, r, b] of occupied) {
        assert.ok(right <= l || left >= r || y >= b || y + 77 <= t, row[0] + " offset " + offset);
      }
    }
  }
});
