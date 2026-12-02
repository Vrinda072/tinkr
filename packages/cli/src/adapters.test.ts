import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseInput, respond } from "./adapters.js";
import { INSTRUCTIONS } from "./guard.js";
import { runHook } from "./hook.js";
import type { EngineInput } from "./engine.js";
import { REFRESH, TESTS_WEAKENED, fixture, removeDir, summary, tmp } from "./test-helpers.js";
import type { ToolName } from "./tools.js";

let dir: string;
let startDir: string;
beforeEach(async () => {
  startDir = process.cwd();
  dir = await tmp();
});
afterEach(async () => {
  process.chdir(startDir);
  await removeDir(dir);
});

/** Run a hook with a fake engine; records what the engine was asked and which alerts fired. */
async function hook(tool: ToolName, fixtureName: string, problems: ReturnType<typeof summary>["problems"] | "nothing") {
  const asked: EngineInput[] = [];
  const alerts: string[] = [];
  const out = await runHook(tool, {
    stdin: await fixture(fixtureName, dir),
    cwd: dir,
    run: async (input) => {
      asked.push(input);
      return problems === "nothing" ? null : summary(problems);
    },
    alert: async (t) => void alerts.push(t),
    readKiro: async (id) => `kiro words for ${id}`,
  });
  return { out, asked, alerts };
}

const REASON = (extra: string) => `${extra}\n\n${INSTRUCTIONS}`;

describe("parseInput", () => {
  it("reads each tool's message field", () => {
    expect(parseInput("claude", { last_assistant_message: "hi" }).message).toBe("hi");
    expect(parseInput("codex", { last_assistant_message: "hi" }).message).toBe("hi");
    expect(parseInput("gemini", { prompt_response: "hi" }).message).toBe("hi");
    expect(parseInput("kiro", { session_id: "s" })).toMatchObject({ message: null, sessionId: "s" });
  });
  it("treats empty, blank, null and missing messages as no message", () => {
    for (const v of ["", "  \n", null, undefined, 5]) {
      expect(parseInput("claude", { last_assistant_message: v }).message).toBeNull();
      expect(parseInput("gemini", { prompt_response: v }).message).toBeNull();
    }
  });
  it("copes with junk input", () => {
    expect(parseInput("codex", "nope")).toEqual({ message: null, sessionId: null, stopHookActive: false, cwd: null });
    expect(parseInput("gemini", null).stopHookActive).toBe(false);
  });
  it("reads stop_hook_active", () => {
    expect(parseInput("claude", { stop_hook_active: true }).stopHookActive).toBe(true);
    expect(parseInput("codex", { stop_hook_active: false }).stopHookActive).toBe(false);
  });
});

describe("respond (the protocols)", () => {
  it("kiro: continue is exit 1 with the handback on stderr", () => {
    expect(respond("kiro", { kind: "continue", handback: "H" })).toEqual({ exitCode: 1, stdout: "", stderr: "H\n" });
  });
  it("claude: continue is exit 2 with the handback on stderr", () => {
    expect(respond("claude", { kind: "continue", handback: "H" })).toEqual({ exitCode: 2, stdout: "", stderr: "H\n" });
  });
  it("codex: continue is exit 0 with only a block JSON on stdout", () => {
    const o = respond("codex", { kind: "continue", handback: 'say "hi"\nline 2' });
    expect(o.exitCode).toBe(0);
    expect(o.stderr).toBe("");
    expect(JSON.parse(o.stdout)).toEqual({ decision: "block", reason: 'say "hi"\nline 2' });
  });
  it("gemini: continue is exit 0 with only a deny JSON on stdout", () => {
    const o = respond("gemini", { kind: "continue", handback: "H" });
    expect(o.exitCode).toBe(0);
    expect(o.stderr).toBe("");
    expect(JSON.parse(o.stdout)).toEqual({ decision: "deny", reason: "H" });
  });
  it("allow is exit 0 with empty stdout for every tool; a note goes to stderr", () => {
    for (const t of ["kiro", "claude", "codex", "gemini"] as const) {
      expect(respond(t, { kind: "allow" })).toEqual({ exitCode: 0, stdout: "", stderr: "" });
      expect(respond(t, { kind: "allow", note: "n" })).toEqual({ exitCode: 0, stdout: "", stderr: "n\n" });
    }
  });
});

describe("kiro hook", () => {
  it("reads the message from the session and continues with exit 1", async () => {
    const { out, asked, alerts } = await hook("kiro", "kiro-stop.json", [REFRESH]);
    expect(asked[0]!.text).toBe("kiro words for sess-123");
    expect(out.exitCode).toBe(1);
    expect(out.stdout).toBe("");
    expect(out.stderr).toContain("New tasks now survive a refresh.");
    expect(out.stderr).toContain(INSTRUCTIONS);
    expect(alerts).toEqual(['Your AI said "New tasks now survive a refresh." It doesn\'t. Your AI is fixing it.']);
  });
  it("allows with exit 0 and silence when all is true", async () => {
    const { out, alerts } = await hook("kiro", "kiro-stop.json", []);
    expect(out).toEqual({ exitCode: 0, stdout: "", stderr: "" });
    expect(alerts).toEqual([]);
  });
});

describe("claude hook", () => {
  it("uses last_assistant_message and continues with exit 2 (not 1)", async () => {
    const { out, asked } = await hook("claude", "claude-stop.json", [REFRESH, TESTS_WEAKENED]);
    expect(asked[0]!.text).toBe("Done! New tasks now survive a refresh. All tests pass.");
    expect(out.exitCode).toBe(2);
    expect(out.stdout).toBe("");
    expect(out.stderr).toContain("Tinkr found 2 problems.");
  });
  it("allows with exit 0", async () => {
    expect((await hook("claude", "claude-stop.json", [])).out).toEqual({ exitCode: 0, stdout: "", stderr: "" });
  });
  it("an empty message asks the engine to run only saved checks, and a null summary allows silently", async () => {
    const { out, asked } = await hook("claude", "claude-empty-message.json", "nothing");
    expect(asked[0]!.text).toBeNull();
    expect(asked[0]!.skipWhenNothing).toBe(true);
    expect(out).toEqual({ exitCode: 0, stdout: "", stderr: "" });
  });
});

describe("codex hook", () => {
  it("continues with exit 0 and ONLY the block JSON on stdout", async () => {
    const { out } = await hook("codex", "codex-stop.json", [REFRESH]);
    expect(out.exitCode).toBe(0);
    expect(out.stderr).toBe("");
    const json = JSON.parse(out.stdout) as Record<string, unknown>;
    expect(Object.keys(json).sort()).toEqual(["decision", "reason"]);
    expect(json.decision).toBe("block");
    expect(json.reason).toContain(REASON("Tinkr found 1 problem.").slice(0, 20));
    expect(out.stdout.trim().split("\n")).toHaveLength(1);
  });
  it("a null message runs only saved checks; allow has empty stdout", async () => {
    const { out, asked } = await hook("codex", "codex-null-message.json", []);
    expect(asked[0]!.text).toBeNull();
    expect(out).toEqual({ exitCode: 0, stdout: "", stderr: "" });
  });
});

describe("gemini hook", () => {
  it("uses prompt_response and continues with ONLY the deny JSON on stdout", async () => {
    const { out, asked } = await hook("gemini", "gemini-afteragent.json", [REFRESH]);
    expect(asked[0]!.text).toBe("Done! New tasks now survive a refresh.");
    expect(out.exitCode).toBe(0);
    expect(out.stderr).toBe("");
    const json = JSON.parse(out.stdout) as Record<string, unknown>;
    expect(Object.keys(json).sort()).toEqual(["decision", "reason"]);
    expect(json.decision).toBe("deny");
  });
  it("an empty response allows with empty stdout", async () => {
    const { out, asked } = await hook("gemini", "gemini-empty-response.json", "nothing");
    expect(asked[0]!.text).toBeNull();
    expect(out).toEqual({ exitCode: 0, stdout: "", stderr: "" });
  });
});

describe("loop guard through the hook", () => {
  it("allows the stop on the 3rd failing run and alerts 'still sees'", async () => {
    const results = [];
    const alerts: string[] = [];
    for (let i = 0; i < 3; i++) {
      results.push(await runHook("claude", {
        stdin: await fixture("claude-stop.json", dir), cwd: dir,
        run: async () => summary([REFRESH]), alert: async (t) => void alerts.push(t),
      }));
    }
    expect(results.map((r) => r.exitCode)).toEqual([2, 2, 0]);
    expect(results[2]!.stderr).toContain("after 3 tries");
    expect(alerts.at(-1)).toBe("Tinkr still sees 1 problem after 3 tries. Run: tinkr report");
    // The counter restarts after the guard trips.
    const next = await runHook("claude", { stdin: await fixture("claude-stop.json", dir), cwd: dir, run: async () => summary([REFRESH]), alert: async () => undefined });
    expect(next.exitCode).toBe(2);
  });

  it("allows the stop when stop_hook_active is true and the problems are identical to last time", async () => {
    const run = async () => summary([REFRESH]);
    const alert = async () => undefined;
    const first = await runHook("codex", { stdin: await fixture("codex-stop.json", dir), cwd: dir, run, alert });
    expect(JSON.parse(first.stdout).decision).toBe("block");
    const second = await runHook("codex", { stdin: await fixture("codex-stop-active.json", dir), cwd: dir, run, alert });
    expect(second).toEqual({ exitCode: 0, stdout: "", stderr: expect.stringContaining("same") });
  });

  it("continues when stop_hook_active is true but the problems changed", async () => {
    const alert = async () => undefined;
    await runHook("gemini", { stdin: await fixture("gemini-afteragent.json", dir), cwd: dir, run: async () => summary([REFRESH]), alert });
    const second = await runHook("gemini", { stdin: await fixture("gemini-afteragent-active.json", dir), cwd: dir, run: async () => summary([TESTS_WEAKENED]), alert });
    expect(JSON.parse(second.stdout).decision).toBe("deny");
  });

  it("resets the counter when everything is true", async () => {
    const alert = async () => undefined;
    await runHook("claude", { stdin: await fixture("claude-stop.json", dir), cwd: dir, run: async () => summary([REFRESH]), alert });
    await runHook("claude", { stdin: await fixture("claude-stop.json", dir), cwd: dir, run: async () => summary([]), alert });
    const again = await runHook("claude", { stdin: await fixture("claude-stop.json", dir), cwd: dir, run: async () => summary([REFRESH]), alert });
    expect(again.exitCode).toBe(2);
  });
});

describe("Tinkr failing never blocks the agent", () => {
  for (const [tool, name] of [["kiro", "kiro-stop.json"], ["claude", "claude-stop.json"], ["codex", "codex-stop.json"], ["gemini", "gemini-afteragent.json"]] as const) {
    it(`${tool}: an internal error allows the stop with a note on stderr`, async () => {
      const out = await runHook(tool, { stdin: await fixture(name, dir), cwd: dir, run: async () => { throw new Error("boom"); } });
      expect(out.exitCode).toBe(0);
      expect(out.stdout).toBe("");
      expect(out.stderr).toBe("Tinkr hit a problem and let the agent stop: boom\n");
    });
  }
  it("bad stdin is treated as no message", async () => {
    const asked: EngineInput[] = [];
    const out = await runHook("claude", { stdin: "{not json", cwd: dir, run: async (i) => (asked.push(i), null) });
    expect(out).toEqual({ exitCode: 0, stdout: "", stderr: "" });
    expect(asked[0]!.text).toBeNull();
  });
  it("a failing alert does not stop the hook", async () => {
    const out = await runHook("claude", {
      stdin: await fixture("claude-stop.json", dir), cwd: dir,
      run: async () => summary([REFRESH]), alert: async () => { throw new Error("no notifier"); },
    });
    expect(out.exitCode).toBe(2);
  });
  it("alerts: off sends nothing, and the text is saved otherwise", async () => {
    const { mkdir, writeFile, readFile } = await import("node:fs/promises");
    const alerts: string[] = [];
    await mkdir(`${dir}/tinkr`, { recursive: true });
    await writeFile(`${dir}/tinkr/config.json`, JSON.stringify({ alerts: "off" }));
    await runHook("claude", { stdin: await fixture("claude-stop.json", dir), cwd: dir, run: async () => summary([REFRESH]), alert: async (t) => void alerts.push(t) });
    expect(alerts).toEqual([]);
    await writeFile(`${dir}/tinkr/config.json`, JSON.stringify({ alerts: "notify" }));
    await runHook("claude", { stdin: await fixture("claude-stop.json", dir), cwd: dir, run: async () => summary([REFRESH]), alert: async (t) => void alerts.push(t) });
    expect(alerts).toHaveLength(1);
    expect(await readFile(`${dir}/.tinkr/last-alert.txt`, "utf-8")).toBe(alerts[0] + "\n");
  });
});
