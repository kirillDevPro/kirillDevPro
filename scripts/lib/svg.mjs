/** SVG text, number formatting and isometric drawing primitives. */
import { MONTHS, TAN } from "./theme.mjs";

/** Round coordinates to hundredths of an SVG unit. */
export const n = (v) => +v.toFixed(2);
/** Format a count with grouped digits. */
export const fmt = (v) => v.toLocaleString("en-US");
/** Shorten large counts, switching to millions when the rounded thousands reach 1,000. */
export function compact(v) {
  if (v >= 1e7) return `${Math.round(v / 1e6)}M`;
  const thousands = Math.round(v / 1e3);
  if (thousands >= 1000) return `${(v / 1e6).toFixed(2)}M`;
  return v >= 1e4 ? `${thousands}K` : fmt(v);
}
/** Encode text and attribute values for XML. */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Scale the RGB channels of a face colour by the shade factor. */
export const mix = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
/** Attach a singular or plural unit to a count. */
export const plural = (v, word) => `${fmt(v)} ${word}${v === 1 ? "" : "s"}`;
/** Format an ISO date for day callouts. */
export const day = (iso) => `${MONTHS[+iso.slice(5, 7) - 1].slice(0, 3)} ${+iso.slice(8)}`;

const lit = new Map();
/** Start a fresh set of face gradients for a new picture. */
export const beginFaces = () => lit.clear();
/** Return a reference to the vertical gradient of one side face, light at the top. */
function face(top, bottom) {
  const key = top + bottom;
  if (!lit.has(key)) lit.set(key, { id: `g${lit.size}`, top, bottom });
  return `url(#${lit.get(key).id})`;
}
/** Define the gradients used by the boxes drawn so far. */
export const faceDefs = () => `<defs>${[...lit.values()].map((g) => `<linearGradient id="${g.id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${g.top}"/><stop offset="1" stop-color="${g.bottom}"/></linearGradient>`).join("")}</defs>`;

/** Draw an escaped label at a baseline with optional alignment and animation. */
export function text(x, y, s, { size = 20, fill, weight = 400, anchor, cls, style } = {}) {
  return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}"${weight !== 400 ? ` font-weight="${weight}"` : ""}${anchor ? ` text-anchor="${anchor}"` : ""}${cls ? ` class="${cls}"` : ""}${style ? ` style="${style}"` : ""}>${esc(s)}</text>`;
}

/** Draw a box from its nearest base corner, with lit moving sides or flat static shades. */
export function box(x, y, hw, h, color, t, { moving = true, faces } = {}) {
  const hd = hw * TAN;
  const [l, r] = moving
    ? (faces ?? t.faces.map(side => side.map(k => mix(color, k)))).map(([top, bottom]) => face(top, bottom))
    : t.shade.map(k => mix(color, k));
  const s = moving ? ' class="s"' : "";
  const top = `<path d="M${n(x)} ${n(y - h)}l${n(-hw)} ${n(-hd)} ${n(hw)} ${n(-hd)} ${n(hw)} ${n(hd)}z" fill="${color}"${moving ? ` class="t" style="--h:${n(h)}px"` : ""}/>`;
  if (h < 0.5) return top;
  return `<g transform="translate(${n(x - hw)} ${n(y - hd)})skewY(30)"><rect y="${n(-h)}" width="${n(hw)}" height="${n(h)}" fill="${l}"${s}/></g>` +
    `<g transform="translate(${n(x)} ${n(y)})skewY(-30)"><rect y="${n(-h)}" width="${n(hw)}" height="${n(h)}" fill="${r}"${s}/></g>${top}`;
}

/** Wrap the style and drawing with accessible title and description. */
export function svg(w, h, title, desc, style, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t d">\n<title id="t">${esc(title)}</title>\n<desc id="d">${esc(desc)}</desc>\n${style}\n${body}\n</svg>\n`;
}
