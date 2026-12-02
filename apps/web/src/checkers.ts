// Registry for apps/web: builds the checker array and runs verify.
// A new kind of check is a new file plus one array entry (R7.3).

import { verify } from "@tinkr/verifier";
import type { Claim, EvidenceItem, Result } from "@tinkr/verifier";
import { FALLBACK_PORTS, NOT_RUNNING, probeUrl, resolveAppUrl } from "./checkers/app-url.js";
import type { Probe } from "./checkers/app-url.js";
import { builtinChecker } from "./checkers/builtin.js";
import { grandmaChecker } from "./checkers/grandma.js";
import { inspectorChecker } from "./checkers/inspector.js";

export const webCheckers = [grandmaChecker, builtinChecker, inspectorChecker];

const BROWSER_TYPES = new Set(["FEATURE", "APP_LOADS", "FIND_AND_TRY", "CHANGED_PAGES"]);
// A browser claim may walk the whole site (up to 60 seconds), so it gets more time than one page.
const TIMEOUT_MS = 100_000;
export const isBrowserClaim = (c: Claim): boolean => BROWSER_TYPES.has(String((c.check as { type?: unknown } | null)?.type));

export interface RunOptions {
  /** For tests: how to tell whether an address answers, and which ports to try. */
  probe?: Probe;
  ports?: readonly number[];
}

/**
 * Finds the running app first. If the configured address doesn't answer, the usual dev ports are tried; if none
 * does, every browser claim is COULDNT_CHECK with one plain reason and no browser is started.
 */
export async function runWebChecks(claims: Claim[], opts: RunOptions = {}): Promise<Result[]> {
  const browser = claims.filter(isBrowserClaim);
  if (browser.length === 0) return verify(claims, webCheckers, { timeoutMs: TIMEOUT_MS });

  const configured = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
  const found = await resolveAppUrl(configured, opts.probe ?? probeUrl, opts.ports ?? FALLBACK_PORTS);
  const log = (text: string): EvidenceItem => ({ kind: "log", text });

  if (found.url === null) {
    const stopped = new Map(browser.map((c): [string, Result] => [c.id, {
      claimId: c.id, verdict: "COULDNT_CHECK", reason: NOT_RUNNING, checker: "grandma",
      evidence: [log(`I tried ${found.tried.join(", ")} and nothing answered.`)],
    }]));
    const rest = await verify(claims.filter((c) => !stopped.has(c.id)), webCheckers, { timeoutMs: TIMEOUT_MS });
    const byId = new Map(rest.map((r) => [r.claimId, r]));
    return claims.map((c) => stopped.get(c.id) ?? byId.get(c.id)!);
  }

  process.env.TINKR_WEB_URL = found.url;
  const results = await verify(claims, webCheckers, { timeoutMs: TIMEOUT_MS });
  if (!found.note) return results;
  const ids = new Set(browser.map((c) => c.id));
  return results.map((r) => (ids.has(r.claimId) ? { ...r, evidence: [...r.evidence, log(found.note!)] } : r));
}
