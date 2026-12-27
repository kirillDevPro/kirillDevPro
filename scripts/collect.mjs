/** Refresh the snapshot after all pages succeed. Use a separate output path for local checks. */
import { writeFileSync } from "node:fs";
import { collect, graphql } from "./lib/github.mjs";

const data = await collect(graphql(process.env.GITHUB_TOKEN));
const output = process.argv[2] ?? new URL("../data/profile.json", import.meta.url);
writeFileSync(output, JSON.stringify(data, null, 2) + "\n");
