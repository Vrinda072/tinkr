import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Claim, Result } from "@tinkr/verifier";
import { emptySaved, loadSaved, markRegressions, savedToClaims, updateSaved, writeSaved } from "./saved.js";

const claim = (id: string, plain = "It works.", source?: "agent" | "saved"): Claim => ({ id, app: "web", plain, check: { type: "FEATURE", n: id }, ...(source ? { source } : {}) });
const res = (claimId: string, verdict: Result["verdict"], reason = "r"): Result => ({ claimId, verdict, reason, evidence: [] });

describe("saved checks", () => {
  it("saves every PASS with date and quote, and nothing else", () => {
    const saved = updateSaved(emptySaved(), [claim("web-a", "A works."), claim("web-b"), claim("web-c")], [res("web-a", "PASS"), res("web-b", "FAIL"), res("web-c", "COULDNT_CHECK")], "2026-12-02");
    expect(saved.checks).toEqual([{ id: "web-a", app: "web", quote: "A works.", check: { type: "FEATURE", n: "web-a" }, passedAt: "2026-12-02" }]);
  });

  it("never saves NO_CHECK claims", () => {
    const c: Claim = { id: "web-no-check-1", app: "web", plain: "x now works.", check: { type: "NO_CHECK" } };
    expect(updateSaved(emptySaved(), [c], [res(c.id, "PASS")], "2026-12-02").checks).toEqual([]);
  });

  it("a FAIL never removes a saved check; a PASS refreshes the date", () => {
    const s0 = updateSaved(emptySaved(), [claim("web-a")], [res("web-a", "PASS")], "2026-12-01");
    const s1 = updateSaved(s0, [claim("web-a", "It works.", "saved")], [res("web-a", "FAIL")], "2026-12-02");
    expect(s1.checks).toEqual(s0.checks);
    const s2 = updateSaved(s1, [claim("web-a", "It works.", "saved")], [res("web-a", "PASS")], "2026-12-03");
    expect(s2.checks.map((c) => c.passedAt)).toEqual(["2026-12-03"]);
  });

  it("reruns only saved claims for this app that were not mentioned", () => {
    const s = updateSaved(emptySaved(), [claim("web-a"), claim("web-b")], [res("web-a", "PASS"), res("web-b", "PASS")], "2026-12-01");
    const claims = savedToClaims(s, "web", [claim("web-a")]);
    expect(claims.map((c) => [c.id, c.source])).toEqual([["web-b", "saved"]]);
    expect(savedToClaims(s, "bot", [])).toEqual([]);
  });

  it("prefixes a failing saved claim's reason with the date it last worked", () => {
    const s = updateSaved(emptySaved(), [claim("web-a")], [res("web-a", "PASS")], "2026-12-01");
    const claims = savedToClaims(s, "web", []);
    const [r] = markRegressions([res("web-a", "FAIL", "Failed at step 2")], claims, s);
    expect(r?.reason).toBe("This used to work (checked 2026-12-01) and now fails: Failed at step 2");
    // an agent-mentioned claim, or a pass, is left alone
    expect(markRegressions([res("web-a", "FAIL", "x")], [claim("web-a", "q", "agent")], s)[0]?.reason).toBe("x");
    expect(markRegressions([res("web-a", "PASS", "ok")], claims, s)[0]?.reason).toBe("ok");
  });

  it("round-trips through the file; a missing or corrupt file is empty", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "tinkr-saved-"));
    const file = path.join(dir, "sub", "saved-checks.json");
    expect(await loadSaved(file)).toEqual(emptySaved());
    const s = updateSaved(emptySaved(), [claim("web-a")], [res("web-a", "PASS")], "2026-12-01");
    await writeSaved(s, file);
    expect(await loadSaved(file)).toEqual(s);
    await writeSaved({ ...s }, file);
    expect(JSON.parse(await readFile(file, "utf-8")).schema).toBe("tinkr-saved/1");
  });
});
