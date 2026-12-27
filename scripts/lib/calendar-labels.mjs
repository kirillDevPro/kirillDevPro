/** Position month totals, day callouts and the merge bracket around the calendar. */
import { TAN } from "./theme.mjs";
import { fmt, n, text } from "./svg.mjs";

/** Reserve two rows per month, dropping a short partial month if it clashes. */
export function monthLabels(f, p, { size, k, right }) {
  const labels = f.months.filter((m) => p.days.some((d) => d.date.startsWith(m.key))).map((m) => {
    const air = size * 0.15, wn = m.short.length * size * 0.62, wt = fmt(m.total).length * size * 0.58;
    const [px, py] = p.at(Math.min((m.week + m.last + 1) / 2, p.to - 1), 7);
    const x = Math.min(px + 14 * k, right - Math.max(wn, wt) / 2), y = py + 34 * k, y2 = y + size * 1.15;
    return { m, x, y, y2, boxes: [[wn, y], [wt, y2]].map(([v, b]) => [x - v / 2 - air, b - size * 0.75, x + v / 2 + air, b + 2]) };
  });
  // Prefer more visible days, then the later month on a tie.
  const clash = (a, b) => a.boxes.some((q) => b.boxes.some((v) => hits(q, v)));
  const kept = labels.filter((a, i) => !labels.some((b, j) =>
    (b.m.days > a.m.days || (b.m.days === a.m.days && j > i)) && clash(a, b)));
  return { kept, size, boxes: kept.flatMap(v => v.boxes) };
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
export function place(f, p, d, { u, high, k, big, small, width, minY, busy, must }) {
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

/** Return the desktop merge bracket SVG, or an empty string if no month wins or no route fits. */
export function bracket(m, t, p, { busy, tileBox, guideBox, k }) {
  if (!m) return "";
  // Rounded and sloping initials leave the upper left corner clear. A straight stem
  // (especially in May and Nov) needs extra space between the ink and the diagonal.
  const offset = /^[AOS]/.test(m.short) ? 13 : 10;
  const [a, b] = [p.at(m.week + 0.3, 7), p.at(m.last + 0.7, 7)].map(([x, y]) => [x + 5 * k, y + offset * k]);
  const number = fmt(m.merged), caption = `${m.merged === 1 ? "PR" : "PRs"} merged in ${m.full}`;
  const numberWidth = [...number].reduce((em, c) => em + (c === "," ? 0.3 : 0.61), 0) * 42 * k;
  // The collision check adds padding separately, so estimate only the text advance here.
  const captionWidth = [...caption].reduce((em, c) => {
    if (" il".includes(c)) return em + 0.26;
    if ("MWmw".includes(c)) return em + 0.85;
    return em + (/[A-Z]/.test(c) ? 0.64 : 0.55);
  }, 0) * 22 * k;
  /** Project the bracket's slope at a horizontal coordinate. */
  const edge = x => a[1] - (x - a[0]) * TAN;
  const obstacles = [...busy, tileBox, guideBox];
  /** Test a caption or leader rectangle against all reserved regions. */
  const clear = box => !obstacles.some(v => hits(box, v));
  const [tileLeft, tileTop, tileRight] = tileBox;
  const [, guideTop] = guideBox;
  const gutter = tileLeft - 14 * k;

  /** Find the first clear pair of baselines and elbow for a vertical stem at (x, y). */
  function placeWords(x, y) {
    const minLeg = 5 * k;
    // Prefer the approved short right leg, then align to the tiles or turn back to the left.
    const positions = [
      [x + 62 * k], [tileRight, "end"], [x - 32 * k, "end"], [x + 28 * k],
      [x - 18 * k, "end"], [gutter - 280 * k], [x + 102 * k], [gutter, "end"],
      // Wide totals can leave room only for a minimum leg and an equal gap before the count.
      [x - 2 * minLeg, "end", minLeg],
    ];
    for (const [tx, anchor, gap = 12 * k] of positions) {
      const left = anchor ? tx - numberWidth : tx;
      const start = anchor ? tx - captionWidth : tx;
      if (Math.max(left + numberWidth, start + captionWidth) > 1270 || Math.min(left, start) < 10) continue;
      const end = tx < x ? left + numberWidth + gap : left - gap;
      const leg = tx < x ? x - end : end - x;
      // As a last resort, allow a longer leg above the guide to reach a narrow count.
      if (leg < minLeg || (tx !== gutter && leg > 220 * k)) continue;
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
  for (const [l, , r] of obstacles) stems.push(l - 3 * k, r + 3 * k);
  // A year suffix or wide totals can block every gap. Underline the month below its
  // labels in that case, keeping the stroke parallel to the same section of the rim.
  for (const drop of [0, 84 * k]) {
    for (const x of stems) {
      if (x < a[0] || x > b[0] + p.u * 0.3) continue;
      const last = Math.max(x, b[0]), y = edge(x) + drop;
      if (obstacles.some(([l, top, r, bottom]) =>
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
