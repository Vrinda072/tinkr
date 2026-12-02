import { mkdir, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readBotFolder, readLastSignature, shouldRunBot, signatureOf, writeLastSignature } from "./bot-gate.js";
import { removeDir, tmp } from "./test-helpers.js";

const base = { folderExists: true, signature: "b", lastSignature: "a", messageHasBotClaim: false };

describe("shouldRunBot", () => {
  it.each([
    ["folder changed since the last check", base, true],
    ["folder unchanged", { ...base, lastSignature: "b" }, false],
    ["no folder, no bot claim", { ...base, folderExists: false, signature: "" }, false],
    ["no folder but the message has a bot claim", { ...base, folderExists: false, signature: "", messageHasBotClaim: true }, true],
    ["folder unchanged but the message has a bot claim", { ...base, lastSignature: "b", messageHasBotClaim: true }, true],
    ["first time the folder is seen: noted, not run", { ...base, lastSignature: null }, false],
  ] as const)("%s -> %s", (_name, input, expected) => {
    expect(shouldRunBot(input)).toBe(expected);
  });
});

describe("signatureOf", () => {
  it("changes when a file changes and not with the order", () => {
    const a = { name: "a", size: 1, mtimeMs: 10 };
    const b = { name: "b", size: 2, mtimeMs: 20 };
    expect(signatureOf([a, b])).toBe(signatureOf([b, a]));
    expect(signatureOf([a, b])).not.toBe(signatureOf([a, { ...b, size: 3 }]));
    expect(signatureOf([a, b])).not.toBe(signatureOf([a, { ...b, mtimeMs: 21 }]));
  });
});

describe("the folder on disk", () => {
  it("is missing, then present, then changed", async () => {
    const dir = await tmp();
    try {
      const folder = path.join(dir, "bot-state");
      expect(await readBotFolder(folder)).toEqual({ folderExists: false, signature: "" });
      await mkdir(folder);
      await writeFile(path.join(folder, "reminders.json"), "[]");
      const first = await readBotFolder(folder);
      expect(first.folderExists).toBe(true);
      expect(await readBotFolder(folder)).toEqual(first);
      await writeFile(path.join(folder, "reminders.json"), "[1]");
      await utimes(path.join(folder, "reminders.json"), new Date(), new Date(Date.now() + 5000));
      expect((await readBotFolder(folder)).signature).not.toBe(first.signature);
    } finally { await removeDir(dir); }
  });

  it("remembers the last signature, and has none before", async () => {
    const dir = await tmp();
    try {
      const file = path.join(dir, "seen.json");
      expect(await readLastSignature(file)).toBeNull();
      await writeLastSignature("abc", file);
      expect(await readLastSignature(file)).toBe("abc");
    } finally { await removeDir(dir); }
  });
});
