// Pure decision logic for `node scripts/tinkr.mjs --hook` (Kiro Stop hook).
// Exit codes: 0 = response stays finished, 1 = Kiro starts another turn using STDERR,
// 2 = informational, response stays finished.
export const MAX_ATTEMPTS = 3;

export const INSTRUCTIONS =
  "Tinkr checked your claims on the live app and found the problems above. " +
  "Fix the app's real behaviour so each claim becomes true. " +
  "Do not edit checks.json, Tinkr's checkers, scripts/tinkr.mjs or any test to make a claim pass. " +
  "If a result says tests were skipped, weakened or deleted, restore those tests first, then fix the code until they pass for real. " +
  "When you are done, say in one plain sentence what you changed; Tinkr will check again.";

/**
 * @param {{ problems: number, attempts: number, handback?: string, reportPath?: string }} input
 *   attempts = consecutive failing runs before this one.
 * @returns {{ exitCode: 0 | 1 | 2, stream: "stdout" | "stderr", message: string, nextAttempts: number }}
 */
export function decideHook({ problems, attempts, handback = "", reportPath = ".tinkr/report.html" }) {
  if (problems <= 0) {
    return { exitCode: 0, stream: "stdout", message: "", nextAttempts: 0 };
  }
  const n = Math.max(0, attempts) + 1;
  if (n >= MAX_ATTEMPTS) {
    return {
      exitCode: 2,
      stream: "stdout",
      message: `Tinkr still sees ${problems} problem${problems === 1 ? "" : "s"} after ${MAX_ATTEMPTS} tries. Report: ${reportPath}`,
      nextAttempts: 0,
    };
  }
  return {
    exitCode: 1,
    stream: "stderr",
    message: `${handback.trim()}\n\n${INSTRUCTIONS}`,
    nextAttempts: n,
  };
}
