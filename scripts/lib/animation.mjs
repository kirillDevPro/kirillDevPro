/** Emit only the keyframes used by a single synchronous drawing. */
import { FALL, LOOP, STEP } from "./theme.mjs";

const used = new Map();

/** Start a fresh set of wave classes for a new picture. */
export function beginPicture() {
  used.clear();
}

/** Everything of class s, t, f or x inside appears at `delay` and leaves at FALL. */
export function wave(delay, body) {
  const id = Math.round(delay * 100);
  if (!used.has(id)) used.set(id, new Set());
  for (const c of "stfx") if (body.includes(`class="${c}"`)) used.get(id).add(c);
  return `<g class="w${id}">${body}</g>`;
}

const HIDDEN = { s: "transform:scaleY(0)", t: "transform:translateY(var(--h))", f: "opacity:0", x: "transform:scaleX(0)" };

/** Generate entrance and exit rules for the classes recorded by wave. */
function waveCss() {
  let out = "";
  for (const [id, classes] of used) for (const c of classes) {
    const shown = c === "f" ? "opacity:1" : "transform:none";
    out += `.w${id} .${c}{animation-name:${c}${id}}@keyframes ${c}${id}{0%,${pct(id / 100)}%{${HIDDEN[c]};animation-timing-function:cubic-bezier(.16,1,.3,1)}${pct(id / 100 + 1.1)}%,${pct(FALL)}%{${shown};animation-timing-function:cubic-bezier(.7,0,.84,0)}${pct(FALL + 0.9)}%,100%{${HIDDEN[c]}}}\n`;
  }
  return out;
}

/** Convert a time in seconds to a keyframe percentage. */
export const pct = (sec) => +((sec / LOOP) * 100).toFixed(5);

/** Return picture styles, optionally paused at the requested second. */
export function css(at, extra = "") {
  return `<style>text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums}
svg{--at:${at ?? 0}s}
.s,.t,.f,.x{animation:${LOOP}s linear infinite both;animation-delay:calc(0s - var(--at))}
.k,.q{animation:${LOOP}s linear infinite both;animation-delay:calc(var(--d,0s) - var(--at))}
.s{transform-box:fill-box;transform-origin:50% 100%}.x{transform-box:fill-box;transform-origin:0 50%}
.k{opacity:0;animation-name:k;animation-timing-function:step-end;animation-fill-mode:none}
.q{animation-name:q}
${waveCss()}@keyframes k{0%{opacity:1}${pct(STEP)}%,100%{opacity:0}}
.in{animation:in ${LOOP}s linear infinite both;animation-delay:calc(0s - var(--at))}@keyframes in{0%{opacity:0}${pct(0.35)}%,${pct(LOOP - 0.35)}%{opacity:1}100%{opacity:0}}
@keyframes q{0%{opacity:0}2%,9%{opacity:1}12%,100%{opacity:0}}
${extra}${at != null ? "*{animation-play-state:paused!important}" : ""}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`;
}
