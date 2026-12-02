import { describe, expect, it } from "vitest";
import { FALLBACK_PORTS, resolveAppUrl } from "./app-url.js";
import { NO_TEST_COMMAND, pickTestCommand } from "./detect-tests.js";

const answering = (...urls: string[]) => async (u: string) => urls.includes(u);

describe("port fallback", () => {
  it("uses the configured address when it answers, without trying others", async () => {
    const asked: string[] = [];
    const r = await resolveAppUrl("http://localhost:3000", async (u) => (asked.push(u), true));
    expect(r).toEqual({ url: "http://localhost:3000", tried: ["http://localhost:3000"] });
    expect(asked).toHaveLength(1);
  });

  it("tries the common ports in order and says which it used", async () => {
    const r = await resolveAppUrl("http://localhost:9999", answering("http://localhost:4321", "http://localhost:8000"));
    expect(r.url).toBe("http://localhost:4321");
    expect(r.note).toBe("Your app wasn't answering at http://localhost:9999, so I used http://localhost:4321, which was.");
    expect(r.tried).toEqual(["http://localhost:9999", "http://localhost:5173", "http://localhost:3000", "http://localhost:8080", "http://localhost:4321"]);
  });

  it("does not try the configured port twice", async () => {
    const r = await resolveAppUrl("http://localhost:3000", answering());
    expect(r.url).toBeNull();
    expect(r.tried.filter((u) => u === "http://localhost:3000")).toHaveLength(1);
    expect(r.tried).toHaveLength(FALLBACK_PORTS.length);
  });

  it("returns null when nothing answers", async () => {
    expect((await resolveAppUrl("http://localhost:3000", answering())).url).toBeNull();
  });

  it("never probes a non-local address", async () => {
    const r = await resolveAppUrl("https://example.com", async () => { throw new Error("probed"); });
    expect(r).toEqual({ url: "https://example.com", tried: [] });
  });
});

describe("test command detection", () => {
  const none = { pytest: false, goMod: false, cargo: false };
  const table: [string, Parameters<typeof pickTestCommand>[0], string | null][] = [
    ["npm test script", { ...none, npmTest: "vitest run" }, "npm test"],
    ["npm's default is ignored", { ...none, npmTest: 'echo "Error: no test specified" && exit 1' }, null],
    ["pytest", { ...none, pytest: true }, "pytest"],
    ["go", { ...none, goMod: true }, "go test ./..."],
    ["cargo", { ...none, cargo: true }, "cargo test"],
    ["npm wins over the rest", { pytest: true, goMod: true, cargo: true, npmTest: "jest" }, "npm test"],
    ["pytest before go", { ...none, pytest: true, goMod: true }, "pytest"],
    ["go before cargo", { ...none, goMod: true, cargo: true }, "go test ./..."],
    ["nothing", none, null],
  ];
  it.each(table)("%s", (_l, facts, expected) => expect(pickTestCommand(facts)).toBe(expected));
  it("has a plain sentence for none", () => expect(NO_TEST_COMMAND).toMatch(/testCommand/));
});
