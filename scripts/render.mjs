/** Generate all theme and viewport variants from the same snapshot. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hero } from "./lib/hero.mjs";
import { stats } from "./lib/cards.mjs";

const data = JSON.parse(readFileSync(new URL("../data/profile.json", import.meta.url), "utf8"));
const assets = new URL("../assets/", import.meta.url);
mkdirSync(assets, { recursive: true });
for (const theme of ["dark", "light"]) {
  for (const phone of [false, true]) {
    for (const draw of [hero, stats]) {
      const file = `${draw.name}${phone ? "-phone" : ""}-${theme}.svg`;
      writeFileSync(new URL(file, assets), draw(data, { theme, phone }));
    }
  }
}
