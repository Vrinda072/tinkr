// Registry for apps/bot: builds the checker array and runs verify.
// A new kind of check is a new file plus one array entry (R7.3).

import { verify } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { stateChecker } from "./checkers/state.js";

export const botCheckers = [stateChecker];

export function runBotChecks(claims: Claim[]): Promise<Result[]> {
  return verify(claims, botCheckers);
}
