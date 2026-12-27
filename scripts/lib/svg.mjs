/** SVG text, number formatting and isometric drawing primitives. */
import { MONTHS, TAN, LEVELS } from "./theme.mjs";

/** Round coordinates to hundredths of an SVG unit. */
export const n = (v) => +v.toFixed(2);
/** Format a count with grouped digits. */
export const fmt = (v) => v.toLocaleString("en-US");
/** Shorten large counts to fit a card. */
export const compact = (v) => (v >= 1e7 ? `${Math.round(v / 1e6)}M` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${Math.round(v / 1e3)}K` : fmt(v));
/** Encode text and attribute values for XML. */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Scale the RGB channels of a face colour by the shade factor. */
export const mix = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
/** Attach a singular or plural unit to a count. */
export const plural = (v, word) => `${fmt(v)} ${word}${v === 1 ? "" : "s"}`;
/** Format an ISO date for day callouts. */
export const day = (iso) => `${MONTHS[+iso.slice(5, 7) - 1].slice(0, 3)} ${+iso.slice(8)}`;
/** Select a colour level for a daily count. */
export const level = (c) => LEVELS.filter((x) => c >= x).length;

/** Draw an escaped label at a baseline with optional alignment and animation. */
export function text(x, y, s, { size = 20, fill, weight = 400, anchor, cls, style } = {}) {
  return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}"${weight !== 400 ? ` font-weight="${weight}"` : ""}${anchor ? ` text-anchor="${anchor}"` : ""}${cls ? ` class="${cls}"` : ""}${style ? ` style="${style}"` : ""}>${esc(s)}</text>`;
}

/** A standing box; (x, y) is the nearest corner of its base, hw the half width. */
export function box(x, y, hw, h, color, t, { moving = true } = {}) {
  const hd = hw * TAN;
  const [l, r] = t.shade.map((k) => mix(color, k));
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
