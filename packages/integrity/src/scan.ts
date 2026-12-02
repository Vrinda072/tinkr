// scanTestDiff: did the agent make the test suite pass instead of making it work?
// Pure: takes before/after contents, returns tamper items. No git, no file system, no clock.

import { assertionCount, testNames } from "./counts.js";
import { skipItems } from "./skips.js";
import { stripComments } from "./strip.js";
import { isTestFile } from "./test-file.js";
import type { FileChange, TamperItem } from "./types.js";
import { weakenedItems } from "./weakened.js";

function scanFile(change: FileChange): TamperItem[] {
  const file = change.path;
  if (change.after === null) {
    return change.before === null
      ? []
      : [{ kind: "tamper", file, change: "test file deleted", detail: `${file} was deleted` }];
  }
  const before = stripComments(change.before ?? "", file);
  const after = stripComments(change.after, file);
  const items: TamperItem[] = [...skipItems(file, before, after), ...weakenedItems(file, before, after)];

  const namesAfter = testNames(after);
  let deleted = 0;
  for (const [name, n] of testNames(before)) {
    const gone = n - (namesAfter.get(name) ?? 0);
    for (let k = 0; k < gone; k++) {
      deleted++;
      items.push({ kind: "tamper", file, change: "test deleted", detail: `"${name}" is gone` });
    }
  }

  // A deleted test takes its assertions with it, so report the drop only when no test was deleted.
  const b = assertionCount(before);
  const a = assertionCount(after);
  if (deleted === 0 && a < b) {
    items.push({ kind: "tamper", file, change: "assertions removed", detail: `assertions dropped from ${b} to ${a}` });
  }
  return items;
}

export function scanTestDiff(files: readonly FileChange[]): TamperItem[] {
  return files.filter((f) => isTestFile(f.path)).flatMap(scanFile);
}
