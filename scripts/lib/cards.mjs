/** The eight statistics cards and their desktop and phone layouts. */
import { CANDLES, MONTHS, P, STAR, TAN, THEMES } from "./theme.mjs";
import { beginPicture, css, wave } from "./animation.mjs";
import { beginFaces, box, compact, faceDefs, fmt, n, plural, text, svg } from "./svg.mjs";
import { facts } from "./facts.mjs";

/** Compare years and fit each total between adjacent bars, allowing for the bold final value. */
function yearCard(data, f, t, w, h) {
  const years = data.years.slice(-7);
  // a year that has just begun is not compared with a full one
  const now = years.at(-1).total >= (years.at(-2)?.total ?? 0) * 11 / 10 ? -1 : -2;
  const last = years.at(now), prev = years.at(now - 1);
  const max = Math.max(1, ...years.map((y) => y.total)), high = h - 170;
  const x1 = w - P - 38, step = (w - 2 * P - 66) / Math.max(1, years.length - 1);
  // bars standing under the words on the left stay below them
  const under = Math.max(0, ...years.filter((y, i) => x1 - (years.length - 1 - i) * step - 28 < 340).map((y) => y.total));
  // Keep the value baseline at least 30 units below the active-day line.
  const clearance = 188 + 30 + 62 + 28 * TAN * 2 + 12;
  const tall = Math.min(high, under ? ((h - clearance) * max) / under : high);
  let out = text(P, 44, "Contributions by year", { size: 22, weight: 600, fill: t.text });
  if (prev?.total && last.total > prev.total) {
    out += text(P - 7, 122, `×${(last.total / prev.total).toFixed(1)}`, { size: 76, weight: 800, fill: t.green });
    out += text(P, 158, `${last.year} against ${prev.year}`, { size: 21, fill: t.text });
    if (last.active >= prev.active) out += text(P, 188, `active days: ${prev.active} → ${last.active}`, { size: 21, fill: t.dim });
  }
  years.forEach((y, i) => {
    const x = x1 - (years.length - 1 - i) * step, now = i === years.length - 1;
    const bh = y.total ? Math.max(3, tall * (y.total / max)) : 0;
    const label = fmt(y.total);
    const size = n(Math.min(now ? 26 : 21, (step - 4) / (label.length * 0.6)));
    out += wave(0.6 + i * 0.25, box(x, h - 62, 28, bh, now ? t.levels[4] : y.total ? t.levels[Math.min(3, Math.round((y.total / max) * 6))] : t.tile, t) +
      text(x, h - 62 - bh - 28 * TAN * 2 - 12, label, { size, weight: now ? 700 : 400, fill: now ? t.green : t.text, anchor: "middle", cls: "f" }));
    out += text(x, h - 26, y.year, { size: 20, weight: now ? 700 : 400, fill: now ? t.text : t.dim, anchor: "middle" });
  });
  return out;
}

/** Draw the featured project with an illustrative candlestick chart. */
function projectCard(data, f, t, w, h) {
  const p = data.project;
  const px = P, py = 142, pw = w - 2 * P, ph = h - 142 - 116;
  let out = text(P, 44, "Where most of my code goes", { size: 22, weight: 600, fill: t.text });
  out += text(P - 1, 94, "MoonTerminal", { size: 42, weight: 800, fill: t.green }) + text(P, 124, "desktop trading terminal in Rust", { size: 21, fill: t.dim });
  out += `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="8" fill="${t.panel}" stroke="${t.border}"/>`;
  const step = (pw - 32) / CANDLES.length, s = (ph - 24) / 88, y = (v) => py + ph - 12 - (v - 20) * s;
  for (let i = 1; i < 4; i++) out += `<path d="M${px + 1} ${n(py + (ph * i) / 4)}h${n(pw - 2)}" stroke="${t.line}"/>`;
  CANDLES.forEach(([o, c, hi, lo], i) => {
    const cx = px + 16 + step * (i + 0.5), color = c >= o ? t.green : t.red;
    out += wave(1.4 + i * 0.12, `<g class="s"><path d="M${n(cx)} ${n(y(hi))}V${n(y(lo))}" stroke="${color}" stroke-width="2"/><rect x="${n(cx - step * 0.32)}" y="${n(y(Math.max(o, c)))}" width="${n(step * 0.64)}" height="${n(Math.max(2, Math.abs(c - o) * s))}" rx="1.5" fill="${color}"/></g>`);
  });
  out += text(P - 1, h - 54, p.downloads >= 1e6 ? compact(p.downloads) : fmt(p.downloads), { size: 38, weight: 700, fill: t.text }) + text(P, h - 24, "downloads", { size: 21, fill: t.dim });
  out += text(w - P, h - 54, p.version, { size: n(Math.min(30, 230 / (p.version.length * 0.6))), weight: 700, fill: t.text, anchor: "end" }) + text(w - P, h - 24, "latest version", { size: 21, fill: t.dim, anchor: "end" });
  return out;
}

/** Stack up to six languages and combine the remainder under Other. */
function langCard(data, f, t, w, h) {
  const known = data.langs.filter((l) => l.lang !== "Other").map((l) => ({
    ...l, color: /^#[a-f0-9]{6}$/i.test(l.color) ? l.color : "#8b949e",
  }));
  const rest = data.merged - known.slice(0, 6).reduce((a, l) => a + l.merged, 0);
  const langs = rest ? [...known.slice(0, 6), { lang: "Other", color: "#8b949e", merged: rest }] : known.slice(0, 6);
  const hw = 72, room = h - 90 - 40 - hw * TAN * 2, total = langs.reduce((a, l) => a + l.merged, 0), min = 12;
  const free = room - min * langs.length;
  let out = text(P, 44, "Merged PRs by main language", { size: 22, weight: 600, fill: t.text });
  const hs = langs.map((l) => min + free * (l.merged / total));
  const step = Math.min(80, (h - 130) / langs.length), y0 = 112;
  let y = h - 34;
  const parts = [];
  for (let i = langs.length - 1; i >= 0; i--) {
    parts.push(wave(1.4 + (langs.length - i) * 0.22, `<g class="f">${box(P + hw, y, hw, hs[i], langs[i].color, { shade: [0.82, 0.58] }, { moving: false })}</g>`));
    langs[i] = { ...langs[i], at: y - hw * TAN - hs[i] / 2 };
    y -= hs[i];
  }
  out += parts.join("");
  langs.forEach((l, i) => {
    const ly = y0 + i * step + 8;
    out += wave(1.4 + (langs.length - i) * 0.22, `<g class="f"><path d="M${n(P + 2 * hw + 4)} ${n(l.at)}L${n(P + 2 * hw + 26)} ${n(ly - 7)}h12" fill="none" stroke="${l.color}" stroke-width="2"/>${text(P + 2 * hw + 48, ly, l.lang, { size: n(Math.min(21, (w - 2 * P - 2 * hw - 60 - fmt(l.merged).length * 13) / (l.lang.length * 0.56))), weight: i ? 400 : 700, fill: t.text })}${text(w - P, ly, fmt(l.merged), { size: 21, weight: 700, fill: t.text, anchor: "end" })}</g>`);
  });
  return out;
}

/** Plot the opening hour of each merged request on a 24-hour dial. */
function clockCard(data, f, t, w, h) {
  const cx = w / 2, cy = h / 2 + 34, r0 = 74, r1 = Math.min(w / 2 - 56, h / 2 - 82), max = Math.max(1, ...data.hours), top = data.hours.indexOf(max);
  let out = text(P, 44, "When I open PRs", { size: 22, weight: 600, fill: t.text }) + text(P, 72, "merged ones, my local time", { size: 20, fill: t.dim });
  for (const r of [r1, (r0 + r1) / 2]) out += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="none" stroke="${t.line}" stroke-width="1.5"/>`;
  data.hours.forEach((c, i) => {
    const len = Math.max(4, (r1 - r0) * Math.sqrt(c / max));
    out += wave(2 + i * 0.09, `<g transform="translate(${n(cx)} ${n(cy)})rotate(${i * 15})"><rect class="s" x="-6" y="${n(-r0 - len)}" width="12" height="${n(len)}" rx="2.5" fill="${!c ? t.tile : i === top ? t.levels[4] : t.levels[Math.min(3, Math.floor((c / max) * 10))]}"/></g>`);
  });
  for (const [i, dx, dy] of [[0, 0, -r1 - 10], [6, r1 + 20, 7], [12, 0, r1 + 26], [18, -r1 - 20, 7]]) out += text(cx + dx, cy + dy, i, { size: 20, fill: t.dim, anchor: "middle" });
  if (top >= 0) out += text(cx, cy + 4, `${top}:00`, { size: 38, weight: 800, fill: t.green, anchor: "middle" }) + text(cx, cy + 32, plural(max, "PR"), { size: 21, fill: t.text, anchor: "middle" });
  return out;
}

/** Compare contributions across the seven days of the week. */
function weekdayCard(data, f, t, w, h) {
  const max = Math.max(1, ...f.weekdays.map((d) => d.total)), top = f.weekdays.findIndex((d) => d.total === max), step = (w - 2 * P) / 7, hw = step * 0.4;
  let out = text(P, 44, "By weekday", { size: 22, weight: 600, fill: t.text });
  if (f.total) out += text(P - 1, 96, f.weekdays[top].name, { size: 42, weight: 700, fill: t.green }) + text(P, 130, "is the busiest:", { size: 21, fill: t.text }) + text(P, 158, plural(max, "contribution"), { size: 21, fill: t.text });
  [1, 2, 3, 4, 5, 6, 0].forEach((i, k) => {
    const d = f.weekdays[i], x = P + step * (k + 0.5), bh = d.total ? Math.max(3, (h - 290) * (d.total / max)) : 0;
    out += wave(2.6 + k * 0.14, box(x, h - 62, hw, bh, !d.total ? t.tile : i === top ? t.levels[4] : t.levels[1 + Math.round((d.total / max) * 2)], t)) + text(x, h - 26, d.name.slice(0, 2), { size: 20, weight: i === top ? 700 : 400, fill: i === top ? t.text : t.dim, anchor: "middle" });
  });
  return out;
}

/** Label project rows with owners when short names collide. */
function reposCard(data, f, t, w, h) {
  const all = data.repos, name = (x) => x.repo.split("/")[1];
  const rows = (all.length > 8 ? all.slice(0, 7) : all).map((x) => ({ ...x, label: all.some((o) => o !== x && name(o) === name(x)) ? x.repo : name(x) }));
  if (all.length > 8) rows.push({ label: `${all.length - 7} more projects`, more: true, merged: all.slice(7).reduce((a, x) => a + x.merged, 0) });
  const step = (h - 100) / 8, narrow = w < 700;
  const nx = narrow ? 316 : 330, sx = w - P, cx = w - P - (narrow ? 72 : 92), room = cx - nx - 70, max = Math.max(1, ...rows.map((x) => x.merged));
  let out = text(P, 44, "Projects with my code", { size: 22, weight: 600, fill: t.text }) + text(cx, 44, "merged PRs", { size: 20, fill: t.dim, anchor: "end" }) + text(sx, 44, narrow ? "" : "stars", { size: 20, fill: t.dim, anchor: "end" });
  if (narrow) out += `<path d="${STAR}" transform="translate(${sx - 12} 37)" fill="${t.amber}"/>`;
  rows.forEach((r, i) => {
    const y = 82 + step * (i + 0.5);
    /** Fit a name into the project column. */
    const fit = (v) => n(Math.min(21, (nx - P - 12) / (v.length * 0.54)));
    const look = { weight: r.more ? 400 : 600, fill: r.more ? t.dim : t.text };
    if (fit(r.label) >= 15) out += text(P, y, r.label, { size: fit(r.label), ...look });
    else {
      const half = r.label.length / 2, dash = r.label.indexOf("-", half - 8), at = dash > 0 && dash < half + 8 ? dash + 1 : Math.ceil(half);
      const two = [r.label.slice(0, at), r.label.slice(at)], size = Math.min(17, ...two.map(fit));
      out += text(P, y - 11, two[0], { size, ...look }) + text(P, y + 8, two[1], { size, ...look });
    }
    out += wave(3.2 + i * 0.12, `<rect class="x" x="${nx}" y="${n(y - 17)}" width="${n(Math.max(3, room * Math.min(1, r.merged / max)))}" height="20" rx="3" fill="${t.purple}"/>`);
    out += text(cx, y, fmt(r.merged), { size: 21, weight: 700, fill: t.text, anchor: "end" }) + text(sx, y, r.more ? "" : compact(r.stars), { size: 21, fill: t.dim, anchor: "end" });
  });
  return out;
}

/** Represent merged requests with at most one hundred cubes. */
function mergedCard(data, f, t, w, h) {
  let unit = 1;
  for (let i = 0; data.merged / unit > 100; i++) unit *= i % 3 === 1 ? 2.5 : 2; // 1, 2, 5, 10, 20, 50...
  const cubes = Math.ceil(data.merged / unit), side = 5, hw = 28, ch = 28;
  let out = text(P, 44, "Merged pull requests", { size: 22, weight: 600, fill: t.text }) + text(P - 3, 122, fmt(data.merged), { size: 76, weight: 800, fill: t.purple });
  out += text(P, 156, `1 cube = ${plural(unit, "PR")}`, { size: 20, fill: t.dim });
  const cx = w - P - side * hw - 4, base = h - 74;
  for (let i = 0; i < cubes; i++) {
    const z = Math.floor(i / (side * side)), a = Math.floor((i % (side * side)) / side), b = i % side; // back to front
    const x = cx + (b - a) * hw, y = base - (2 * side - 2 - a - b) * hw * TAN - z * ch;
    out += wave(3.8 + Math.floor(i / 5) * 0.15, `<g class="f">${box(x, y, hw * 0.95, ch * 0.95 * Math.min(1, data.merged / unit - i), t.purple, t, { moving: false })}</g>`);
  }
  out += `<text x="${P}" y="${h - 26}" font-size="22" font-weight="700" fill="${t.green}">+${compact(data.additions)}<tspan dx="12" fill="${t.red}">−${compact(data.deletions)}</tspan><tspan dx="12" font-weight="400" fill="${t.dim}">lines of code</tspan></text>`;
  return out;
}

/** Plot two weeks on phones and thirty days on larger screens. */
function recentCard(data, f, t, w, h) {
  const days = f.days.slice(w < 700 ? -14 : -30), total = days.reduce((a, d) => a + d.count, 0), max = Math.max(1, ...days.map((d) => d.count));
  const narrow = w < 700, x0 = narrow ? P : 320, step = (w - P - x0) / days.length, hw = Math.min(15, step * 0.42), top = days.findIndex((d) => d.count === max);
  const high = narrow ? h - 326 : h - 142;
  let out = text(P, 44, `Last ${days.length} days`, { size: 22, weight: 600, fill: t.text }) + text(P - 3, 122, fmt(total), { size: 76, weight: 800, fill: t.green }) + text(P, 158, "contributions", { size: 21, fill: t.text }) + text(P, 188, `${fmt(Math.round(total / days.length))} a day on average`, { size: 21, fill: t.dim });
  days.forEach((d, i) => {
    const x = x0 + step * (i + 0.5), bh = d.count ? Math.max(3, high * (d.count / max)) : 0, hit = i === top;
    out += wave(4.6 + i * 0.06, box(x, h - 78, hw, bh, d.count ? (hit ? t.levels[4] : t.levels[Math.min(3, f.level(d.count))]) : t.tile, t) + (hit ? text(x, h - 78 - bh - hw * TAN * 2 - 10, fmt(d.count), { size: 21, weight: 700, fill: t.green, anchor: "middle", cls: "f" }) : ""));
    out += text(x, h - 50, +d.date.slice(8), { size: 20, weight: i === days.length - 1 ? 700 : 400, fill: i === days.length - 1 ? t.text : t.dim, anchor: "middle" });
    if (d.date.endsWith("-01") || (!i && !days.slice(1, 3).some((o) => o.date.endsWith("-01")))) out += text(x, h - 26, MONTHS[+d.date.slice(5, 7) - 1].slice(0, 3), { size: 20, weight: 600, fill: t.text, anchor: "middle" });
  });
  return out;
}

/** Return the complete card grid for one viewport and theme. */
export function stats(data, { theme, phone = false, at }) {
  beginPicture();
  beginFaces();
  const t = THEMES[theme], f = facts(data);
  const wide = [
    [yearCard, 0, 0, 760, 420], [projectCard, 782, 0, 498, 420],
    [langCard, 0, 442, 440, 450], [clockCard, 462, 442, 430, 450], [weekdayCard, 914, 442, 366, 450],
    [reposCard, 0, 914, 800, 470], [mergedCard, 822, 914, 458, 470],
    [recentCard, 0, 1406, 1280, 342],
  ];
  const heights = [420, 440, 440, 480, 440, 470, 440, 572];
  let y = 0;
  const cards = phone ? wide.map(([fn], i) => { const c = [fn, 0, y, 576, heights[i]]; y += heights[i] + 18; return c; }) : wide;
  const k = phone ? 1.25 : 1, W = phone ? 720 : 1280, H = Math.ceil((phone ? y - 18 : 1748) * k);
  const body = cards.map(([fn, x, cy, w, h], i) => `<g transform="translate(${n(x * k)} ${n(cy * k)})${k !== 1 ? `scale(${k})` : ""}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="10" fill="none" stroke="${t.border}" stroke-width="1.5"/>${`<rect class="q" style="--d:${n(i * 1.1 + 0.4)}s" opacity="0" x="1" y="1" width="${w - 2}" height="${h - 2}" rx="10" fill="none" stroke="${t.green}" stroke-width="2"/>`}${fn(data, f, t, w, h)}</g>`).join("\n");
  const desc = `Contributions by year: ${data.years.map((v) => `${v.year} ${fmt(v.total)}`).join(", ")}. Merged pull requests by the main language of the repository: ${data.langs.map((l) => `${l.lang} ${l.merged}`).join(", ")}. ${fmt(data.merged)} pull requests merged into ${data.repos.length} projects. MoonTerminal: ${fmt(data.project.downloads)} downloads.`;
  return svg(W, H, `${data.name}: my work in numbers`, desc, css(at), faceDefs() + body);
}
