/** Contribution headline, animated calendar and summary tiles. */
import { FALL, LOOP, STEP, TAN, THEMES } from "./theme.mjs";
import { beginPicture, css, pct, wave } from "./animation.mjs";
import { beginFaces, box, day, faceDefs, fmt, mix, n, plural, svg, text } from "./svg.mjs";
import { facts } from "./facts.mjs";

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

/** Reserve two rows per month, dropping a short partial month if it clashes. */
function monthLabels(f, p, { size, k, right }) {
  const labels = f.months.filter((m) => p.days.some((d) => d.date.startsWith(m.key))).map((m) => {
    const air = size * 0.15, wn = m.short.length * size * 0.62, wt = fmt(m.total).length * size * 0.58;
    const [px, py] = p.at(Math.min((m.week + m.last + 1) / 2, p.to - 1), 7);
    const x = Math.min(px + 14 * k, right - Math.max(wn, wt) / 2), y = py + 34 * k, y2 = y + size * 1.15;
    return { m, x, y, y2, boxes: [[wn, y], [wt, y2]].map(([v, b]) => [x - v / 2 - air, b - size * 0.75, x + v / 2 + air, b + 2]) };
  });
  // two labels that would touch: the month with fewer days goes without
  const clash = (a, b) => a.boxes.some((q) => b.boxes.some((v) => hits(q, v)));
  const kept = labels.filter((a) => !labels.some((b) => b !== a && b.m.days > a.m.days && clash(a, b)));
  return { kept, size, boxes: kept.flatMap(v => v.boxes) };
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

/** Test whether two rectangles have overlapping interiors. */
const hits = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Measure the shared area of two rectangles in square SVG units. */
function overlapArea(a, b) {
  const width = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const height = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return Math.max(0, width) * Math.max(0, height);
}

/** Keep labels clear of text and then columns, placing a trapped record below nearby captions. */
function place(f, p, d, { u, high, k, big, small, width, minY, busy, must }) {
  const [x, top] = topOf(f, p, d, u, high), to = top - u * TAN * 0.84;
  const room = Math.max(big.length * 42 * 0.62, small.length * 22 * 0.52) * k;
  const tops = p.days.filter((o) => o.count && o !== d).map((o) => topOf(f, p, o, u, high));
  const positions = [];
  for (let y = Math.max(minY, top - 122 * k); ; y = Math.max(minY, y - 30 * k)) {
    positions.push(y);
    if (y <= minY) break;
  }
  // A back-row record can sit directly below the previous half's month totals.
  for (let delta = -92; delta <= 10; delta += 10) {
    if (top + delta * k >= minY) positions.push(top + delta * k);
  }
  // Only try positions below the column when neither side above it is free.
  const normal = positions.length;
  if (must) {
    const below = busy.map(b => b[3] + 8 * k).filter(y => y > top && y < top + 220 * k);
    positions.push(...below.sort((a, b) => a - b));
  }
  const spots = [];
  let fallback;
  for (const [index, y] of positions.entries()) {
    if (index >= normal && spots.length) break;
    const off = to < y + 70 * k ? u * 0.84 + 10 * k : 16 * k; // beside its own column or above it
    for (const anchor of x > width / 2 ? ["end", "start"] : ["start", "end"]) {
      const box = anchor === "end" ? [x - off - room, y, x, y + 70 * k] : [x, y, x + off + room, y + 70 * k];
      if (box[0] < 4 || box[2] > width - 4) continue;
      const line = [x - 3, Math.min(y, to), x + 3, Math.max(y, to)];
      const conflicts = busy.filter(b => hits(box, b) || hits(line, b));
      if (conflicts.length) {
        if (must) {
          const overlap = conflicts.reduce((area, b) => area + overlapArea(box, b) + overlapArea(line, b), 0);
          if (!fallback || overlap < fallback.overlap) fallback = { y, anchor, off, box, over: 1, overlap };
        }
        continue;
      }
      spots.push({ y, anchor, off, box, over: tops.filter(([a, b]) => a > box[0] - u && a < box[2] + u && b - 14 < box[3]).length });
    }
  }
  const best = spots.find(o => !o.over) ?? (must ? spots.sort((a, b) => a.over - b.over)[0] ?? fallback : null);
  if (!best) return null;
  busy.push(best.box);
  return { x, y: best.y, to, big, small, anchor: best.anchor, k, off: best.off, crowded: best.over > 0 };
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

/** Mark the winning month, routing the desktop leader through a gap in the front labels. */
function bracket(m, t, p, busy, k) {
  if (!m) return "";
  // Rounded and sloping initials leave the upper left corner clear. A straight stem
  // (especially in May and Nov) needs extra space between the ink and the diagonal.
  const offset = /^[AOS]/.test(m.short) ? 13 : 10;
  const [a, b] = [p.at(m.week + 0.3, 7), p.at(m.last + 0.7, 7)].map(([x, y]) => [x + 5 * k, y + offset * k]);
  const number = fmt(m.merged), caption = `${m.merged === 1 ? "PR" : "PRs"} merged in ${m.full}`;
  const numberWidth = [...number].reduce((em, c) => em + (c === "," ? 0.3 : 0.61), 0) * 42 * k;
  const captionWidth = caption.length * 22 * 0.52 * k;
  /** Project the bracket's slope at a horizontal coordinate. */
  const edge = x => a[1] - (x - a[0]) * TAN;
  /** Test a caption or leader rectangle against all reserved regions. */
  const clear = box => !busy.some(v => hits(box, v));
  // The desktop layout appends the tiles and guide after the variable callout boxes.
  const [[tileLeft, tileTop, tileRight], [, guideTop]] = busy.slice(-2);
  const gutter = tileLeft - 14 * k;

  /** Find the first clear pair of baselines and elbow for a vertical stem at (x, y). */
  function placeWords(x, y) {
    // Prefer the approved short right leg, then align to the tiles or turn back to the left.
    const positions = [
      [x + 62 * k], [tileRight, "end"], [x - 32 * k, "end"], [gutter, "end"],
      [x + 28 * k], [x - 18 * k, "end"], [gutter - 280 * k], [x + 102 * k],
    ];
    for (const [tx, anchor] of positions) {
      const left = anchor ? tx - numberWidth : tx;
      const start = anchor ? tx - captionWidth : tx;
      if (Math.max(left + numberWidth, start + captionWidth) > 1270 || Math.min(left, start) < 10) continue;
      const end = tx < x ? left + numberWidth + 12 * k : left - 12 * k;
      const leg = tx < x ? x - end : end - x;
      if (leg < 5 * k || leg > 220 * k) continue;
      // Leave both lines above the guide on the left or above the tiles on the right.
      const limit = Math.max(start + captionWidth, x) < tileLeft ? guideTop - 39 * k : tileTop - 40 * k;
      for (let ty = Math.min(y + 84 * k, limit); ; ty = Math.min(ty + 6 * k, limit)) {
        const elbow = ty - 12 * k;
        if (elbow < y + 6 * k || !clear([x - 2, y, x + 2, elbow])) break;
        if (ty - 34 * k >= edge(left) && ty + 10 * k >= edge(start) &&
            clear([left - 4, ty - 34 * k, left + numberWidth + 4, ty + 3 * k]) &&
            clear([start - 4, ty + 10 * k, start + captionWidth + 4, ty + 36 * k]) &&
            clear([Math.min(x, end), elbow - 2, Math.max(x, end), elbow + 2])) {
          return { tx, ty, anchor, elbow, end };
        }
        if (ty === limit) break;
      }
    }
    return null;
  }

  const stems = [a[0] + 12 * k, a[0] + 2 * k, b[0] - 2 * k];
  for (const [l, , r] of busy) stems.push(l - 3 * k, r + 3 * k);
  // A year suffix or wide totals can block every gap. Underline the month below its
  // labels in that case, keeping the stroke parallel to the same section of the rim.
  for (const drop of [0, 84 * k]) {
    for (const x of stems) {
      if (x < a[0] || x > b[0] + p.u * 0.3) continue;
      const last = Math.max(x, b[0]), y = edge(x) + drop;
      if (busy.some(([l, top, r, bottom]) =>
        l < last && r > a[0] && edge(Math.max(l, a[0])) + drop > top + 2 &&
        edge(Math.min(r, last)) + drop < bottom)) continue;
      const spot = placeWords(x, y);
      if (!spot) continue;
      const { tx, ty, anchor, elbow, end } = spot;
      return `<g class="c" fill="none" stroke="${t.purple}">` +
        `<path d="M${n(a[0])} ${n(a[1] + drop)}L${n(last)} ${n(edge(last) + drop)}" stroke-width="${4 * k}"/>` +
        `<path d="M${n(x)} ${n(y)}V${n(elbow)}H${n(end)}" stroke-width="${2 * k}"/></g><g class="c">` +
        text(tx, ty, number, { size: 42 * k, weight: 700, fill: t.purple, anchor }) +
        text(tx, ty + 30 * k, caption, { size: 22 * k, fill: t.text, anchor }) + "</g>";
    }
  }
  return "";
}

/** Return the projected centre of a day's top face. */
const topOf = (f, p, d, u, high) => {
  const [a, b] = p.at(d.week, d.weekday);
  return [a + u, b - high * f.height(d.count)];
};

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

/** Return a complete calendar picture for the chosen theme and size. */
export function hero(data, { theme, phone = false, at }) {
  beginPicture();
  beginFaces();
  const t = THEMES[theme], f = facts(data);
  const defs = `<defs><linearGradient id="glow" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${t.glow}" stop-opacity=".5"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></linearGradient></defs>`;
  const title = `${data.name}: ${fmt(f.total)} GitHub contributions in the last year, as a 3D calendar`;
  const desc = `Isometric contribution calendar, ${data.days[0][0]} to ${data.generated}. ${fmt(f.total - f.pub)} contributions are private. ${f.active.length} active days, best day ${fmt(f.best.count)} on ${day(f.best.date)}, longest streak ${f.longest.length} days, current streak ${f.current} days.`;
  let body, frames, w, h;

  if (!phone) {
    [w, h] = [1280, 1040];
    const u = 1212 / (f.weeks + 7), high = 240, k = 1;
    const p = plane({ x0: 33, y0: 845, u, days: f.days });
    const head = headline(data, f, t, { x: 50, y: 124, k, w: 392, room: 560 });
    body = head.out + drawPlane(f, t, p, high, k) + sweep(t, p, { k, id: "w" });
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
    busy.push([690, 716, 1246, 1000], [320, 925, 640, 990]);
    body += drawLabels(f, t, labels) + bracket(f.mostMerged, t, p, busy, k) +
      tiles(data, f, t, { x: 690, y: 722, w: 556, k, gap: 30 }) +
      text(330, 953, "1 column = 1 day, taller = more.", { size: 20, fill: t.dim }) + text(330, 980, "Under each month is its total.", { size: 20, fill: t.dim });
    frames = head.frames;
  } else {
    [w, h] = [720, 2060];
    const k = 1.25;
    const { high, planes, labels, record } = phoneLayout(f);
    const head = headline(data, f, t, { x: 28, y: 150, k, w: 664 });
    body = head.out + planes.map((p, i) => drawPlane(f, t, p, high, k) + sweep(t, p, { k, id: `w${i}` })).join("");
    if (record) body += callout(t, record);
    body += labels.map((v) => drawLabels(f, t, v)).join("") + tiles(data, f, t, { x: 28, y: 1720, w: 664, k: 1.2, gap: 28 });
    frames = head.frames;
  }
  return svg(w, h, title, desc, css(at, frames), defs + faceDefs() + (phone ? body : `<g transform="translate(0 24)">${body}</g>`));
}
