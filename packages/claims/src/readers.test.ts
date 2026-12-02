import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { fromKiroSession, fromText, fromTranscript } from "./readers.js";

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "tinkr-claims-"));
});
const write = async (name: string, body: string) => {
  const p = path.join(dir, name);
  await writeFile(p, body);
  return p;
};

describe("fromText", () => {
  it("returns the text", () => expect(fromText("hi")).toBe("hi"));
});

describe("fromTranscript", () => {
  it("uses the last '## Assistant' section", async () => {
    const p = await write("a.md", "## User\nq\n\n## Assistant\nfirst.\n\n## User\nq2\n\n## Assistant\nSecond answer.\nMore.\n");
    expect(await fromTranscript(p)).toBe("Second answer.\nMore.");
  });
  it("understands **Assistant:** labels, also with text on the same line", async () => {
    const p = await write("b.md", "**User:** hi\n\n**Assistant:** Added it.\nAnd more.\n");
    expect(await fromTranscript(p)).toBe("Added it.\nAnd more.");
  });
  it("ignores role words inside code fences", async () => {
    const p = await write("c.md", "## Assistant\nHere:\n```\n## User\n```\nDone.\n");
    expect(await fromTranscript(p)).toContain("Done.");
  });
  it("treats a file with no role headings as the message", async () => {
    expect(await fromTranscript(await write("d.md", "Just text.\n"))).toBe("Just text.");
  });
  it("is null when there is no assistant section", async () => {
    expect(await fromTranscript(await write("e.md", "## User\nhello\n"))).toBeNull();
  });
  it("reads the last assistant line of a JSONL transcript", async () => {
    const lines = [
      { role: "user", content: "x" },
      { role: "assistant", content: "old" },
      { role: "assistant", content: [{ type: "text", text: "newest" }, { type: "tool_use" }] },
      { role: "user", content: "y" },
    ].map((l) => JSON.stringify(l));
    expect(await fromTranscript(await write("f.jsonl", lines.join("\n") + "\nnot json\n"))).toBe("newest");
  });
  it("is null for a missing file", async () => {
    expect(await fromTranscript(path.join(dir, "nope.md"))).toBeNull();
  });
});

describe("fromKiroSession", () => {
  const line = (payload: object) => JSON.stringify({ id: "x", timestamp: "t", payload });
  const say = (content: string, turnId?: string, operationType = "Say") =>
    line({ type: "assistant", content, operationType, ...(turnId ? { turnId } : {}) });

  async function session(id: string, lines: string[]) {
    const home = await mkdtemp(path.join(tmpdir(), "tinkr-home-"));
    const d = path.join(home, ".kiro", "sessions", "abc123hash", id);
    await mkdir(d, { recursive: true });
    await writeFile(path.join(d, "messages.jsonl"), lines.join("\n") + "\n");
    return home;
  }

  it("returns the Say texts of the last turn, joined by blank lines", async () => {
    const home = await session("sess_1", [
      line({ type: "turn_start", turnId: "t1" }),
      say("Old turn."),
      line({ type: "turn_end", turnId: "t1" }),
      line({ type: "turn_start", turnId: "t2" }),
      say("Reasoning text", undefined, "Reasoning"),
      say("..."),
      say("First part."),
      say("Second part."),
      line({ type: "turn_end", turnId: "t2" }),
      line({ type: "turn_start", turnId: "t3" }),
      say("...", "t3"),
      line({ type: "turn_end", turnId: "t3" }),
    ]);
    expect(await fromKiroSession("sess_1", home)).toBe("First part.\n\nSecond part.");
  });

  it("works while the turn is still open (hook runs before turn_end)", async () => {
    const home = await session("sess_2", [line({ type: "turn_start", turnId: "t1" }), say("All done. Works.")]);
    expect(await fromKiroSession("sess_2", home)).toBe("All done. Works.");
  });

  it("is null for unknown sessions, bad ids, no Say lines and a missing sessions folder", async () => {
    const home = await session("sess_3", [line({ type: "turn_start", turnId: "t1" })]);
    expect(await fromKiroSession("sess_3", home)).toBeNull();
    expect(await fromKiroSession("none", home)).toBeNull();
    expect(await fromKiroSession("../x", home)).toBeNull();
    expect(await fromKiroSession("x", path.join(dir, "no-home"))).toBeNull();
  });
});
