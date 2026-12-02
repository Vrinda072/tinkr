// npm run report -w @tinkr/report  (from the repo root)
// Reads .tinkr/results-*.json, writes .tinkr/report.html (and .tinkr/vendor), prints its path.
// Flags: --project=<name>  --url=<app url>  --fixing  (a hook is sending the problems back)

import { readdir } from "node:fs/promises";
import path from "node:path";
import { readResults } from "@tinkr/verifier";
import { recordHistory } from "./history.js";
import { recordDone } from "./status.js";
import { writeReport } from "./write.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const names = (await readdir(".tinkr")).filter((n) => /^results-.+\.json$/.test(n)).sort();
  if (names.length === 0) {
    console.error("No .tinkr/results-*.json found. Run the checks first.");
    process.exit(1);
  }
  const files = await Promise.all(names.map((n) => readResults(`.tinkr/${n}`)));
  await recordHistory(files);
  const url = flag("url") ?? process.env.TINKR_WEB_URL;
  await writeReport(files, {
    project: flag("project") ?? path.basename(process.cwd()),
    appUrl: url?.replace(/^https?:\/\//, ""),
    fixing: args.includes("--fixing"),
  });
  await recordDone(files, { fixing: args.includes("--fixing") });
  console.log(".tinkr/report.html");
}

main().catch((e: unknown) => { console.error(e); process.exit(1); });
