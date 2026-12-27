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

/** Follow card translations and ignore transient month and counter frames at second 16. */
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
}
