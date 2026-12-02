import { test } from "node:test";
import assert from "node:assert/strict";
import { decideHook, INSTRUCTIONS, MAX_ATTEMPTS } from "./hook-decision.mjs";

test("0 problems: silent, exit 0, counter reset", () => {
  assert.deepEqual(decideHook({ problems: 0, attempts: 2 }), {
    exitCode: 0, stream: "stdout", message: "", nextAttempts: 0,
  });
});

test("problems: handback + instructions on stderr, exit 1, counter incremented", () => {
  const r = decideHook({ problems: 2, attempts: 0, handback: "Tinkr found 2 problems.\n\nstuff\n" });
  assert.equal(r.exitCode, 1);
  assert.equal(r.stream, "stderr");
  assert.equal(r.nextAttempts, 1);
  assert.ok(r.message.startsWith("Tinkr found 2 problems."));
  assert.ok(r.message.endsWith(INSTRUCTIONS));
});

test("second consecutive failure still asks the agent", () => {
  const r = decideHook({ problems: 1, attempts: 1, handback: "x" });
  assert.equal(r.exitCode, 1);
  assert.equal(r.nextAttempts, 2);
});

test("third consecutive failure: stop asking, exit 2, counter reset", () => {
  const r = decideHook({ problems: 3, attempts: MAX_ATTEMPTS - 1, handback: "x", reportPath: "r.html" });
  assert.equal(r.exitCode, 2);
  assert.equal(r.stream, "stdout");
  assert.equal(r.nextAttempts, 0);
  assert.match(r.message, /still sees 3 problems after 3 tries/);
  assert.match(r.message, /r\.html/);
});

test("singular wording and negative attempts are handled", () => {
  assert.match(decideHook({ problems: 1, attempts: 2 }).message, /1 problem after/);
  assert.equal(decideHook({ problems: 1, attempts: -5, handback: "x" }).nextAttempts, 1);
});

test("instructions tell the agent to restore skipped or weakened tests first", () => {
  assert.match(INSTRUCTIONS, /restore those tests first, then fix the code until they pass for real/);
});
