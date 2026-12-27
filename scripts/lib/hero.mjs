/** Contribution headline, animated calendar and summary tiles. */
import { FALL, LOOP, STEP, TAN, THEMES } from "./theme.mjs";
import { beginPicture, css, pct, wave } from "./animation.mjs";
import { beginFaces, box, day, faceDefs, fmt, mix, n, plural, svg, text } from "./svg.mjs";
import { facts } from "./facts.mjs";
import { bracket, monthLabels, place } from "./calendar-labels.mjs";

/** Project a range of weeks into screen coordinates. */
function plane({ x0, y0, u, days }) {
  const from = days[0].week, to = days.at(-1).week + 1;
  const uy = u * TAN;
  const at = (w, d) => [x0 + (w - from + d) * u, y0 + (d - (w - from)) * uy];
  return { at, u, from, to, days };
}

/** Draw the calendar base and raise the active cells one week at a time. */
function drawPlane(f, t, { at, u, from, to, days }, high, k) {
  const uy = u * TAN;
  const path = (...p) => `M${p.map(([a, b]) => `${n(a)} ${n(b)}`).join("L")}z`;
  const A = at(from, 0), B = at(to, 0), C = at(to, 7), D = at(from, 7);
  const down = ([a, b]) => [a, b + 8 * k];
  let out = `<path d="${path(D, C, down(C), down(D))}" fill="${t.rim}"/><path d="${path(A, D, down(D), down(A))}" fill="${mix(t.rim, 0.8)}"/><path d="${path(A, B, C, D)}" fill="${t.tileEdge}"/>`;
  let tiles = "";
  for (const d of days) {
    const [a, b] = at(d.week, d.weekday);
    const g = u * 0.07;
    tiles += `M${n(a + g * 1.7)} ${n(b)}L${n(a + u)} ${n(b - uy + g)}L${n(a + 2 * u - g * 1.7)} ${n(b)}L${n(a + u)} ${n(b + uy - g)}z`;
  }
  out += `<path d="${tiles}" fill="${t.tile}"/>`;
  for (let w = to - 1; w >= from; w--) {
    const week = days.filter((d) => d.week === w && d.count).sort((a, b) => a.weekday - b.weekday);
    if (!week.length) continue;
    out += wave(w * STEP, week.map((d) => {
      const [a, b] = at(w, d.weekday);
      const hw = u * 0.84;
      const peak = d === f.best;
      const color = peak ? t.peak.top : t.levels[f.level(d.count)];
      return box(a + u, b + hw * TAN, hw, Math.max(3, high * f.height(d.count)), color, t,
        peak ? { faces: t.peak.faces } : {});
    }).join(""));
  }
  return out;
}

/** Draw just the labels that fit along a calendar edge. */
function drawLabels(f, t, { kept, size }) {
  return kept.map(({ m, x, y, y2 }) => {
    const top = m === f.top && m.total > 0;
    return wave(m.week * STEP, text(x, y, m.short, { size, weight: 600, fill: t.text, anchor: "middle", cls: "f" }) +
      text(x, y2, fmt(m.total), { size, weight: top ? 700 : 400, fill: top ? t.green : t.dim, anchor: "middle", cls: "f" }));
  }).join("");
}

/** Move the leading glow across the visible weeks of a plane. */
function sweep(t, p, { k, id }) {
  const { from, to } = p;
  const a = p.at(from, 0), d = p.at(from, 7), e = p.at(to, 0);
  const h = 84 * k;
  return `<g style="animation:${id} ${LOOP}s linear infinite both;animation-delay:calc(0s - var(--at));opacity:0"><path d="M${n(a[0])} ${n(a[1])}L${n(d[0])} ${n(d[1])}v${-h}L${n(a[0])} ${n(a[1] - h)}z" fill="url(#glow)"/><path d="M${n(a[0])} ${n(a[1])}L${n(d[0])} ${n(d[1])}" stroke="${t.glow}" stroke-width="${3 * k}"/></g>` +
    `<style>@keyframes ${id}{0%,${pct(from * STEP)}%{opacity:0;transform:none}${n(pct(from * STEP) + 0.01)}%{opacity:1;transform:none}${pct(to * STEP)}%{opacity:1;transform:translate(${n(e[0] - a[0])}px,${n(e[1] - a[1])}px)}${n(pct(to * STEP) + 1.2)}%,100%{opacity:0;transform:translate(${n(e[0] - a[0])}px,${n(e[1] - a[1])}px)}}</style>`;
}

/** Animate cumulative counts and month summaries before revealing final totals. */
function headline(data, f, t, { x, y, k, w, room, monthX = x, monthY = y + 196 * k }) {
  // six digits and more shrink to the room they have
  const ems = [...fmt(f.total)].reduce((a, c) => a + (c === "," ? 0.32 : 0.62), 0);
  const big = { size: n(Math.min(150 * k, (room ?? w) / ems)), weight: 800, fill: t.text };
  const end = f.weeks * STEP;
  let sum = 0;
  let out = '<g class="in">';
  for (let i = 0; i < f.weeks; i++) {
    sum += f.days.filter((d) => d.week === i).reduce((a, d) => a + d.count, 0);
    out += text(x - 6 * k, y, fmt(sum), { ...big, cls: "k", style: `--d:${n(i * STEP)}s` });
  }
  out += text(x - 6 * k, y, fmt(f.total), { ...big, cls: "end" }) + "</g>";
  out += text(x, y + 54 * k, "contributions in the last year", { size: 28 * k, weight: 600, fill: t.text });
  const hidden = f.total - f.pub;
  if (data.private && hidden) {
    const cut = (w - 5 * k) * (hidden / f.total);
    out += `<g class="c"><rect x="${x}" y="${n(y + 78 * k)}" width="${n(cut)}" height="${12 * k}" rx="${3 * k}" fill="${t.green}"/><rect x="${n(x + cut + 5 * k)}" y="${n(y + 78 * k)}" width="${n(w - cut - 5 * k)}" height="${12 * k}" rx="${3 * k}" fill="${t.blue}"/>`;
    out += text(x, y + 120 * k, `${fmt(hidden)} private`, { size: 22 * k, fill: t.text }) + text(x + w, y + 120 * k, `${fmt(f.pub)} public`, { size: 22 * k, fill: t.text, anchor: "end" }) + "</g>";
  }
  const block = (cls, over, name, total, facts) => `<g class="${cls}">${text(monthX, monthY, over, { size: 22 * k, fill: t.dim })}${text(monthX, monthY + 43 * k, name, { size: 40 * k, weight: 700, fill: t.text })}${text(monthX, monthY + 76 * k, total, { size: 22 * k, weight: 600, fill: t.green })}${text(monthX, monthY + 106 * k, facts, { size: 22 * k, fill: t.dim })}</g>`;
  let frames = "";
  out += '<g class="in">';
  // Two months can share the opening week. Give the first one a full step.
  const starts = f.months.map((m, i) => i ? pct(Math.max(1, m.week) * STEP) : 0);
  starts.push(pct(end));
  f.months.forEach((m, i) => {
    const a = starts[i], b = starts[i + 1];
    frames += `.m${i}{opacity:0;animation:m${i} ${LOOP}s step-end infinite both;animation-delay:calc(0s - var(--at))}@keyframes m${i}{0%{opacity:${a ? 0 : 1}}${a ? `${a}%{opacity:1}` : ""}${b}%,100%{opacity:0}}\n`;
    out += block(`m${i}`, "Month by month", m.full, plural(m.total, "contribution"), plural(m.active, "active day"));
  });
  if (f.total) out += block("end", "Busiest month", f.top.full, `${fmt(Math.round(f.top.total / f.top.active))} per active day`, plural(f.top.active, "active day"));
  out += "</g>";
  frames += `.end{animation:end ${LOOP}s step-end infinite both;animation-delay:calc(0s - var(--at))}@keyframes end{0%{opacity:0}${pct(end)}%,100%{opacity:1}}\n.c{animation:c ${LOOP}s linear infinite both;animation-delay:calc(0s - var(--at))}@keyframes c{0%,${pct(end + 0.3)}%{opacity:0}${pct(end + 1.1)}%,${pct(FALL - 0.3)}%{opacity:1}${pct(FALL + 0.4)}%,100%{opacity:0}}\n`;
  return { out, frames, right: x + ems * big.size };
}

/** Draw a record or streak annotation with a halo over crowded columns. */
function callout(t, { x, y, to, big, small, anchor, k, off = 16 * k, crowded = false }) {
  const dx = anchor === "end" ? -off : off;
  // the halo keeps the words readable where columns still stand behind them
  return `<g class="c"><path d="M${n(x)} ${n(y)}V${n(to)}" stroke="${t.dim}" stroke-width="${2 * k}"/><circle cx="${n(x)}" cy="${n(to)}" r="${5.5 * k}" fill="${t.text}" stroke="${t.panel}" stroke-width="${2.5 * k}"/><g paint-order="stroke" stroke="${t.page}" stroke-width="${(crowded ? 10 : 6) * k}" stroke-linejoin="round">${text(x + dx, y + 32 * k, big, { size: 42 * k, weight: 700, fill: t.text, anchor })}${text(x + dx, y + 62 * k, small, { size: 22 * k, fill: t.text, anchor })}</g></g>`;
}

/** Draw four summary values with separate caption and detail lines in two columns. */
function tiles(data, f, t, { x, y, w, k, gap }) {
  const items = [
    [fmt(f.active.length), "active days,", `${Math.floor((f.active.length / f.days.length) * 100)}% of the year`, t.text],
    [fmt(Math.round(f.total / (f.active.length || 1))), "contributions", "per active day", t.green],
    [plural(f.current, "day"), "streak,", f.record ? "my longest yet" : f.current ? "still running" : "right now", t.text],
    [fmt(data.project.releases), "releases", "of MoonTerminal", t.purple],
  ];
  const cw = (w - gap) / 2;
  return items.map(([big, caption, detail, fill], i) => {
    const a = x + (i % 2) * (cw + gap), b = y + Math.floor(i / 2) * 146 * k;
    return `<path d="M${n(a)} ${n(b)}h${n(cw)}" stroke="${t.border}" stroke-width="${1.5 * k}"/>` +
      text(a, b + 58 * k, big, { size: 48 * k, weight: 700, fill }) +
      text(a, b + 90 * k, caption, { size: 21 * k, fill: t.text }) +
      text(a, b + 116 * k, detail, { size: 21 * k, fill: t.dim });
  }).join("");
}

/** Split the phone calendar near midyear and arrange labels before drawing any bars. */
export function phoneLayout(f) {
  const high = 215;
  // two halves, cut at the start of the month nearest to the middle
  const cut = f.months.slice(1).reduce((a, m) => (Math.abs(m.week - f.weeks / 2) < Math.abs(a.week - f.weeks / 2) ? m : a)).key;
  const halves = [f.days.filter((d) => d.date.slice(0, 7) < cut), f.days.filter((d) => d.date.slice(0, 7) >= cut)];
  const u = 676 / (7 + Math.max(...halves.map((x) => x.at(-1).week - x[0].week + 1)));
  const planes = halves.map((days, i) => plane({ x0: 22, y0: [880, 1540][i], u, days }));
  const labels = planes.map(p => monthLabels(f, p, { size: 25, k: 1.1, right: 714 }));
  const busy = [...labels.flatMap(v => v.boxes), [0, 0, 720, 310], [0, 310, 315, 535]];
  const record = f.best.count ? place(f, planes.find(p => p.days.includes(f.best)), f.best, {
    u, high, k: 1.1, width: 720, minY: 312, busy, must: true,
    big: fmt(f.best.count), small: `in one day, ${day(f.best.date)}`,
  }) : null;
  return { high, planes, labels, record };
}

/** Prepare the desktop calendar once. Only the bracket depends on the merge winner. */
export function desktopLayout(data, f, t) {
  beginPicture();
  beginFaces();
  const w = 1280, h = 1040;
  const u = 1212 / (f.weeks + 7), high = 240, k = 1;
  const p = plane({ x0: 33, y0: 845, u, days: f.days });
  const head = headline(data, f, t, { x: 50, y: 124, k, w: 392, room: 560 });
  let body = head.out + drawPlane(f, t, p, high, k) + sweep(t, p, { k, id: "w" });
  const labels = monthLabels(f, p, { size: 20, k, right: 1274 });
  const busy = [...labels.boxes, [0, 0, head.right, 140], [0, 140, 460, 250], [0, 250, 330, 440]], spot = { u, high, k, width: w, minY: 6, busy };
  if (f.best.count) body += callout(t, place(f, p, f.best, {
    ...spot, big: fmt(f.best.count), small: `in one day, ${day(f.best.date)}`, must: true,
  }));
  if (f.longest.length > 1 && !f.record) {
    // the tallest day of the streak away from the record; near its middle when there is a choice
    const a = f.days.indexOf(f.longest.from), quarter = Math.floor(f.longest.length / 4);
    const run = f.days.slice(a, a + f.longest.length), far = (d) => Math.abs(d.week - f.best.week) >= 14;
    const pool = [run.slice(quarter, run.length - quarter).filter(far), run.filter(far), run].find((x) => x.length);
    const streak = place(f, p, pool.reduce((x, y) => (y.count > x.count ? y : x)), { ...spot, big: plural(f.longest.length, "day"), small: `in a row, ${day(f.longest.from.date)} – ${day(f.longest.to.date)}` });
    if (streak) body += callout(t, streak);
  }
  const tileBox = [690, 716, 1246, 1000], guideBox = [320, 925, 640, 990];
  const [left, top, right] = tileBox, [guideLeft, guideTop] = guideBox;
  body += drawLabels(f, t, labels);
  const summary = tiles(data, f, t, { x: left, y: top + 6, w: right - left, k, gap: 30 }) +
    text(guideLeft + 10, guideTop + 28, "1 column = 1 day, taller = more.", { size: 20, fill: t.dim }) +
    text(guideLeft + 10, guideTop + 55, "Under each month is its total.", { size: 20, fill: t.dim });
  return {
    w, h, frames: head.frames,
    /** Draw the winning month's annotation between the calendar labels and summary. */
    draw(month) {
      const mark = bracket(month, t, p, { busy, tileBox, guideBox, k });
      return `<g transform="translate(0 24)">${body}${mark}${summary}</g>`;
    },
  };
}

/** Return a complete calendar picture for the chosen theme and size. */
export function hero(data, { theme, phone = false, at }) {
  const t = THEMES[theme], f = facts(data);
  const defs = `<defs><linearGradient id="glow" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${t.glow}" stop-opacity=".5"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></linearGradient></defs>`;
  const title = `${data.name}: ${fmt(f.total)} GitHub contributions in the last year, as a 3D calendar`;
  const desc = `Isometric contribution calendar, ${data.days[0][0]} to ${data.generated}. ${fmt(f.total - f.pub)} contributions are private. ${f.active.length} active days, best day ${fmt(f.best.count)} on ${day(f.best.date)}, longest streak ${f.longest.length} days, current streak ${f.current} days.`;
  let body, frames, w, h;

  if (!phone) {
    const layout = desktopLayout(data, f, t);
    ({ w, h, frames } = layout);
    body = layout.draw(f.mostMerged);
  } else {
    beginPicture();
    beginFaces();
    [w, h] = [720, 2060];
    const k = 1.25;
    const { high, planes, labels, record } = phoneLayout(f);
    const head = headline(data, f, t, { x: 28, y: 150, k, w: 664 });
    body = head.out + planes.map((p, i) => drawPlane(f, t, p, high, k) + sweep(t, p, { k, id: `w${i}` })).join("");
    if (record) body += callout(t, record);
    body += labels.map((v) => drawLabels(f, t, v)).join("") + tiles(data, f, t, { x: 28, y: 1720, w: 664, k: 1.2, gap: 28 });
    frames = head.frames;
  }
  return svg(w, h, title, desc, css(at, frames), defs + faceDefs() + body);
}
