/** Dashboard behavior with moving calendar windows and changing project counts. */
import assert from "node:assert/strict";
import test from "node:test";
import { sample, states } from "./fixtures/states.mjs";
import { facts } from "../scripts/lib/facts.mjs";
import { hero, phoneLayout } from "../scripts/lib/hero.mjs";
import { stats } from "../scripts/lib/cards.mjs";
import { checkLabels } from "./labels.mjs";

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

/** All theme and size variants must survive sparse or oversized data. */
for (const [name, make] of Object.entries(states)) {
  test(name + " draws all eight pictures", () => {
    const data = make();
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

/** Slow because a Sunday record can cross the upper calendar only at some month boundaries. */
test("phone record clears all labels across 365 windows and six offsets", () => {
  const { days } = sample();
  const recent = days.slice(-21).map(d => d[2]);
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2026, 11, 28 + i));
    days.shift();
    days.push([date.toISOString().slice(0, 10), date.getUTCDay(), recent[i % recent.length]]);
    for (const offset of [0, 1, 3, 7, 14, 30]) {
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
