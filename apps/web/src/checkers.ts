// Registry for apps/web: builds the checker array and runs verify.
// A new kind of check is a new file plus one array entry (R7.3).

import { verify } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { grandmaChecker } from "./checkers/grandma.js";
import { inspectorChecker } from "./checkers/inspector.js";

export const webCheckers = [grandmaChecker, inspectorChecker];

export function runWebChecks(claims: Claim[]): Promise<Result[]> {
  return verify(claims, webCheckers, { timeoutMs: 75000 });
}
