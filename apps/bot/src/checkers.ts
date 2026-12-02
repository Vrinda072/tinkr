// Registry for apps/bot: builds the checker array and runs verify.
// A new kind of check is a new file plus one array entry (R7.3).

import { verify } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { actionChecker } from "./checkers/action.js";
import { stateChecker } from "./checkers/state.js";
import { valueChecker } from "./checkers/value.js";

export const botCheckers = [stateChecker, actionChecker, valueChecker];

export function runBotChecks(claims: Claim[]): Promise<Result[]> {
  return verify(claims, botCheckers);
}
