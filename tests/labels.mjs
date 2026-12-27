/** Estimate ink rectangles from the generated SVG at its settled frame without a browser. */
import assert from "node:assert/strict";

/** Approximate the proportional font in ems, with tabular digits and narrow punctuation. */
function width(label) {
  let em = 0;
  for (const c of label) {
    if (" il.,:!|’".includes(c)) em += 0.26;
    else if ("MWmw".includes(c)) em += 0.85;
    else if (/[A-Z]/.test(c)) em += 0.64;
    else em += 0.55;
  }
  return em;
}

/** Check settled text for collisions and return its estimated screen rectangles. */
export function checkLabels(svg) {
  const groups = [{ x: 0, y: 0, scale: 1 }];
  const boxes = [];
  for (const [tag, label] of svg.matchAll(/<g\b[^>]*>|<\/g>|<text [^>]+>(.*?)<\/text>/g)) {
    const parent = groups.at(-1);
    if (tag === "</g>") {
      groups.pop();
      continue;
    }
    const hidden = parent.hidden || /class="(?:k|m\d+)"/.test(tag);
    if (tag.startsWith("<g")) {
      const [, x, y, scale] = tag.match(/translate\(([-.\d]+) ([-.\d]+)\)(?:scale\(([.\d]+)\))?/) ?? [];
      groups.push({
        x: parent.x + Number(x ?? 0) * parent.scale,
        y: parent.y + Number(y ?? 0) * parent.scale,
        scale: parent.scale * Number(scale ?? 1), hidden,
      });
      continue;
    }
    if (hidden || !label) continue;
    const [, x, y, size] = tag.match(/x="([-.\d]+)" y="([-.\d]+)" font-size="([.\d]+)"/);
    const value = label.replace(/<[^>]+>/g, " ");
    const em = size * parent.scale, w = width(value) * em;
    const anchor = tag.includes('anchor="middle"') ? 0.5 : tag.includes('anchor="end"') ? 1 : 0;
    const left = parent.x + x * parent.scale - w * anchor;
    const baseline = parent.y + y * parent.scale;
    const top = baseline - 0.72 * em;
    const bottom = baseline + (/[gjpqy]/.test(value) ? 0.2 : 0.02) * em;
    for (const other of boxes) {
      if (other.right > left && other.left < left + w && other.bottom > top && other.top < bottom) {
        assert.fail(value + " overlaps " + other.value);
      }
    }
    boxes.push({ left, right: left + w, top, bottom, value });
  }
  assert.equal(groups.length, 1);
  assert.ok(boxes.length >= 10, "missing visible labels");
  return boxes;
}

/** Verify the drawn leader, its caption and the diagonal against the actual calendar front. */
export function checkBracket(svg, month, count) {
  const paths = svg.match(/<g class="c" fill="none" stroke="[^"]+"><path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)" [^>]+><path d="M([\d.]+) ([\d.]+)V([\d.]+)H([\d.]+)"/);
  assert.ok(paths, "missing bracket for " + month.full);
  const [a, b, c, d, x, y, elbow, end] = paths.slice(1).map(Number);
  assert.ok(a <= x && x <= c && elbow > y && Math.abs(end - x) > 2);
  assert.ok(Math.abs(y - (b + (d - b) * (x - a) / (c - a))) < 0.1);
  const [, left, base, right, far] = svg.match(/<path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L/).map(Number);
  const floor = px => base + (far - base) * (px - left) / (right - left) + 8;
  const diagonal = px => b + (d - b) * (px - a) / (c - a);
  const week = (left - 33) / 7; // seven weekdays from the back corner to the front
  assert.ok(a >= left + month.week * week - 1 && c <= left + (month.last + 1) * week + 10);
  assert.ok(b > floor(a) + 2 && d > floor(c) + 2);
  assert.ok(elbow > floor(Math.min(x, end)) + 1);
  const boxes = checkLabels(svg);
  const caption = boxes.findIndex(v => v.value === "PRs merged in " + month.full);
  assert.ok(caption > 0);
  assert.equal(boxes[caption - 1].value, count.toLocaleString("en-US"));
  // The hero group translates the paths and tiles down by 24 units.
  const tiles = { left: 690, top: 722, right: 1246, bottom: 1000 };
  for (const label of boxes.slice(caption - 1, caption + 1)) {
    assert.ok(label.left >= 0 && label.right <= 1280 && label.bottom < 1040);
    assert.ok(label.top - 24 > floor(label.left));
    assert.ok(label.right < tiles.left || label.bottom - 24 < tiles.top);
  }
  for (const rect of [...boxes, { ...tiles, top: tiles.top + 24, bottom: tiles.bottom + 24 }]) {
    const { left: l, right: r, value } = rect, top = rect.top - 24, bottom = rect.bottom - 24;
    // At the cap line the curved or sloped initials occupy less than the full advance width.
    const inkLeft = l + (/^[AOS]/.test(value) ? 2 : 0);
    assert.ok(c < inkLeft || a > r || diagonal(Math.max(inkLeft, a)) + 2 < top || diagonal(Math.min(r, c)) - 2 > bottom,
      "bracket hits " + value);
    assert.ok(x + 1 < l || x - 1 > r || y > bottom || elbow < top, "vertical leader hits " + value);
    assert.ok(Math.max(end, x) < l || Math.min(end, x) > r || elbow + 1 < top || elbow - 1 > bottom,
      "horizontal leader hits " + value);
  }
}
