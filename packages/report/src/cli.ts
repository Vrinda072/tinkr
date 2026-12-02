// npm run report -w @tinkr/report  (from the repo root)
// Reads .tinkr/results-*.json, writes .tinkr/report.html, prints its path.
// Flags: --demo  --project=<name>  --url=<app url>

import { readdir, writeFile } from "node:fs/promises";
import { readResults } from "@tinkr/verifier";
import { renderReport } from "./render.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const names = (await readdir(".tinkr")).filter((n) => /^results-.+\.json$/.test(n)).sort();
  if (names.length === 0) {
    console.error("No .tinkr/results-*.json found. Run the checks first.");
    process.exit(1);
  }
  const files = await Promise.all(names.map((n) => readResults(`.tinkr/${n}`)));
  const html = renderReport(files, { project: flag("project"), appUrl: flag("url"), demo: args.includes("--demo") });
  await writeFile(".tinkr/report.html", html, "utf-8");
  console.log(".tinkr/report.html");
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
