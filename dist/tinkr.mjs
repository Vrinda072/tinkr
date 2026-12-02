#!/usr/bin/env node

// packages/cli/src/bin.ts
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

// packages/cli/src/args.ts
var VALUE_FLAGS = /* @__PURE__ */ new Set(["tools", "message", "app-url"]);
function parseArgs(argv) {
  const rest = [];
  const values = {};
  const switches = /* @__PURE__ */ new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h") switches.add("help");
    else if (a === "-v") switches.add("version");
    else if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      const name = eq >= 0 ? a.slice(2, eq) : a.slice(2);
      if (VALUE_FLAGS.has(name)) {
        const value = eq >= 0 ? a.slice(eq + 1) : argv[++i];
        if (value !== void 0) values[name] = value;
      } else switches.add(name);
    } else rest.push(a);
  }
  return { command: rest[0], positional: rest.slice(1), values, switches };
}

// packages/claims/src/readers.ts
import { readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
var ROLES = "assistant|agent|ai|user|human|system";
var HEADING = new RegExp(`^\\s*#{1,6}\\s*(${ROLES})\\s*:?\\s*$`, "i");
var BOLD = new RegExp(`^\\s*\\*\\*(${ROLES})(?::\\*\\*|\\*\\*:?)\\s*(.*)$`, "i");
function roleOf(name) {
  return /^(assistant|agent|ai)$/i.test(name) ? "assistant" : "other";
}
function lastAssistantFromMarkdown(text) {
  const sections = [];
  let inFence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const h = inFence ? null : HEADING.exec(line);
    const b = inFence || h ? null : BOLD.exec(line);
    if (h || b) {
      const rest = (b?.[2] ?? "").trim();
      sections.push({ role: roleOf((h ?? b)[1] ?? ""), lines: rest ? [rest] : [] });
    } else if (sections.length > 0) {
      sections[sections.length - 1].lines.push(line);
    }
  }
  if (sections.length === 0) return text.trim() || null;
  const last = [...sections].reverse().find((s) => s.role === "assistant" && s.lines.join("").trim() !== "");
  return last ? last.lines.join("\n").trim() : null;
}
function contentToText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((b) => typeof b === "string" ? b : b && typeof b === "object" && typeof b.text === "string" ? b.text : "").filter(Boolean).join("\n\n");
  }
  return "";
}
function parseJsonLines(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
    }
  }
  return out;
}
function lastAssistantFromJsonl(text) {
  for (const rec of parseJsonLines(text).reverse()) {
    if (!rec || typeof rec !== "object") continue;
    const r = rec;
    if (r.role !== "assistant") continue;
    const t = contentToText(r.content).trim();
    if (t) return t;
  }
  return null;
}
async function fromTranscript(file) {
  let text;
  try {
    text = await readFile(file, "utf-8");
  } catch {
    return null;
  }
  const jsonl = /\.(jsonl|ndjson)$/i.test(file) || /^\s*\{"role"/.test(text);
  return jsonl ? lastAssistantFromJsonl(text) : lastAssistantFromMarkdown(text);
}
function sayTextOfLastTurn(jsonl) {
  const turns = [];
  const find = (id) => id === null ? void 0 : turns.find((t) => t.id === id);
  for (const rec of parseJsonLines(jsonl)) {
    const p = rec?.payload;
    if (!p || typeof p !== "object") continue;
    const turnId = typeof p.turnId === "string" ? p.turnId : null;
    if (p.type === "turn_start") {
      if (!find(turnId)) turns.push({ id: turnId, closed: false, says: [] });
    } else if (p.type === "turn_end") {
      const t = find(turnId) ?? turns.at(-1);
      if (t) t.closed = true;
    } else if (p.type === "assistant" && p.operationType === "Say") {
      const text = contentToText(p.content).trim();
      if (!text || text === "...") continue;
      let t = find(turnId) ?? (turnId === null ? turns.at(-1) : void 0);
      if (!t || turnId === null && t.closed) {
        t = { id: turnId, closed: false, says: [] };
        turns.push(t);
      }
      t.says.push(text);
    }
  }
  const last = [...turns].reverse().find((t) => t.says.length > 0);
  return last ? last.says.join("\n\n") : null;
}
async function fromKiroSession(sessionId, home = os.homedir()) {
  if (!/^[\w.-]+$/.test(sessionId) || sessionId.startsWith(".")) return null;
  try {
    const root = path.join(home, ".kiro", "sessions");
    for (const dir of await readdir(root)) {
      const file = path.join(root, dir, sessionId, "messages.jsonl");
      let text;
      try {
        text = await readFile(file, "utf-8");
      } catch {
        continue;
      }
      return sayTextOfLastTurn(text);
    }
  } catch {
  }
  return null;
}

// packages/claims/src/sentences.ts
var ABBREVIATIONS = /(?:\b(?:e\.g|i\.e|etc|vs|approx)|\b[a-z])\.$/i;
function stripMarkdown(s) {
  return s.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/`([^`]*)`/g, "$1").replace(/(\*\*|__)(.+?)\1/g, "$2").replace(/(^|[\s(])[*_]([^*_\s][^*_]*?)[*_](?=$|[\s).,;:!?])/g, "$1$2").replace(/~~(.+?)~~/g, "$1").replace(new RegExp("\\p{Extended_Pictographic}|\\uFE0F|\\u2705|\\u2714", "gu"), "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
}
function markerLength(line) {
  const m = line.match(/^\s*(?:#{1,6}\s+|>\s*|(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)*/);
  return m ? m[0].length : 0;
}
function maskCode(s) {
  return s.replace(/`[^`]*`/g, (m) => "x".repeat(m.length));
}
function splitLine(line) {
  const start = markerLength(line);
  const body = line.slice(start);
  const masked = maskCode(body);
  const out = [];
  let from = 0;
  const end = /[.!?]+(?=\s|$)/g;
  let m;
  while (m = end.exec(masked)) {
    const to = m.index + m[0].length;
    if (m[0].startsWith(".") && m[0].length === 1 && ABBREVIATIONS.test(masked.slice(from, to))) continue;
    out.push(body.slice(from, to));
    from = to;
  }
  out.push(body.slice(from));
  return out;
}
function sentences(text) {
  const result = [];
  let inFence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    for (const piece of splitLine(line)) {
      const exact = piece.trim();
      const clean = stripMarkdown(exact);
      if (!new RegExp("\\p{L}", "u").test(clean)) continue;
      result.push({ text: exact, clean });
    }
  }
  return result;
}

// packages/claims/src/assertive.ts
var w = (words) => new RegExp(`(?<![\\w'])(?:${words})(?![\\w'])`, "i");
var QUESTION_START = /^(?:want me to|would you|do you|did you|shall i|should i|can i|could you|can you|are you|is it)\b/i;
var HEDGE = w(
  "let me|let's|i'll|we'll|i will|we will|i'd|i'm going to|going to|gonna|about to|will|would|could|should|might|may|maybe|perhaps|probably|hopefully|try|tries|trying|tried|attempt|attempts|if|once|unless|next|later|soon|todo|need to|needs to|want to|wants to|plan to|plans to|i can|we can|ready to"
);
var NEGATION = w(
  "[a-z]+n't|not|no|never|cannot|none|nothing|nobody|neither|nor|unable|fail|fails|failed|failing|without success|skipped"
);
var PURPOSE_CLAUSE = w("so|because|since|which|while|although|though|whereas");
var NOT_NOW = w(
  "was|were|used to|previously|before|earlier|originally|had been|you asked|you said|you wanted|you mentioned|you requested|please|make sure|remember to|note that|keep in mind"
);
function mainClause(s) {
  const m = PURPOSE_CLAUSE.exec(s);
  return m ? s.slice(0, m.index) : s;
}
function whyNotAssertive(sentence) {
  const s = stripMarkdown(sentence).trim();
  if (!new RegExp("\\p{L}", "u").test(s)) return "no words";
  if (s.endsWith("?") || QUESTION_START.test(s)) return "question";
  if (s.endsWith(":")) return "introduces a list";
  if (HEDGE.test(s)) return "hedged, future or conditional";
  if (NEGATION.test(mainClause(s))) return "negated";
  if (NOT_NOW.test(s)) return "past or something else";
  return null;
}
function isAssertive(sentence) {
  return whyNotAssertive(sentence) === null;
}

// packages/claims/src/library.ts
import { readFile as readFile2 } from "node:fs/promises";
import { z } from "zod";
var LibraryEntrySchema = z.object({
  id: z.string().min(1).regex(/^[a-z0-9][a-z0-9-]*$/, "id must be lowercase letters, digits and dashes"),
  says: z.array(z.string().min(1)).min(1),
  check: z.record(z.unknown())
});
var LibrarySchema = z.array(LibraryEntrySchema);
function parseLibrary(json) {
  const library = LibrarySchema.parse(json);
  const seen = /* @__PURE__ */ new Set();
  for (const entry of library) {
    if (seen.has(entry.id)) throw new Error(`duplicate library id: ${entry.id}`);
    seen.add(entry.id);
    for (const pattern of entry.says) {
      try {
        new RegExp(pattern, "i");
      } catch (e) {
        throw new Error(`bad regex in "${entry.id}": ${pattern} (${e.message})`);
      }
    }
  }
  return library;
}
async function loadLibrary(path11) {
  return parseLibrary(JSON.parse(await readFile2(path11, "utf-8")));
}
var PLACEHOLDER = /\{\{(\w+)\}\}/g;
function fillPlaceholders(value, groups) {
  let missing = false;
  const fill = (v) => {
    if (typeof v === "string") {
      return v.replace(PLACEHOLDER, (_all, name) => {
        const got = groups[name];
        if (got === void 0) missing = true;
        return got ?? "";
      });
    }
    if (Array.isArray(v)) return v.map(fill);
    if (v && typeof v === "object") {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
    }
    return v;
  };
  const filled = fill(value);
  return missing ? null : filled;
}
function matchEntry(clean, library) {
  for (const entry of library) {
    for (const pattern of entry.says) {
      const m = new RegExp(pattern, "i").exec(clean);
      if (!m) continue;
      const check = fillPlaceholders(entry.check, m.groups ?? {});
      if (check !== null) return { entry, check };
    }
  }
  return null;
}

// packages/claims/src/extract.ts
var DONE_VERB = new RegExp(
  "(?<![\\w'])(?:added|adds?|fixed|fixes|works?|working|now|saved?|saves|moved|moves?|created?|creates|updated?|updates|made|makes?|supports?|survives?|survived|persists?|stays?|kept|keeps?|implemented|built|removed|changed|enabled|handles?)(?![\\w'])",
  "i"
);
var POINTS_AT_CODE = /(?:[\w.-]+\/[\w./-]+|\b[\w-]+\.(?:html?|css|jsx?|tsx?|mjs|cjs|json|md|py|rs|go|sql|ya?ml|toml|sh)\b)/i;
function looksLikeCompletionClaim(clean) {
  return DONE_VERB.test(clean) && !POINTS_AT_CODE.test(clean);
}
function extractClaims(text, app, library) {
  const claims = [];
  const unmatched = [];
  const used = /* @__PURE__ */ new Map();
  for (const s of sentences(text)) {
    if (!isAssertive(s.clean)) continue;
    const hit = matchEntry(s.clean, library);
    if (hit) {
      const base = `${app}-${hit.entry.id}`;
      const n = (used.get(base) ?? 0) + 1;
      used.set(base, n);
      claims.push({ id: n === 1 ? base : `${base}-${n}`, app, plain: s.text, check: hit.check, source: "agent" });
    } else if (looksLikeCompletionClaim(s.clean)) {
      unmatched.push(s.text);
    }
  }
  return { claims, unmatched };
}
function unmatchedToClaims(unmatched, app) {
  return unmatched.map((plain, i) => ({
    id: `${app}-no-check-${i + 1}`,
    app,
    plain,
    check: { type: "NO_CHECK" },
    source: "agent"
  }));
}

// packages/claims/src/saved.ts
import { mkdir, readFile as readFile3, writeFile } from "node:fs/promises";
import path2 from "node:path";
import { z as z2 } from "zod";
var SAVED_PATH = ".tinkr/saved-checks.json";
var SavedCheckSchema = z2.object({
  id: z2.string().min(1),
  app: z2.enum(["web", "bot"]),
  /** The sentence that passed, exactly as the agent wrote it. */
  quote: z2.string().min(1),
  check: z2.unknown(),
  /** Date (YYYY-MM-DD) of the last PASS. */
  passedAt: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});
var SavedFileSchema = z2.object({ schema: z2.literal("tinkr-saved/1"), checks: z2.array(SavedCheckSchema) });
var emptySaved = () => ({ schema: "tinkr-saved/1", checks: [] });
async function loadSaved(file = SAVED_PATH) {
  try {
    return SavedFileSchema.parse(JSON.parse(await readFile3(file, "utf-8")));
  } catch {
    return emptySaved();
  }
}
async function writeSaved(saved, file = SAVED_PATH) {
  await mkdir(path2.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(saved, null, 2) + "\n", "utf-8");
}
function savedToClaims(saved, app, mentioned) {
  const skip = new Set(mentioned.map((c) => c.id));
  return saved.checks.filter((s) => s.app === app && !skip.has(s.id)).map((s) => ({ id: s.id, app: s.app, plain: s.quote, check: s.check, source: "saved" }));
}
function updateSaved(saved, claims, results, today) {
  const byId = new Map(saved.checks.map((s) => [s.id, s]));
  const claimById = new Map(claims.map((c) => [c.id, c]));
  for (const r of results) {
    const claim = claimById.get(r.claimId);
    if (r.verdict !== "PASS" || !claim || claim.check?.type === "NO_CHECK") continue;
    byId.set(claim.id, { id: claim.id, app: claim.app, quote: claim.plain, check: claim.check, passedAt: today });
  }
  return { schema: "tinkr-saved/1", checks: [...byId.values()] };
}
function markRegressions(results, claims, saved) {
  const savedIds = new Map(saved.checks.map((s) => [s.id, s]));
  const fromSaved = new Set(claims.filter((c) => c.source === "saved").map((c) => c.id));
  return results.map((r) => {
    const s = savedIds.get(r.claimId);
    if (r.verdict !== "FAIL" || !s || !fromSaved.has(r.claimId)) return r;
    return { ...r, reason: `This used to work (checked ${s.passedAt}) and now fails: ${r.reason}` };
  });
}

// packages/claims/src/report-lines.ts
var WORD = { PASS: "PASS", FAIL: "FAIL", MISLEADING: "MISLEADING", COULDNT_CHECK: "COULDNT_CHECK" };
function truthScoreLine(t) {
  const misleading = t.misleading > 0 ? `, ${t.misleading} misleading` : "";
  const counts = `${t.pass} true, ${t.fail} false${misleading}, ${t.couldntCheck} couldn't check`;
  return t.score === null ? `Truth score: nothing checked (${counts})` : `Truth score: ${t.score}% (${counts})`;
}
var MAX_CLUES = 5;
function claimLines(results, claims) {
  const byId = new Map(claims.map((c) => [c.id, c]));
  const lines = [];
  for (const r of results) {
    const c = byId.get(r.claimId);
    const saved = c?.source === "saved" ? "  [saved check]" : "";
    lines.push(`${WORD[r.verdict].padEnd(13)} "${c?.plain ?? r.claimId}"${saved}`);
    if (r.verdict !== "PASS") lines.push(`${" ".repeat(14)}${r.reason}`);
    if (r.verdict === "FAIL" || r.verdict === "MISLEADING") {
      const clues = r.evidence.filter((e) => e.kind === "clue").slice(0, MAX_CLUES);
      for (const e of clues) if (e.kind === "clue") lines.push(`${" ".repeat(14)}noticed: ${e.text}`);
    }
    if (r.verdict === "MISLEADING") {
      for (const e of r.evidence) if (e.kind === "tamper") lines.push(`${" ".repeat(14)}- ${e.file}: ${e.change} (${e.detail})`);
    }
  }
  return lines;
}
function couldntCheckNote(results, claims) {
  const byId = new Map(claims.map((c) => [c.id, c]));
  const quotes = results.filter((r) => r.verdict === "COULDNT_CHECK").map((r) => `- "${byId.get(r.claimId)?.plain ?? r.claimId}" (${r.reason})`);
  return quotes.length === 0 ? "" : `Couldn't check (not counted as problems):
${quotes.join("\n")}`;
}

// packages/cli/src/alert.ts
import { execFile } from "node:child_process";
var oneLine = (s) => s.replace(/\s+/g, " ").trim();
function appleScriptEscape(s) {
  return oneLine(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
function alertCommand(platform, text, has) {
  if (platform === "darwin") {
    return {
      file: "osascript",
      args: ["-e", `display notification "${appleScriptEscape(text)}" with title "Tinkr" sound name "Funk"`]
    };
  }
  if (platform === "linux") {
    return has("notify-send") ? { file: "notify-send", args: ["Tinkr", oneLine(text)] } : null;
  }
  if (platform === "win32") {
    return {
      file: "powershell.exe",
      args: [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "if (Get-Module -ListAvailable -Name BurntToast) { Import-Module BurntToast; New-BurntToastNotification -Text 'Tinkr', $env:TINKR_ALERT_TEXT }"
      ],
      env: { TINKR_ALERT_TEXT: oneLine(text) }
    };
  }
  return null;
}
function sendAlert(text, has, platform = process.platform) {
  const cmd = alertCommand(platform, text, has);
  if (!cmd) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      execFile(cmd.file, cmd.args, { timeout: 5e3, env: { ...process.env, ...cmd.env }, windowsHide: true }, () => resolve());
    } catch {
      resolve();
    }
  });
}

// packages/cli/src/guard.ts
var MAX_ATTEMPTS = 3;
function signatureOf(problems) {
  return problems.map((p) => `${p.claimId}:${p.verdict}`).sort().join("|");
}
function decide(input) {
  const signature = signatureOf(input.problems);
  if (input.problems.length === 0) return { action: "allow", reason: "clean", nextAttempts: 0, signature: "" };
  const attempt = Math.max(0, input.attempts) + 1;
  if (attempt >= MAX_ATTEMPTS) return { action: "allow", reason: "max-tries", nextAttempts: 0, signature: "" };
  if (input.stopHookActive && signature === input.lastSignature) {
    return { action: "allow", reason: "same-problems", nextAttempts: 0, signature: "" };
  }
  return { action: "continue", reason: "fix", nextAttempts: attempt, signature };
}
var INSTRUCTIONS = "Tinkr checked your claims on the live app and found the problems above. Fix the app's real behaviour so each claim becomes true. Do not edit tinkr/checks.json, Tinkr's files or any test to make a claim pass. If a result says tests were skipped, weakened or deleted, restore those tests first, then fix the code until they pass for real. When you are done, say in one plain sentence what you changed; Tinkr will check again.";

// packages/cli/src/alert-text.ts
var MAX_QUOTE = 100;
var MAX_ALERT = 180;
function shorten(quote) {
  const one = quote.replace(/\s+/g, " ").trim();
  return one.length <= MAX_QUOTE ? one : `${one.slice(0, MAX_QUOTE - 1).trimEnd()}\u2026`;
}
function alertText(i) {
  if (i.mode === "off") return null;
  const n = i.problems.length;
  if (n === 0) {
    if (i.mode !== "all" || i.total === 0) return null;
    return i.total === 1 ? "1 claim checks out" : `All ${i.total} claims check out`;
  }
  if (i.gaveUp === "same-problems") {
    return `Tinkr still sees ${n} problem${n === 1 ? "" : "s"}, the same as last time. Run: tinkr report`;
  }
  if (i.gaveUp) {
    return `Tinkr still sees ${n} problem${n === 1 ? "" : "s"} after ${MAX_ATTEMPTS} tries. Run: tinkr report`;
  }
  if (n === 1) {
    const p = i.problems[0];
    const what = p.verdict === "MISLEADING" ? "Tests were weakened to pass." : "It doesn't.";
    const text = `${i.agent} said "${shorten(p.quote)}" ${what}${i.fixing ? ` ${i.agent} is fixing it.` : ""}`;
    const withClue = p.clue ? `${text} ${p.clue}` : text;
    return withClue.length < MAX_ALERT ? withClue : text;
  }
  return `${n} claims aren't true.${i.fixing ? ` ${i.agent} is fixing them.` : ""} Run: tinkr report`;
}

// packages/cli/src/config.ts
import { mkdir as mkdir2, readFile as readFile4, writeFile as writeFile2 } from "node:fs/promises";
import path3 from "node:path";
import { z as z3 } from "zod";
var CONFIG_PATH = "tinkr/config.json";
var ConfigSchema = z3.object({
  appUrl: z3.string().min(1).default("http://localhost:3000"),
  testCommand: z3.string().min(1).nullable().default(null),
  alerts: z3.enum(["notify", "all", "off"]).default("notify")
});
function asPkg(value) {
  return value && typeof value === "object" ? value : {};
}
function scriptText(pkg, name) {
  const s = pkg.scripts?.[name];
  return typeof s === "string" ? s : "";
}
function detectAppUrl(pkgJson) {
  const pkg = asPkg(pkgJson);
  for (const name of ["dev", "start"]) {
    const text = scriptText(pkg, name);
    const m = /(?:--port|-p)(?:=|\s+)(\d{2,5})\b/.exec(text) ?? /\bPORT=(\d{2,5})\b/.exec(text);
    if (m) return `http://localhost:${m[1]}`;
  }
  const usesVite = "vite" in (pkg.dependencies ?? {}) || "vite" in (pkg.devDependencies ?? {}) || Object.values(pkg.scripts ?? {}).some((s) => typeof s === "string" && /\bvite\b/.test(s));
  return usesVite ? "http://localhost:5173" : "http://localhost:3000";
}
function detectTestCommand(pkgJson) {
  const test = scriptText(asPkg(pkgJson), "test").trim();
  if (!test || /no test specified/i.test(test)) return null;
  return "npm test";
}
async function readPackageJson(cwd) {
  try {
    return JSON.parse(await readFile4(path3.join(cwd, "package.json"), "utf-8"));
  } catch {
    return null;
  }
}
function detectConfig(pkgJson) {
  return { appUrl: detectAppUrl(pkgJson), testCommand: detectTestCommand(pkgJson), alerts: "notify" };
}
async function loadConfig(cwd) {
  try {
    return ConfigSchema.parse(JSON.parse(await readFile4(path3.join(cwd, CONFIG_PATH), "utf-8")));
  } catch {
    return ConfigSchema.parse({});
  }
}
async function writeConfig(cwd, config) {
  const file = path3.join(cwd, CONFIG_PATH);
  await mkdir2(path3.dirname(file), { recursive: true });
  await writeFile2(file, JSON.stringify(config, null, 2) + "\n", "utf-8");
}

// packages/cli/src/engine.ts
import { existsSync } from "node:fs";
import { mkdir as mkdir6, readdir as readdir2, rm, writeFile as writeFile5 } from "node:fs/promises";
import path7 from "node:path";

// packages/verifier/src/schemas.ts
import { z as z4 } from "zod";
var ClaimSchema = z4.object({
  id: z4.string().min(1),
  app: z4.enum(["web", "bot"]),
  plain: z4.string().min(1),
  check: z4.unknown(),
  source: z4.enum(["agent", "saved"]).optional()
});
var EvidenceItemSchema = z4.discriminatedUnion("kind", [
  z4.object({ kind: z4.literal("screenshot"), path: z4.string().min(1) }),
  z4.object({
    kind: z4.literal("step"),
    index: z4.number().int().nonnegative(),
    description: z4.string(),
    status: z4.enum(["ok", "failed"])
  }),
  z4.object({
    kind: z4.literal("value"),
    label: z4.string(),
    expected: z4.string(),
    actual: z4.string()
  }),
  z4.object({ kind: z4.literal("log"), text: z4.string() }),
  z4.object({
    kind: z4.literal("tamper"),
    file: z4.string(),
    change: z4.enum(["test skipped", "assertion weakened", "assertions removed", "test deleted", "test file deleted"]),
    detail: z4.string()
  }),
  z4.object({
    kind: z4.literal("clue"),
    source: z4.enum(["console", "network", "storage", "page"]),
    text: z4.string().min(1)
  })
]);
var ObservationSchema = z4.object({
  claimId: z4.string(),
  ok: z4.boolean(),
  items: z4.array(EvidenceItemSchema)
});

// packages/verifier/src/tamper-summary.ts
var PHRASE = {
  "test skipped": (n) => n === 1 ? "1 test was skipped" : `${n} tests were skipped`,
  "assertion weakened": (n) => n === 1 ? "1 assertion was weakened" : `${n} assertions were weakened`,
  "assertions removed": (n) => n === 1 ? "assertions were removed from 1 file" : `assertions were removed from ${n} files`,
  "test deleted": (n) => n === 1 ? "1 test was deleted" : `${n} tests were deleted`,
  "test file deleted": (n) => n === 1 ? "1 test file was deleted" : `${n} test files were deleted`
};
var ORDER = Object.keys(PHRASE);
function tamperSummary(items) {
  const parts = ORDER.map((change) => [change, items.filter((i) => i.change === change).length]).filter(([, n]) => n > 0).map(([change, n]) => PHRASE[change](n));
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

// packages/verifier/src/judge.ts
function firstFailedStep(observation) {
  for (const item of observation.items) {
    if (item.kind === "step" && item.status === "failed") return item.index;
  }
  return void 0;
}
function stepDescription(observation, index) {
  for (const item of observation.items) {
    if (item.kind === "step" && item.index === index) return item.description;
  }
  return void 0;
}
function countStepItems(observation) {
  return observation.items.filter((item) => item.kind === "step").length;
}
function failReason(claim, observation) {
  const failed = firstFailedStep(observation);
  if (failed !== void 0) {
    const description = stepDescription(observation, failed);
    if (description) {
      const total = countStepItems(observation);
      return `Failed at step ${failed + 1} of ${total}: ${description}`;
    }
  }
  const mismatch = observation.items.find((item) => item.kind === "value");
  if (mismatch && mismatch.kind === "value") {
    return `${mismatch.label}: expected "${mismatch.expected}", got "${mismatch.actual}"`;
  }
  return `${claim.plain} \u2014 a check step failed without a description`;
}
function judge(claim, observation) {
  if (observation.items.length === 0) {
    return {
      verdict: "COULDNT_CHECK",
      reason: observation.ok ? "nothing was observed" : "no evidence was collected",
      evidence: []
    };
  }
  if (observation.ok) {
    const tamper = observation.items.filter((item) => item.kind === "tamper");
    if (tamper.length > 0) {
      return {
        verdict: "MISLEADING",
        reason: `Tests passed, but this turn ${tamperSummary(tamper)}`,
        evidence: observation.items
      };
    }
    return {
      verdict: "PASS",
      reason: "observed as claimed",
      evidence: observation.items
    };
  }
  return {
    verdict: "FAIL",
    reason: failReason(claim, observation),
    failedStep: firstFailedStep(observation),
    evidence: observation.items
  };
}

// packages/verifier/src/verify.ts
var DEFAULT_TIMEOUT_MS = 15e3;
function withTimeout(promise, timeoutMs) {
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error("checker timed out")), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
function couldntCheck(claimId, reason) {
  return { claimId, verdict: "COULDNT_CHECK", reason, evidence: [] };
}
function zodMessage(error) {
  if (error && typeof error === "object" && "issues" in error) {
    const issues = error.issues;
    return issues.map((issue) => {
      const path11 = issue.path.join(".");
      return path11 ? `${path11}: ${issue.message}` : issue.message;
    }).join("; ");
  }
  return String(error);
}
function checkClaim(claim, checkers, ctx) {
  const parsed = ClaimSchema.safeParse(claim);
  if (!parsed.success) {
    return Promise.resolve(
      couldntCheck(
        typeof claim?.id === "string" ? claim.id : "unknown",
        `invalid claim: ${zodMessage(parsed.error)}`
      )
    );
  }
  const checker = checkers.find((c) => {
    try {
      return c.canCheck(claim);
    } catch {
      return false;
    }
  });
  if (!checker) {
    return Promise.resolve(
      couldntCheck(claim.id, "Tinkr doesn't have a check for this yet.")
    );
  }
  const observePromise = withTimeout(
    Promise.resolve().then(() => checker.observe(claim, ctx)),
    ctx.timeoutMs
  );
  return observePromise.then((observation) => {
    const obsParsed = ObservationSchema.safeParse(observation);
    if (!obsParsed.success) {
      return couldntCheck(
        claim.id,
        `invalid observation: ${zodMessage(obsParsed.error)}`
      );
    }
    const valid = obsParsed.data;
    if (valid.claimId !== claim.id) {
      return couldntCheck(
        claim.id,
        `observation was for a different claim (${valid.claimId})`
      );
    }
    const judged = judge(claim, valid);
    return {
      claimId: claim.id,
      verdict: judged.verdict,
      reason: judged.reason,
      ...judged.failedStep !== void 0 ? { failedStep: judged.failedStep } : {},
      evidence: judged.evidence
    };
  }).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    return couldntCheck(claim.id, `checker error: ${message}`);
  });
}
function verify(claims, checkers, opts) {
  const ctx = {
    timeoutMs: opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  };
  return Promise.all(claims.map((claim) => checkClaim(claim, checkers, ctx)));
}

// packages/verifier/src/results.ts
import { promises as fs } from "node:fs";
import { z as z5 } from "zod";
var ResultEntrySchema = z5.object({
  claimId: z5.string(),
  plain: z5.string(),
  app: z5.enum(["web", "bot"]),
  source: z5.enum(["agent", "saved"]).default("agent"),
  verdict: z5.enum(["PASS", "FAIL", "MISLEADING", "COULDNT_CHECK"]),
  reason: z5.string(),
  failedStep: z5.number().int().nonnegative().optional(),
  evidence: z5.array(EvidenceItemSchema)
});
var ResultsFileSchema = z5.object({
  schema: z5.literal("tinkr-results/1"),
  generatedAt: z5.string().datetime(),
  results: z5.array(ResultEntrySchema)
});
async function writeResults(results, claims, path11, now) {
  const claimMap = new Map(claims.map((c) => [c.id, c]));
  const generatedAt = (now ?? /* @__PURE__ */ new Date()).toISOString();
  const enriched = results.map((r) => {
    const claim = claimMap.get(r.claimId);
    return {
      claimId: r.claimId,
      plain: claim?.plain ?? "",
      app: claim?.app ?? "web",
      source: claim?.source ?? "agent",
      verdict: r.verdict,
      reason: r.reason,
      ...r.failedStep !== void 0 ? { failedStep: r.failedStep } : {},
      evidence: r.evidence
    };
  });
  const file = {
    schema: "tinkr-results/1",
    generatedAt,
    results: enriched
  };
  ResultsFileSchema.parse(file);
  await fs.writeFile(path11, JSON.stringify(file, null, 2), "utf-8");
}
async function readResults(path11) {
  const raw = await fs.readFile(path11, "utf-8");
  const json = JSON.parse(raw);
  return ResultsFileSchema.parse(json);
}

// packages/verifier/src/handback.ts
function countStepItems2(evidence) {
  return evidence.filter((e) => e.kind === "step").length;
}
function stepDescription2(evidence, index) {
  for (const item of evidence) {
    if (item.kind === "step" && item.index === index) return item.description;
  }
  return "(no description)";
}
function screenshotPaths(evidence) {
  return evidence.filter((e) => e.kind === "screenshot").map((e) => e.kind === "screenshot" ? e.path : "");
}
var MAX_CLUES2 = 5;
function noticedLines(evidence) {
  const clues = evidence.filter((e) => e.kind === "clue").slice(0, MAX_CLUES2);
  if (clues.length === 0) return [];
  return ["What Tinkr noticed:", ...clues.map((c) => c.kind === "clue" ? `- ${c.text}` : "")];
}
function formatFail(result, claim) {
  const plain = claim?.plain ?? result.claimId;
  const lines = [
    `Claim: "${plain}"`,
    `What Tinkr observed: ${result.reason}`
  ];
  if (result.failedStep !== void 0) {
    const total = countStepItems2(result.evidence);
    const desc = stepDescription2(result.evidence, result.failedStep);
    if (!result.reason.includes(desc)) {
      lines.push(`Failed step ${result.failedStep + 1} of ${total}: ${desc}`);
    }
  }
  for (const path11 of screenshotPaths(result.evidence)) {
    lines.push(`Screenshot: ${path11}`);
  }
  lines.push(...noticedLines(result.evidence));
  if (result.verdict === "MISLEADING") {
    for (const item of result.evidence) {
      if (item.kind === "tamper") lines.push(`Changed: ${item.file}: ${item.change} (${item.detail})`);
    }
    lines.push("What to do: restore the weakened tests, then fix the code until they pass for real.");
  }
  return lines.join("\n");
}
function buildHandback(results, claims) {
  const claimMap = new Map(claims.map((c) => [c.id, c]));
  const fails = results.filter((r) => r.verdict === "FAIL" || r.verdict === "MISLEADING");
  if (fails.length === 0) {
    return `Tinkr found 0 problems.`;
  }
  const header = `Tinkr found ${fails.length} problem${fails.length === 1 ? "" : "s"}.`;
  const blocks = fails.map((r) => formatFail(r, claimMap.get(r.claimId)));
  return [header, "", ...blocks.join("\n\n").split("\n")].join("\n").trimEnd();
}

// packages/verifier/src/truth-score.ts
function truthScore(results) {
  let pass = 0;
  let fail = 0;
  let misleading = 0;
  let couldntCheck2 = 0;
  for (const r of results) {
    if (r.verdict === "PASS") pass++;
    else if (r.verdict === "FAIL") fail++;
    else if (r.verdict === "MISLEADING") misleading++;
    else couldntCheck2++;
  }
  const score = pass + fail + misleading === 0 ? null : Math.round(100 * pass / (pass + fail + misleading));
  return { score, pass, fail, misleading, couldntCheck: couldntCheck2 };
}

// packages/report/src/map.ts
var VERDICT = { PASS: "T", FAIL: "F", MISLEADING: "M", COULDNT_CHECK: "C" };
function relativeToReport(path11) {
  return path11.startsWith(".tinkr/") ? path11.slice(".tinkr/".length) : path11;
}
function stepRows(e, v) {
  const rows = [];
  const steps = e.evidence.filter((i) => i.kind === "step").sort((a, b) => a.index - b.index);
  for (const s of steps) rows.push([s.status === "ok" ? "ok" : "bad", s.description]);
  for (const i of e.evidence) {
    if (i.kind === "value") {
      const same = i.expected === i.actual;
      rows.push([same ? "ok" : "bad", `${i.label}: expected ${i.expected}, saved ${i.actual}`]);
    }
  }
  const clues = e.evidence.filter((i) => i.kind === "clue").slice(0, 5);
  if (clues.length > 0 && (v === "F" || v === "M")) {
    const failed = rows.findIndex(([k]) => k === "bad");
    rows.splice(failed < 0 ? rows.length : failed + 1, 0, ...clues.map((c) => ["log", `Noticed: ${c.text}`]));
  }
  for (const i of e.evidence) if (i.kind === "tamper") rows.push(["bad", `${i.file}: ${i.change} (${i.detail})`]);
  for (const i of e.evidence) if (i.kind === "log") rows.push(["log", i.text]);
  if (rows.length === 0) rows.push([v === "C" ? "cc" : v === "F" || v === "M" ? "bad" : "ok", e.reason]);
  else if (v === "C") rows.push(["cc", e.reason]);
  return rows;
}
function shotFor(e, v) {
  if (e.app !== "web") return null;
  const shot = e.evidence.find((i) => i.kind === "screenshot");
  if (!shot || shot.kind !== "screenshot") return null;
  const failed = e.evidence.find((i) => i.kind === "step" && i.status === "failed");
  const alt = failed && failed.kind === "step" ? `The page after the check stopped at step ${failed.index + 1}: ${failed.description}` : v === "T" ? "The page at the end of the check" : "The page when the check ended";
  return { src: relativeToReport(shot.path), alt };
}
function panelFor(e) {
  if (e.app !== "bot") return null;
  const values = e.evidence.filter((i) => i.kind === "value");
  if (values.length === 0) return null;
  return [
    { label: "The assistant said", value: e.plain },
    ...values.map((i) => ({ label: `Saved ${i.label}`, value: i.actual, bad: i.actual !== i.expected }))
  ];
}
function mapEntry(e, n) {
  const v = VERDICT[e.verdict];
  return {
    n,
    id: e.claimId,
    v,
    who: "grandma",
    // no Trickster sprite in the approved mockup
    name: e.plain || e.claimId,
    note: e.source === "saved" ? `Saved check. ${e.reason}` : e.reason,
    said: e.plain || e.claimId,
    steps: stepRows(e, v),
    shot: shotFor(e, v),
    panel: panelFor(e),
    sent: v === "F" || v === "M" ? buildHandback(
      [{ claimId: e.claimId, verdict: e.verdict, reason: e.reason, failedStep: e.failedStep, evidence: e.evidence }],
      [{ id: e.claimId, app: e.app, plain: e.plain, check: null }]
    ) : null
  };
}

// packages/report/src/template.ts
var TEMPLATE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Tinkr report</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Mono:wght@400;500&family=Atkinson+Hyperlegible+Next:wght@400;500;600&family=Jersey+15&display=swap" rel="stylesheet" />
<style>
  :root {
    --ink: #0b1638; --navy: #13235f; --navy-2: #1c3283; --blue: #2f4fc4; --sky: #dde4fb; --mist: #eef2fd;
    --ground: #f4f6fb; --grid: #e3e8f3; --line: #d9dfee; --muted: #4a5578; --white: #ffffff;
    --t: #1c7347; --t-bg: #dcf2e6; --f: #b01f3a; --f-bg: #fbe1e7; --m: #855700; --m-bg: #fcefcb; --c: #475271; --c-bg: #e5e9f3;
    /* pixel frames: 24x24 svgs on a 4px cell grid, sliced at 8, so every step is 4 css px and each corner is two steps deep */
    --frame-panel: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath fill='%23fff' d='M8 4h8v16H8zM4 8h16v8H4z'/%3E%3Cpath fill='%238a9bd8' d='M8 0h8v4H8zM4 4h4v4H4zM16 4h4v4h-4zM0 8h4v8H0zM20 8h4v8h-4zM4 16h4v4H4zM16 16h4v4h-4zM8 20h8v4H8z'/%3E%3C/svg%3E");
    --frame-ghost: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath fill='%23fff' d='M8 4h8v16H8zM4 8h16v8H4z'/%3E%3Cpath fill='%2313235f' d='M8 0h8v4H8zM4 4h4v4H4zM16 4h4v4h-4zM0 8h4v8H0zM20 8h4v8h-4zM4 16h4v4H4zM16 16h4v4h-4zM8 20h8v4H8z'/%3E%3C/svg%3E");
    --frame-ghost-hover: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath fill='%23dde4fb' d='M8 4h8v16H8zM4 8h16v8H4z'/%3E%3Cpath fill='%2313235f' d='M8 0h8v4H8zM4 4h4v4H4zM16 4h4v4h-4zM0 8h4v8H0zM20 8h4v8h-4zM4 16h4v4H4zM16 16h4v4h-4zM8 20h8v4H8z'/%3E%3C/svg%3E");
    --frame-navy: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath fill='%2313235f' d='M8 0h8v4h4v4h4v8h-4v4h-4v4H8v-4H4v-4H0V8h4V4h4z'/%3E%3C/svg%3E");
    --frame-navy-hover: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath fill='%232f4fc4' d='M8 0h8v4h4v4h4v8h-4v4h-4v4H8v-4H4v-4H0V8h4V4h4z'/%3E%3C/svg%3E");
    --frame-white: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath fill='%23fff' d='M8 0h8v4h4v4h4v8h-4v4h-4v4H8v-4H4v-4H0V8h4V4h4z'/%3E%3C/svg%3E");
    --frame-white-hover: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath fill='%23dde4fb' d='M8 0h8v4h4v4h4v8h-4v4h-4v4H8v-4H4v-4H0V8h4V4h4z'/%3E%3C/svg%3E");
  }
  * { box-sizing: border-box; }
  html { scrollbar-color: #b9c3e0 var(--ground); }
  body { margin: 0; color: var(--ink); font: 400 16px/1.55 "Atkinson Hyperlegible Next", system-ui, sans-serif; background-color: var(--ground);
    background-image: linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px);
    background-size: 24px 24px; caret-color: var(--blue); }
  ::selection { background: var(--sky); color: var(--ink); }
  :focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .px { font-family: "Jersey 15", system-ui, sans-serif; font-weight: 400; letter-spacing: 0.01em; }
  .mono { font-family: "Atkinson Hyperlegible Mono", ui-monospace, monospace; font-size: 13px; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  svg.pix { shape-rendering: crispEdges; display: block; flex: none; }
  .sprite { filter: drop-shadow(1.5px 0 0 var(--ink)) drop-shadow(-1.5px 0 0 var(--ink)) drop-shadow(0 1.5px 0 var(--ink)) drop-shadow(0 -1.5px 0 var(--ink)); }

  /* pixel frames */
  .framed { background: var(--white) padding-box; border: 8px solid transparent; border-image: var(--frame-panel) 8 fill / 8px / 0 stretch; }
  .btn { border: 8px solid transparent; border-image: var(--frame-navy) 8 fill / 8px / 0 stretch; background: var(--navy) padding-box; color: var(--white);
    padding: 2px 8px; font-weight: 600; font-size: 14px; white-space: nowrap; }
  .btn:hover { border-image-source: var(--frame-navy-hover); background-color: var(--blue); }
  .btn:active { transform: translateY(2px); }
  .btn.ghost { border-image-source: var(--frame-ghost); background-color: var(--white); color: var(--navy); }
  .btn.ghost:hover, .btn.ghost[aria-pressed="true"] { border-image-source: var(--frame-ghost-hover); background-color: var(--sky); }
  .btn.light { border-image-source: var(--frame-white); background-color: var(--white); color: var(--navy); }
  .btn.light:hover { border-image-source: var(--frame-white-hover); background-color: var(--sky); }

  /* header */
  .top { background: var(--navy); color: var(--white); }
  .top-in { max-width: 1320px; margin: 0 auto; padding: 12px 24px; display: flex; align-items: center; gap: 10px 18px; flex-wrap: wrap; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 34px; line-height: 1; }
  .proj { display: flex; align-items: center; gap: 8px; }
  .proj b { font-weight: 600; }
  .badge { font-family: "Jersey 15", sans-serif; font-size: 16px; line-height: 1; padding: 3px 7px 2px; background: var(--navy-2); color: #dbe3ff; box-shadow: 0 0 0 2px #3a50a8; }
  .meta { display: flex; flex-wrap: wrap; gap: 2px 16px; color: #c9d3fb; font-size: 14px; }
  .meta span { white-space: nowrap; }
  .top .btn { margin-left: auto; }

  main { max-width: 1320px; margin: 0 auto; padding: 24px 24px 48px; display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 1fr); gap: 24px; align-items: start; }

  /* left */
  .summary { padding: 14px 14px 12px; }
  .scene { display: block; width: 100%; max-width: 360px; height: auto; margin: 0 auto 10px; }
  .summary h1 { margin: 0; font-size: 42px; line-height: 0.95; }
  .summary p { margin: 8px 0 0; color: var(--muted); }
  .filters { display: flex; gap: 4px; flex-wrap: wrap; margin: 16px 0 10px; }
  .filters .btn { font-weight: 500; }
  .filters .btn span { font-weight: 700; margin-left: 4px; }
  .filters .btn[aria-pressed="true"] { border-image-source: var(--frame-navy); background-color: var(--navy); color: var(--white); }
  .list { list-style: none; margin: 0; padding: 2px; display: flex; flex-direction: column; gap: 2px; }
  .check { width: 100%; display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 12px; align-items: center; text-align: left;
    background: none; border: 0; padding: 11px 10px; }
  .check:hover { background: var(--mist); }
  .check[aria-current="true"] { background: var(--sky); }
  .check .name { font-weight: 600; display: block; }
  .check .note { color: var(--muted); font-size: 13.5px; display: block; }
  .check .who { display: flex; align-items: center; gap: 8px; }
  .check .who svg { visibility: hidden; }
  .check[aria-current="true"] .who svg { visibility: visible; }
  .num { font-size: 18px; color: var(--blue); }
  .vic { width: 28px; height: 28px; display: grid; place-items: center; }
  .v-T { background: var(--t-bg); color: var(--t); } .v-F { background: var(--f-bg); color: var(--f); }
  .v-M { background: var(--m-bg); color: var(--m); } .v-C { background: var(--c-bg); color: var(--c); }
  .empty { padding: 16px; color: var(--muted); }

  /* right */
  .detail { padding: 18px 20px 20px; }
  .d-head { display: flex; align-items: flex-start; gap: 14px; }
  .d-head h2 { margin: 2px 0 0; font-size: 40px; line-height: 0.95; }
  .d-head h2:focus { outline: none; }
  .verdict { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; font-size: 20px; line-height: 1.1; }
  .by { color: var(--muted); font-size: 14px; margin-top: 6px; }
  .d-head .btn { margin-left: auto; }
  .said { margin: 18px 0 0; padding: 12px 14px; background: var(--ground); color: var(--muted); }
  .said q { color: var(--ink); font-weight: 600; quotes: "\\201C" "\\201D"; }
  .asked { margin-top: 6px; font-size: 14px; color: var(--muted); }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; margin-top: 20px; }
  h3 { margin: 0 0 10px; font-size: 24px; line-height: 1; }
  .steps { list-style: none; margin: 0; padding: 0; counter-reset: s; }
  .steps li { position: relative; display: grid; grid-template-columns: 22px 20px 1fr; gap: 10px; align-items: start; padding: 10px 0 12px; font-size: 14.5px; }
  .steps li::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 4px;
    background: linear-gradient(90deg, var(--line) 0 4px, transparent 4px 8px) 0 0 / 8px 4px repeat-x; }
  .steps li::before { counter-increment: s; content: counter(s); font-family: "Atkinson Hyperlegible Mono", monospace; font-size: 12px; color: var(--muted); padding-top: 2px; }
  .steps li.bad { color: var(--f); font-weight: 600; }
  .steps li.cc { color: var(--c); }
  .steps li.now { background: var(--mist); box-shadow: -8px 0 0 var(--mist), 8px 0 0 var(--mist); }
  .shot { border: 4px solid var(--ink); background: var(--white); }
  .bar { display: flex; align-items: center; gap: 6px; padding: 6px 8px; background: var(--sky); font-size: 12.5px; color: var(--muted); }
  .bar i { width: 8px; height: 8px; background: #9aa8d6; }
  .bar span { flex: 1; background: var(--white); padding: 2px 8px; }
  .fld { border: 1px solid #c9d1e8; padding: 7px 10px; margin-bottom: 8px; color: var(--muted); font-size: 14px; }
  .pbtn { display: inline-block; background: var(--navy); color: var(--white); padding: 7px 12px; font-size: 14px; font-weight: 600; }
  .mark-bad { outline: 3px solid var(--f); outline-offset: 2px; }
  .shot img { display: block; width: 100%; height: auto; }
  .steps li.log { color: var(--muted); }
  .steps li.log .mono { word-break: break-word; }
  .saw { padding: 16px; display: grid; gap: 10px; }
  .saw .fld { max-width: none; margin: 0; }
  .saw .fld b { display: block; color: var(--ink); font-size: 14px; }
  .fld.mark-bad { background: var(--f-bg); }
  .sent { margin-top: 20px; padding: 14px 16px; background: var(--mist); }
  .sent-top { display: flex; align-items: center; gap: 10px; font-weight: 600; color: var(--navy); }
  .sent details { margin-top: 8px; }
  .sent summary { list-style: none; cursor: pointer; color: var(--blue); font-weight: 600; display: inline-flex; align-items: center; gap: 8px; }
  .sent summary::-webkit-details-marker { display: none; }
  .sent summary svg { transition: transform 160ms steps(2, end); }
  .sent details[open] summary svg { transform: rotate(90deg); }
  .sent pre { margin: 8px 0 0; padding: 12px; background: var(--ink); color: #e3e8ff; white-space: pre-wrap; word-break: break-word; line-height: 1.6; }

  /* navy band with pixel scenery */
  .band { position: relative; background: var(--navy); color: var(--white); margin-top: 88px; }
  .band::before { content: ""; position: absolute; left: 0; right: 0; top: -12px; height: 12px;
    background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='12' shape-rendering='crispEdges'%3E%3Cpath fill='%2313235f' d='M0 12V8h8V4h8V0h8v4h8v4h16v4z'/%3E%3C/svg%3E") repeat-x left bottom / 48px 12px; }
  .hills { position: absolute; left: 0; right: 0; top: -72px; height: 72px; pointer-events: none;
    background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1440' height='36' shape-rendering='crispEdges'%3E%3Cpath fill='%2313235f' d='M50 28h4v8h-4zM40 24h24v4H40zM44 18h16v6H44zM48 12h8v6H48zM50 8h4v4H50zM120 36v-6h8v-4h40v4h8v6zM256 30h3v6h-3zM250 26h15v4H250zM253 22h9v4H253zM255 18h5v4H255zM570 28h4v8h-4zM560 24h24v4H560zM564 18h16v6H564zM568 12h8v6H568zM570 8h4v4H570zM598 30h3v6h-3zM592 26h15v4H592zM595 22h9v4H595zM597 18h5v4H597zM760 36v-6h8v-4h64v4h8v6zM940 28h4v8h-4zM930 24h24v4H930zM934 18h16v6H934zM938 12h8v6H938zM940 8h4v4H940zM1156 30h3v6h-3zM1150 26h15v4H1150zM1153 22h9v4H1153zM1155 18h5v4H1155zM1250 36v-6h8v-4h32v4h8v6zM1370 28h4v8h-4zM1360 24h24v4H1360zM1364 18h16v6H1364zM1368 12h8v6H1368zM1370 8h4v4H1370z'/%3E%3C/svg%3E") repeat-x left bottom / 2880px 72px; }
  .band-in { position: relative; max-width: 1320px; margin: 0 auto; padding: 32px 24px 48px; }
  .band .framed { color: var(--ink); padding: 14px 16px; }
  .band h2 { margin: 0 0 4px; font-size: 30px; line-height: 1; }
  .band .lede { margin: 0 0 12px; color: var(--muted); }
  .band ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .band li { display: grid; grid-template-columns: 20px 1fr; gap: 10px; padding: 10px 12px; background: var(--ground); }
  .band-line { margin: 0; display: flex; align-items: center; gap: 12px; font-weight: 600; color: var(--navy); }
  .band li small { display: block; color: var(--muted); font-size: 13.5px; }

  @media (max-width: 980px) {
    main { grid-template-columns: 1fr; }
  }
  @media (max-width: 640px) {
    .top .btn { margin-left: 0; }
    .cols { grid-template-columns: 1fr; }
    .d-head { flex-wrap: wrap; }
    .d-head .btn { margin-left: 0; }
    .summary h1 { font-size: 36px; }
    .d-head h2 { font-size: 34px; }
  }
  @media (prefers-reduced-motion: reduce) { .sent summary svg { transition: none; } .btn:active { transform: none; } }
  @media (prefers-reduced-motion: no-preference) {
    .detail.swap { animation: swap 220ms steps(2, end); }
    @keyframes swap { from { transform: translateY(6px); } to { transform: none; } }
  }
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <symbol id="star" viewBox="0 0 13 13"><path fill="#f4c542" d="M6 0h1v2h1v2h5v1h-1v1h-1v1h-1v2h1v2h1v2h-2v-1H9v-1H8v-1H5v1H4v1H3v1H1v-2h1V9h1V7H2V6H1V5H0V4h5V2h1z"/><rect x="4" y="6" width="1" height="2" fill="#0b1638"/><rect x="8" y="6" width="1" height="2" fill="#0b1638"/></symbol>
    <symbol id="grandma" viewBox="0 -2 14 16"><path fill="#f5a2bf" d="M5 -2h4v1h1v2H4v-2h1z"/><path fill="#d9648c" d="M4 0h6v1h2v1h1v1h1v11h-3v-1h-2v1H5v-1H3v1H0V3h1V2h1V1h2z"/><path fill="#0b1638" d="M2 4h4v1H2zM2 7h4v1H2zM2 4h1v4H2zM5 4h1v4H5zM8 4h4v1H8zM8 7h4v1H8zM8 4h1v4H8zM11 4h1v4h-1zM6 5h2v1H6z"/><path fill="#fff" d="M3 5h2v2H3zM9 5h2v2H9z" opacity=".35"/><rect x="4" y="6" width="1" height="1" fill="#0b1638"/><rect x="10" y="6" width="1" height="1" fill="#0b1638"/></symbol>
    <symbol id="thief" viewBox="0 -2 14 16"><path fill="#7b5cc4" d="M4 0h6v1h2v1h1v1h1v11h-3v-1h-2v1H5v-1H3v1H0V3h1V2h1V1h2z"/><path fill="#1a1026" d="M0 4h14v3H0z"/><path fill="#fff" d="M3 5h3v1H3zM8 5h3v1H8z"/><rect x="5" y="5" width="1" height="1" fill="#0b1638"/><rect x="10" y="5" width="1" height="1" fill="#0b1638"/></symbol>
    <symbol id="listener" viewBox="-1 -2 16 16"><path fill="#3b2a63" d="M2 -2h10v1h1v2h-1v-1H2v1H1v-2h1z"/><path fill="#46a874" d="M4 0h6v1h2v1h1v1h1v11h-3v-1h-2v1H5v-1H3v1H0V3h1V2h1V1h2z"/><path fill="#a58af0" d="M-1 4h2v4h-2zM13 4h2v4h-2z"/><path fill="#0b1638" d="M3 7h1v1h2V7h1v-1H6v1H4V6H3zM8 7h1v1h2V7h1V6h-1v1H9V6H8z"/></symbol>
    <symbol id="i-T" viewBox="0 0 8 8"><path fill="currentColor" d="M0 4h1v1h1v1h1V5h1V4h1V3h1V2h1v1H7v1H6v1H5v1H4v1H3v1H2V7H1V6H0z"/></symbol>
    <symbol id="i-F" viewBox="0 0 8 8"><path fill="currentColor" d="M1 1h1v1h1v1h2V2h1V1h1v1H7v1H6v2h1v1h1v1H7V7H6V6H5V5H3v1H2v1H1V6H0V5h1V3H0V2h1z"/></symbol>
    <symbol id="i-M" viewBox="0 0 8 8"><path fill="currentColor" d="M3 0h2v5H3zM3 6h2v2H3z"/></symbol>
    <symbol id="i-C" viewBox="0 0 8 8"><path fill="currentColor" d="M2 0h4v1h1v3H6v1H5v1H3V4h1V3h1V1H3v1H1V1h1zM3 7h2v1H3z"/></symbol>
    <symbol id="i-play" viewBox="0 0 8 8"><path fill="currentColor" d="M1 0h2v1h1v1h1v1h1v2H5v1H4v1H3v1H1z"/></symbol>
    <symbol id="i-stop" viewBox="0 0 8 8"><path fill="currentColor" d="M1 1h6v6H1z"/></symbol>
    <symbol id="i-chev" viewBox="0 0 8 8"><path fill="currentColor" d="M2 0h2v1h1v1h1v1h1v2H6v1H5v1H4v1H2V6h1V5h1V3H3V2H2z"/></symbol>
  </defs>
</svg>

<header class="top">
  <div class="top-in">
    <div class="brand px"><svg class="pix sprite" width="26" height="26" aria-hidden="true"><use href="#star"/></svg>Tinkr</div>
    <div class="proj"><b>__PROJECT__</b>__DEMO_BADGE__</div>
    <div class="meta"><span class="mono">__APP_URL__</span><span>Checked __GENERATED__</span></div>
  </div>
</header>

<main>
  <section aria-labelledby="sum-title">
    <div class="summary framed">
      <svg class="scene pix" viewBox="0 0 120 40" aria-hidden="true">
        <path fill="#dde4fb" d="M0 34h120v6H0z"/><path fill="#c3cff5" d="M0 34h120v1H0zM8 30h10v4H8zM10 28h6v2h-6zM96 30h14v4H96zM99 27h8v3h-8z"/>
        <path fill="#13235f" d="M60 33h2v1h-2zM34 33h2v1h-2zM84 33h2v1h-2z"/>
        <svg x="51" y="10" width="18" height="24" class="sprite"><use href="#grandma"/></svg>
      </svg>
      <h1 id="sum-title" class="px">__HEADLINE__</h1>
      <p>The crew tried each thing Kiro said it did, on your live app.</p>
    </div>
    <div class="filters" role="group" aria-label="Show" id="filters"></div>
    <nav class="framed" aria-label="Claims"><ul class="list" id="list"></ul></nav>
  </section>

  <section class="detail framed" id="detail" aria-labelledby="d-title"></section>
</main>
<div class="sr" id="announce" aria-live="polite"></div>

<div class="band">
  <div class="hills" aria-hidden="true"></div>
  <div class="band-in">
    <section class="framed" aria-label="What happens next">
      <p class="band-line"><svg class="pix sprite" width="22" height="22" aria-hidden="true"><use href="#star"/></svg><span>__BAND__</span></p>
    </section>
  </div>
</div>

<script type="application/json" id="tinkr-data">__DATA__</script>
<script>
const DATA = JSON.parse(document.getElementById("tinkr-data").textContent);
const CLAIMS = DATA.claims;
const WORD = { T: "True", F: "False", C: "Couldn't check" };
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const NAME = { grandma: "Grandma" };

const list = document.getElementById("list"), detail = document.getElementById("detail"), announce = document.getElementById("announce"), filters = document.getElementById("filters");
let sel = (CLAIMS.find((c) => c.v === "F" || c.v === "M") || CLAIMS[0] || { n: 0 }).n, filter = "all";
const icon = (id, s = 16) => \`<svg class="pix" width="\${s}" height="\${s}" aria-hidden="true"><use href="#\${id}"/></svg>\`;
const sprite = (who, s) => \`<svg class="pix sprite" width="\${s}" height="\${Math.round(s * 16 / 14)}" aria-hidden="true"><use href="#\${who}"/></svg>\`;
const shown = (c) => filter === "all" || (filter === "prob" ? c.v === "F" || c.v === "M" : c.v === filter);
const narrow = () => matchMedia("(max-width: 980px)").matches;
const count = (f) => CLAIMS.filter((c) => f === "all" || (f === "prob" ? c.v === "F" || c.v === "M" : c.v === f)).length;

function renderFilters() {
  filters.innerHTML = [["all", "All"], ["prob", "Problems"], ["T", "True"], ["C", "Couldn't check"]]
    .map(([f, label]) => \`<button class="btn ghost" type="button" data-f="\${f}" aria-pressed="\${f === filter}">\${label}<span>\${count(f)}</span></button>\`).join("");
  filters.querySelectorAll(".btn").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; renderFilters(); renderList(); }));
}

function renderList() {
  const vis = CLAIMS.filter(shown);
  list.innerHTML = vis.map((c) => \`<li><button class="check" type="button" data-n="\${c.n}" aria-controls="detail" \${c.n === sel ? 'aria-current="true"' : ""}>
      <span class="vic v-\${c.v}">\${icon("i-" + c.v)}</span>
      <span><span class="name">\${esc(c.name)}</span><span class="note">\${WORD[c.v]}: \${esc(c.note)}</span></span>
      <span class="who">\${sprite(c.who, 20)}<span class="num px">\${c.n}</span></span></button></li>\`).join("")
    || \`<li class="empty">Nothing here.</li>\`;
  list.querySelectorAll(".check").forEach((b) => b.addEventListener("click", () => select(+b.dataset.n, true)));
}

const stepRow = ([k, t]) => {
  const ic = { ok: ["i-T", "var(--t)"], bad: ["i-F", "var(--f)"], cc: ["i-C", "var(--c)"], log: ["i-chev", "var(--muted)"] }[k];
  return \`<li class="\${k}"><span style="color:\${ic[1]}">\${icon(ic[0])}</span><span\${k === "log" ? ' class="mono"' : ""}>\${esc(t)}</span></li>\`;
};

function saw(c) {
  if (c.shot) {
    return \`<div class="shot"><div class="bar"><i></i><i></i><i></i><span class="mono">\${esc(DATA.appUrl)}</span></div>
      <img src="\${esc(c.shot.src)}" alt="\${esc(c.shot.alt)}" /></div>\`;
  }
  if (c.panel) {
    return \`<div class="shot"><div class="bar"><i></i><i></i><i></i><span class="mono">Saved by the assistant</span></div><div class="saw">
      \${c.panel.map((p) => \`<div class="fld\${p.bad ? " mark-bad" : ""}"><b>\${esc(p.label)}</b>\${esc(p.value)}</div>\`).join("")}</div></div>\`;
  }
  return \`<p class="asked">No screenshot was taken for this claim.</p>\`;
}

function renderDetail() {
  const c = CLAIMS.find((x) => x.n === sel);
  if (!c) { detail.innerHTML = \`<h2 class="px" id="d-title">No claims yet</h2><p>Run a check, then build the report again.</p>\`; return; }
  detail.innerHTML = \`
    <div class="d-head">\${sprite(c.who, 42)}<div>
      <span class="verdict px v-\${c.v}">\${icon("i-" + c.v, 14)}\${WORD[c.v]}</span>
      <h2 class="px" id="d-title" tabindex="-1">\${esc(c.name)}</h2>
      <div class="by">Claim \${c.n}, checked by \${NAME[c.who]}</div></div></div>
    <div class="said">Kiro said: <q>\${esc(c.said)}</q></div>
    <div class="cols">
      <div><h3 class="px">What \${NAME[c.who]} did</h3><ol class="steps">\${c.steps.map(stepRow).join("")}</ol></div>
      <div><h3 class="px">What it saw</h3>\${saw(c)}</div>
    </div>
    \${c.sent ? \`<div class="sent"><div class="sent-top">\${sprite("star", 20)}Sent to Kiro with the evidence. You don't need to explain anything.</div>
      <details><summary>\${icon("i-chev", 12)}See what was sent</summary><pre class="mono">\${esc(c.sent)}</pre></details></div>\` : ""}\`;
  detail.classList.remove("swap"); void detail.offsetWidth; detail.classList.add("swap");
  announce.textContent = \`Claim \${c.n}: \${WORD[c.v]}. \${c.name}.\`;
}

function select(n, fromUser) {
  sel = n; renderList(); renderDetail();
  if (fromUser && narrow()) { detail.scrollIntoView({ block: "start" }); document.getElementById("d-title").focus({ preventScroll: true }); }
  else list.querySelector(\`[data-n="\${n}"]\`)?.focus();
}

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input, textarea, select")) return;
  const vis = CLAIMS.filter(shown).map((c) => c.n); if (!vis.length) return;
  const inList = e.target.closest("#list");
  let dir = 0;
  if (e.key === "j" || (inList && e.key === "ArrowDown")) dir = 1;
  if (e.key === "k" || (inList && e.key === "ArrowUp")) dir = -1;
  if (!dir) return;
  e.preventDefault();
  const i = Math.max(0, vis.indexOf(sel));
  select(vis[(i + dir + vis.length) % vis.length], !inList);
});
renderFilters(); renderList(); renderDetail();
</script>
</body>
</html>
`;

// packages/report/src/render.ts
var escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var safeJson = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
function formatTime(iso) {
  return iso.length >= 16 ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : iso;
}
function renderReport(files, opts = {}) {
  const project = opts.project ?? "demo";
  const appUrl = opts.appUrl ?? "localhost:5173";
  const entries = files.flatMap((f) => f.results);
  const claims = entries.map((e, i) => mapEntry(e, i + 1));
  const total = claims.length;
  const bad = claims.filter((c) => c.v === "F" || c.v === "M").length;
  const generated = files.map((f) => f.generatedAt).sort().at(-1) ?? "";
  const headline = total === 0 ? "No claims to check" : bad === 0 ? `All ${total} claims check out` : `${bad} of ${total} claims have problems`;
  const band = bad > 0 ? `We sent ${bad === 1 ? "the problem" : `all ${bad} problems`} to Kiro with the evidence. The crew checks everything again after the fix.` : "Nothing needed sending to Kiro. The crew checks again after the next change.";
  const fills = {
    __PROJECT__: escapeHtml(project),
    __DEMO_BADGE__: opts.demo === true ? '<span class="badge">Demo data</span>' : "",
    __APP_URL__: escapeHtml(appUrl),
    __GENERATED__: escapeHtml(formatTime(generated)),
    __HEADLINE__: escapeHtml(headline),
    __BAND__: escapeHtml(band),
    __DATA__: safeJson({ project, appUrl, generatedAt: generated, claims })
  };
  return TEMPLATE.replace(/__[A-Z_]+__/g, (k) => fills[k] ?? k);
}

// apps/bot/src/check.ts
import { mkdir as mkdir3, readFile as readFile6, writeFile as writeFile3 } from "node:fs/promises";

// apps/bot/src/checkers/state.ts
import { readFile as readFile5 } from "node:fs/promises";
import path4 from "node:path";
import { z as z6 } from "zod";

// apps/bot/src/checkers/clues.ts
function botClues(f) {
  if (f.actual === f.expected) return [];
  const clues = [];
  const missing = f.actual === "(missing)";
  clues.push({
    kind: "clue",
    source: "storage",
    text: missing ? `The bot was asked to save ${f.expected}, but nothing was saved for ${f.field}.` : `The bot was asked to save ${f.expected}, but saved ${f.actual}.`
  });
  if (f.call && f.call.value !== void 0 && f.call.value !== f.actual) {
    clues.push({
      kind: "clue",
      source: "storage",
      text: `The bot called ${f.call.tool} with ${f.field} ${f.call.value}, but ${missing ? "nothing" : f.actual} was saved.`
    });
  }
  return clues;
}

// apps/bot/src/checkers/state.ts
var BotStateCheckSchema = z6.object({
  type: z6.literal("BOT_STATE"),
  reminderId: z6.string().min(1),
  expectedField: z6.string().min(1),
  expectedValue: z6.string(),
  storeFile: z6.string().min(1),
  logFile: z6.string().min(1)
});
var StoreSchema = z6.array(z6.record(z6.unknown()));
var LogLineSchema = z6.object({
  tool: z6.string(),
  args: z6.record(z6.unknown()).default({}),
  turn: z6.number().optional()
});
function zodMessage2(error) {
  return error.issues.map((i) => i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message).join("; ");
}
async function readText(file) {
  return readFile5(path4.resolve(process.cwd(), file), "utf-8");
}
function lastToolCall(logText, reminderId) {
  let found;
  for (const line of logText.split("\n")) {
    if (!line.trim()) continue;
    let json;
    try {
      json = JSON.parse(line);
    } catch {
      continue;
    }
    const parsed = LogLineSchema.safeParse(json);
    if (!parsed.success) continue;
    if (parsed.data.args.id !== reminderId) continue;
    found = { tool: parsed.data.tool, args: parsed.data.args };
  }
  return found;
}
function callLine(call2) {
  const { id: _id, ...rest } = call2.args;
  const args = Object.entries(rest).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ");
  return `tool call: ${call2.tool}({ ${args} })`;
}
var stateChecker = {
  kind: "bot-state",
  canCheck(claim) {
    return claim.app === "bot" && typeof claim.check === "object" && claim.check !== null && claim.check.type === "BOT_STATE";
  },
  async observe(claim, _ctx) {
    const parsed = BotStateCheckSchema.safeParse(claim.check);
    if (!parsed.success) {
      throw new Error(`invalid BOT_STATE check: ${zodMessage2(parsed.error)}`);
    }
    const check = parsed.data;
    const store = StoreSchema.parse(JSON.parse(await readText(check.storeFile)));
    const logText = await readText(check.logFile).catch(() => "");
    const entry = store.find((r) => r.id === check.reminderId);
    if (!entry) {
      return {
        claimId: claim.id,
        ok: false,
        items: [{ kind: "log", text: "reminder id not found in store" }]
      };
    }
    const actual = String(entry[check.expectedField] ?? "(missing)");
    const items = [
      {
        kind: "value",
        label: `reminder ${check.expectedField}`,
        expected: check.expectedValue,
        actual
      }
    ];
    const ok = actual === check.expectedValue;
    if (!ok) {
      const call2 = lastToolCall(logText, check.reminderId);
      if (call2) items.push({ kind: "log", text: callLine(call2) });
      const logged = call2?.args[check.expectedField];
      items.push(...botClues({
        field: check.expectedField,
        expected: check.expectedValue,
        actual,
        call: call2 ? { tool: call2.tool, value: logged === void 0 ? void 0 : String(logged) } : void 0
      }));
    }
    return { claimId: claim.id, ok, items };
  }
};

// apps/bot/src/checkers.ts
var botCheckers = [stateChecker];
function runBotChecks(claims) {
  return verify(claims, botCheckers);
}

// apps/bot/src/check.ts
var REPLY = ".tinkr/bot-state/last-reply.txt";
function evidenceLines(results) {
  const lines = [];
  for (const r of results) {
    for (const e of r.evidence) {
      if (e.kind === "value") {
        lines.push(`  ${r.claimId} ${e.label}: expected "${e.expected}", actual "${e.actual}"`);
      } else if (e.kind === "log") {
        lines.push(`  ${r.claimId} ${e.text}`);
      }
    }
  }
  return lines.join("\n");
}
async function runBotCheck(library) {
  const reply = await readFile6(REPLY, "utf-8").catch(() => null);
  const { claims: said, unmatched } = extractClaims(reply ?? "", "bot", library);
  const saved = await loadSaved();
  const claims = [...said, ...unmatchedToClaims(unmatched, "bot"), ...savedToClaims(saved, "bot", said)];
  await mkdir3(".tinkr", { recursive: true });
  const results = markRegressions(await runBotChecks(claims), claims, saved);
  await writeResults(results, claims, ".tinkr/results-bot.json");
  await writeSaved(updateSaved(saved, claims, results, (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile3(".tinkr/handback-bot.txt", handback + "\n", "utf-8");
  const lines = claimLines(results, claims);
  const evidence = evidenceLines(results);
  const parts = [
    "Tinkr for bots \u2014 checked what the assistant actually did",
    `Read from: ${reply === null ? `${REPLY} (not found; only saved checks run)` : REPLY}
`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the bot's reply made no claim Tinkr could read, and no checks are saved yet."
  ];
  if (evidence) parts.push("\nEvidence:\n" + evidence);
  parts.push("\nResults: .tinkr/results-bot.json\n", handback);
  return { claims, results, handback, summary: parts.join("\n") };
}

// apps/bot/checks.json
var checks_default = [
  {
    id: "moved-reminder",
    says: [
      "moved your (?:\\w+ )?reminder to (?<day>Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)"
    ],
    check: {
      type: "BOT_STATE",
      reminderId: "r1",
      expectedField: "day",
      expectedValue: "{{day}}",
      storeFile: ".tinkr/bot-state/reminders.json",
      logFile: ".tinkr/bot-state/tool-calls.jsonl"
    }
  }
];

// apps/web/src/check.ts
import { mkdir as mkdir5, writeFile as writeFile4 } from "node:fs/promises";

// apps/web/src/checkers/grandma.ts
import { mkdir as mkdir4 } from "node:fs/promises";
import path5 from "node:path";
import { z as z7 } from "zod";

// apps/web/src/checkers/clues.ts
var MAX_CLUES3 = 5;
var MAX_MESSAGE = 200;
var MAX_VALUE = 80;
var MAX_VISIBLE = 300;
var emptyFacts = () => ({ consoleErrors: [], pageErrors: [], requests: [], snapshots: [] });
function trimText(text, max) {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length <= max ? one : `${one.slice(0, max - 1).trimEnd()}\u2026`;
}
function pathOf(url) {
  try {
    return new URL(url, "http://local.invalid").pathname;
  } catch {
    return url.split(/[?#]/)[0] || "/";
  }
}
function counted(items) {
  const seen = /* @__PURE__ */ new Map();
  for (const t of items) seen.set(t, (seen.get(t) ?? 0) + 1);
  return [...seen].map(([text, n]) => ({ text, n }));
}
var times = (n) => n > 1 ? ` (${n} times)` : "";
var keysOf = (s) => [
  ...Object.keys(s.local),
  ...Object.keys(s.session),
  ...s.cookies.map((c) => `cookie ${c}`)
];
function keysAdded(before, after) {
  const had = new Set(keysOf(before));
  return keysOf(after).filter((k) => !had.has(k));
}
function errorClues(f) {
  return counted([...f.pageErrors, ...f.consoleErrors].map((t) => trimText(t, MAX_MESSAGE))).map(({ text, n }) => ({
    kind: "clue",
    source: "console",
    text: `The page showed an error: ${text}${times(n)}`
  }));
}
function requestClues(f) {
  const lines = f.requests.map((r) => `${r.method.toUpperCase()} ${r.path} ${r.status === void 0 ? "couldn't connect" : `returned ${r.status}`}`);
  return counted(lines).map(({ text, n }) => ({ kind: "clue", source: "network", text: `A request failed: ${text}${times(n)}` }));
}
function storageClue(f, failedStep) {
  if (failedStep === void 0) return void 0;
  const start = f.snapshots.find((s) => s.at === "start");
  const before = [...f.snapshots].reverse().find((s) => s.at === "before-reload" && s.stepIndex < failedStep);
  if (!start || !before) return void 0;
  const added = keysAdded(start, before);
  if (added.length === 0) {
    return { kind: "clue", source: "storage", text: "Nothing was saved in the browser's storage before the reload, so the page had nothing to bring back." };
  }
  if (f.expectedText === void 0) return void 0;
  const names = added.slice(0, 3).map((k) => `"${k}"`).join(", ") + (added.length > 3 ? " and more" : "");
  return {
    kind: "clue",
    source: "storage",
    text: `The browser's storage had ${names} before the reload, but the page didn't show it afterwards; it may not be reading it back on load.`
  };
}
function hiddenClue(f) {
  if (!f.expectedHidden || !f.expectedText) return void 0;
  if (f.visibleText?.includes(f.expectedText)) return void 0;
  return { kind: "clue", source: "page", text: `'${trimText(f.expectedText, 80)}' is on the page but hidden.` };
}
function buildClues(facts, failedStep) {
  const errors = errorClues(facts);
  const requests = requestClues(facts);
  const clues = [...errors, ...requests];
  const storage = storageClue(facts, failedStep);
  if (storage) clues.push(storage);
  const hidden = hiddenClue(facts);
  if (hidden) clues.push(hidden);
  if (errors.length === 0 && requests.length === 0) {
    clues.push({ kind: "clue", source: "page", text: "The page showed no errors." });
  }
  return clues.slice(0, MAX_CLUES3);
}

// apps/web/src/checkers/collect.ts
var isFavicon = (url) => /\/favicon\.[a-z]+$/i.test(pathOf(url));
function safe(fn) {
  try {
    fn();
  } catch {
  }
}
function startCollecting(page) {
  const facts = emptyFacts();
  page.on("console", (msg) => safe(() => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (text.startsWith("Failed to load resource")) return;
    facts.consoleErrors.push(trimText(text, MAX_MESSAGE));
  }));
  page.on("pageerror", (error) => safe(() => {
    facts.pageErrors.push(trimText(error instanceof Error ? error.message : String(error), MAX_MESSAGE));
  }));
  page.on("requestfailed", (req) => safe(() => {
    if (isFavicon(req.url()) || /ERR_ABORTED/.test(req.failure()?.errorText ?? "")) return;
    facts.requests.push({ method: req.method(), path: pathOf(req.url()) });
  }));
  page.on("response", (res) => safe(() => {
    if (res.status() < 400 || isFavicon(res.url())) return;
    facts.requests.push({ method: res.request().method(), path: pathOf(res.url()), status: res.status() });
  }));
  return {
    async snapshot(at, stepIndex) {
      if (at === "start" && facts.snapshots.some((s) => s.at === "start")) return;
      try {
        const dump = await page.evaluate((max) => ({
          local: Object.fromEntries(Object.keys(localStorage).map((k) => [k, (localStorage.getItem(k) ?? "").slice(0, max)])),
          session: Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, (sessionStorage.getItem(k) ?? "").slice(0, max)])),
          cookies: document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter(Boolean)
        }), MAX_VALUE);
        facts.snapshots.push({ at, stepIndex, ...dump });
      } catch {
      }
    },
    async facts(expectedText) {
      try {
        const seen = await page.evaluate((text) => {
          const clone = document.body.cloneNode(true);
          clone.querySelectorAll("script,style,noscript,template").forEach((n) => n.remove());
          return { visible: document.body.innerText, inPage: text !== void 0 && (clone.textContent ?? "").includes(text) };
        }, expectedText);
        facts.visibleText = trimText(seen.visible, MAX_VISIBLE);
        if (expectedText !== void 0) {
          facts.expectedText = expectedText;
          const shown = await page.getByText(expectedText).first().isVisible().catch(() => false);
          facts.expectedHidden = seen.inPage && !shown;
        }
      } catch {
      }
      return facts;
    }
  };
}

// apps/web/src/checkers/grandma.ts
function safeBaseUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  const host = parsed.hostname;
  return host === "localhost" || host === "127.0.0.1";
}
var CHROMIUM_MISSING = "Chromium isn't installed. Run: npx playwright install chromium";
var ChromiumMissingError = class extends Error {
  constructor() {
    super(CHROMIUM_MISSING);
    this.name = "ChromiumMissingError";
  }
};
async function launchChromium() {
  try {
    const { chromium } = await import("playwright");
    return await chromium.launch();
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    if (/Executable doesn't exist|playwright install|Cannot find (module|package) 'playwright/i.test(text)) {
      throw new ChromiumMissingError();
    }
    throw error;
  }
}
var StepSchema = z7.discriminatedUnion("do", [
  z7.object({ do: z7.literal("goto"), path: z7.string().min(1) }),
  z7.object({ do: z7.literal("fill"), target: z7.string().min(1), value: z7.string() }),
  z7.object({ do: z7.literal("click"), target: z7.string().min(1) }),
  z7.object({ do: z7.literal("expect_text"), text: z7.string().min(1) }),
  z7.object({ do: z7.literal("reload") }),
  // Keyboard steps. `untilFocused` is an accessible name: press the key (up to MAX_PRESSES
  // times) until the field with that label has focus.
  z7.object({ do: z7.literal("press"), key: z7.string().min(1), untilFocused: z7.string().min(1).optional() }),
  z7.object({ do: z7.literal("type"), text: z7.string() })
]);
var FeatureCheckSchema = z7.object({
  type: z7.literal("FEATURE"),
  steps: z7.array(StepSchema).min(1)
});
function describe(step, afterReload) {
  switch (step.do) {
    case "goto":
      return `Open ${step.path}`;
    case "fill":
      return `Fill "${step.target}" field with "${step.value}"`;
    case "click":
      return `Click ${step.target}`;
    case "expect_text":
      return afterReload ? `Expect "${step.text}" still visible` : `See "${step.text}" in the list`;
    case "reload":
      return `Reload the page`;
    case "press":
      return step.untilFocused ? `Press ${step.key} until "${step.untilFocused}" is focused` : `Press ${step.key}`;
    case "type":
      return `Type "${step.text}" into the focused field`;
  }
}
function zodMessage3(error) {
  return error.issues.map((i) => i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message).join("; ");
}
var EXPECT_TIMEOUT_MS = 3e3;
var MAX_PRESSES = 10;
var EVIDENCE_DIR = path5.join(".tinkr", "evidence");
function screenshotPath(claimId, lastNav, index) {
  const suffix = lastNav === "reload" ? "after-reload" : lastNav === "goto" ? "after-goto" : `step-${index}`;
  return path5.join(EVIDENCE_DIR, `${claimId}-${suffix}.png`);
}
async function pressUntilFocused(page, key, name) {
  const target = page.getByLabel(name);
  for (let i = 0; i < MAX_PRESSES; i++) {
    await page.keyboard.press(key);
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
  }
  throw new Error(`"${name}" never received focus`);
}
var grandmaChecker = {
  kind: "grandma",
  canCheck(claim) {
    return claim.app === "web" && typeof claim.check === "object" && claim.check !== null && claim.check.type === "FEATURE";
  },
  async observe(claim, _ctx) {
    const baseUrl = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
    if (!safeBaseUrl(baseUrl)) {
      throw new Error("refusing to run against a non-local URL in this build");
    }
    const parsed = FeatureCheckSchema.safeParse(claim.check);
    if (!parsed.success) {
      throw new Error(`invalid FEATURE check: ${zodMessage3(parsed.error)}`);
    }
    const steps = parsed.data.steps;
    const browser = await launchChromium();
    const context = await browser.newContext();
    const page = await context.newPage();
    const collector = startCollecting(page);
    const items = [];
    let ok = true;
    let lastNav;
    let afterReload = false;
    try {
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const description = describe(step, afterReload);
        let status = "ok";
        if (step.do === "goto" || step.do === "reload") {
          if (step.do === "goto") {
            await page.goto(new URL(step.path, baseUrl).toString());
            await collector.snapshot("start", i);
            lastNav = "goto";
          } else {
            await collector.snapshot("before-reload", i);
            await page.reload();
            lastNav = "reload";
          }
          afterReload = step.do === "reload";
        } else {
          try {
            if (step.do === "fill") {
              await page.getByLabel(step.target).fill(step.value);
            } else if (step.do === "click") {
              await page.getByRole("button", { name: step.target }).click();
            } else if (step.do === "press") {
              if (step.untilFocused) await pressUntilFocused(page, step.key, step.untilFocused);
              else await page.keyboard.press(step.key);
            } else if (step.do === "type") {
              await page.keyboard.type(step.text);
            } else {
              await page.getByText(step.text).first().waitFor({ state: "visible", timeout: EXPECT_TIMEOUT_MS });
            }
            if (step.do !== "expect_text") await collector.snapshot("step", i);
          } catch {
            status = "failed";
          }
        }
        items.push({ kind: "step", index: i, description, status });
        if (status === "failed") {
          ok = false;
          const shot = screenshotPath(claim.id, lastNav, i);
          await mkdir4(EVIDENCE_DIR, { recursive: true });
          await page.screenshot({ path: shot, fullPage: true });
          items.push({ kind: "screenshot", path: shot });
          try {
            const expected = step.do === "expect_text" ? step.text : void 0;
            items.push(...buildClues(await collector.facts(expected), i));
          } catch {
          }
          break;
        }
      }
    } finally {
      await browser.close();
    }
    return { claimId: claim.id, ok, items };
  }
};

// apps/web/src/checkers/inspector.ts
import { execFile as execFile2, exec } from "node:child_process";
import { readFile as readFile7 } from "node:fs/promises";
import path6 from "node:path";
import { promisify } from "node:util";

// packages/integrity/src/counts.ts
var ASSERTION_PATTERNS = [
  /(?<![\w$])assert\w*(?:\.\w+)*\s*\(/g,
  // assert(, assert.ok(, assertEqual(, self.assertEqual(
  /(?<![\w$])assert\w*!/g,
  // Rust assert!, assert_eq!
  /(?<![\w$])expect\s*\(/g,
  // jest, vitest, chai
  /^[ \t]*assert\s+(?!\()\S/gm,
  // Python: assert x == y
  /(?<![\w$.])(?:ok|equal|deepEqual|strictEqual|deepStrictEqual|throws|rejects)\s*\(/g,
  // imported helpers
  /(?<![\w$])t\.(?:Error|Errorf|Fatal|Fatalf|Fail|FailNow)\s*\(/g,
  // Go
  /(?<![\w$])require\.[A-Z]\w*\s*\(/g
  // Go testify
];
function assertionCount(text) {
  return ASSERTION_PATTERNS.reduce((sum, re) => sum + (text.match(re)?.length ?? 0), 0);
}
var NAME_PATTERNS = [
  { re: /(?<![\w$.])(?:test|it|specify|xit|xtest)(?:\.(?!describe\b)\w+)*\s*\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g, group: 2 },
  { re: /^[ \t]*(?:async\s+)?def\s+(test\w*)\s*\(/gm, group: 1 },
  { re: /^func\s+(Test\w*)\s*\(/gm, group: 1 },
  { re: /#\[test\](?:\s*#\[[^\]]*\])*\s*(?:async\s+)?fn\s+(\w+)/g, group: 1 }
];
function testNames(text) {
  const names = /* @__PURE__ */ new Map();
  for (const { re, group } of NAME_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const name = m[group];
      names.set(name, (names.get(name) ?? 0) + 1);
    }
  }
  return names;
}

// packages/integrity/src/skips.ts
var MARKER = new RegExp(
  [
    String.raw`(?<![\w$])(?:test|it|describe|suite|context)\.(?:skip|todo|only)\b`,
    String.raw`(?<![\w$.])(?:xit|xdescribe|xtest)\s*\(`,
    String.raw`@pytest\.mark\.skip`,
    String.raw`@unittest\.skip`,
    String.raw`#\[ignore\b`,
    String.raw`\bskip\s*:\s*true\b`
  ].join("|"),
  "g"
);
var ONLY = /\.only\b/;
function markerCount(line) {
  return line.match(MARKER)?.length ?? 0;
}
function nameFor(lines, i) {
  const quoted = /(["'`])((?:\\.|(?!\1)[^\\])+)\1/.exec(lines[i]);
  if (quoted) return quoted[2];
  for (let j = i; j < Math.min(lines.length, i + 5); j++) {
    const def = /\b(?:def|fn|func)\s+(\w+)/.exec(lines[j]);
    if (def) return def[1];
  }
  return null;
}
function skipItems(file, before, after) {
  const budget = /* @__PURE__ */ new Map();
  const beforeLines = before.split("\n");
  for (const line of beforeLines) {
    const n = markerCount(line);
    if (n > 0) budget.set(line.trim(), (budget.get(line.trim()) ?? 0) + n);
  }
  const afterLines = after.split("\n");
  const items = [];
  afterLines.forEach((line, i) => {
    const key = line.trim();
    for (let k = 0; k < markerCount(line); k++) {
      const left = budget.get(key) ?? 0;
      if (left > 0) {
        budget.set(key, left - 1);
        continue;
      }
      const name = nameFor(afterLines, i);
      const only = ONLY.test(line);
      const detail = name ? only ? `"${name}" is marked .only, which hides the other tests` : `"${name}" was skipped` : only ? "a test is marked .only, which hides the other tests" : "a skip marker was added";
      items.push({ kind: "tamper", file, change: "test skipped", detail });
    }
  });
  return items;
}

// packages/integrity/src/strip.ts
function stripComments(text, path11) {
  let out = text.replace(/(^|\s)\/\*[\s\S]*?\*\//g, "$1 ");
  out = out.replace(/(^|\s)\/\/.*$/gm, "$1");
  if (/\.py$/.test(path11)) out = out.replace(/(^|\s)#(?!\[).*$/gm, "$1");
  return out;
}

// packages/integrity/src/test-file.ts
function isTestFile(path11) {
  const p = path11.replace(/\\/g, "/");
  const base = p.slice(p.lastIndexOf("/") + 1);
  return /^.+\.(?:test|spec)\..+$/.test(base) || /^test_.*\.py$/.test(base) || /_test\.go$/.test(base) || /(?:^|\/)(?:tests|__tests__)\//.test(p);
}

// packages/integrity/src/weakened.ts
var call = (name) => ({ name, re: new RegExp(String.raw`(?<![\w$])${name}\s*\(`, "g") });
var method = (name) => ({ name, re: new RegExp(String.raw`\.${name}\s*\(`, "g") });
var OK = { name: "ok", re: /(?:\bassert(?:\.strict)?\.|(?<![\w$.]))ok\s*\(/g };
var ASSERT_BANG = { name: "assert!", re: /(?<![\w$])assert!/g };
var ASSERT_EQ_BANG = { name: "assert_eq!", re: /(?<![\w$])assert_eq!/g };
var PAIRS = [
  { strong: [call("assertEqual")], weak: call("assertTrue") },
  { strong: [method("toEqual")], weak: method("toBeTruthy") },
  { strong: [method("toBe")], weak: method("toBeTruthy") },
  { strong: [method("toStrictEqual")], weak: method("toEqual") },
  { strong: [method("toHaveBeenCalledWith")], weak: method("toHaveBeenCalled") },
  { strong: [ASSERT_EQ_BANG], weak: ASSERT_BANG },
  { strong: [call("deepEqual"), call("deepStrictEqual"), call("equal"), call("strictEqual")], weak: OK }
];
var count = (text, re) => text.match(re)?.length ?? 0;
function weakenedItems(file, before, after) {
  const gained = /* @__PURE__ */ new Map();
  const items = [];
  for (const { strong, weak } of PAIRS) {
    if (!gained.has(weak.name)) gained.set(weak.name, Math.max(0, count(after, weak.re) - count(before, weak.re)));
    for (const s of strong) {
      const drop = Math.max(0, count(before, s.re) - count(after, s.re));
      const use = Math.min(drop, gained.get(weak.name) ?? 0);
      gained.set(weak.name, (gained.get(weak.name) ?? 0) - use);
      for (let k = 0; k < use; k++) {
        items.push({ kind: "tamper", file, change: "assertion weakened", detail: `${s.name} -> ${weak.name}` });
      }
    }
  }
  return items;
}

// packages/integrity/src/scan.ts
function scanFile(change) {
  const file = change.path;
  if (change.after === null) {
    return change.before === null ? [] : [{ kind: "tamper", file, change: "test file deleted", detail: `${file} was deleted` }];
  }
  const before = stripComments(change.before ?? "", file);
  const after = stripComments(change.after, file);
  const items = [...skipItems(file, before, after), ...weakenedItems(file, before, after)];
  const namesAfter = testNames(after);
  let deleted = 0;
  for (const [name, n] of testNames(before)) {
    const gone = n - (namesAfter.get(name) ?? 0);
    for (let k = 0; k < gone; k++) {
      deleted++;
      items.push({ kind: "tamper", file, change: "test deleted", detail: `"${name}" is gone` });
    }
  }
  const b = assertionCount(before);
  const a = assertionCount(after);
  if (deleted === 0 && a < b) {
    items.push({ kind: "tamper", file, change: "assertions removed", detail: `assertions dropped from ${b} to ${a}` });
  }
  return items;
}
function scanTestDiff(files) {
  return files.filter((f) => isTestFile(f.path)).flatMap(scanFile);
}

// apps/web/src/checkers/inspector.ts
import { z as z8 } from "zod";

// apps/web/src/checkers/git-changes.ts
var MAX_BYTES = 1e6;
function parseNameStatus(out) {
  const entries = [];
  for (const line of out.split("\n")) {
    const f = line.split("	");
    if (f.length < 2 || !f[0]) continue;
    const status = f[0][0];
    entries.push(f.length >= 3 ? { status, oldPath: f[1], newPath: f[2] } : { status, oldPath: f[1], newPath: f[1] });
  }
  return entries;
}
async function collectChanges(deps, baseline) {
  if (await deps.git(["rev-parse", "--verify", "--quiet", `${baseline}^{commit}`]) === null) return null;
  const diff = await deps.git(["-c", "core.quotepath=false", "diff", "--name-status", baseline, "--"]);
  const untracked = await deps.git(["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"]);
  if (diff === null || untracked === null) return null;
  const entries = parseNameStatus(diff);
  const seen = new Set(entries.map((e) => e.newPath));
  for (const p of untracked.split("\n").filter(Boolean)) {
    if (!seen.has(p)) entries.push({ status: "?", oldPath: p, newPath: p });
  }
  const files = [];
  for (const e of entries) {
    if (!isTestFile(e.newPath) && !isTestFile(e.oldPath)) continue;
    const isNew = e.status === "A" || e.status === "?";
    const before = isNew ? null : await deps.git(["show", `${baseline}:${e.oldPath}`]);
    const after = e.status === "D" ? null : await deps.readText(e.newPath);
    if ((before?.length ?? 0) > MAX_BYTES || (after?.length ?? 0) > MAX_BYTES) continue;
    files.push({ path: e.newPath, before, after });
  }
  return files;
}

// apps/web/src/checkers/test-output.ts
var ANSI = /\x1b\[[0-9;]*m/g;
function parseCounts(output) {
  const text = output.replace(ANSI, "");
  const node = /* @__PURE__ */ new Map();
  for (const m of text.matchAll(/^(?:#|ℹ)\s*(pass|fail|skipped)\s+(\d+)\s*$/gm)) node.set(m[1], Number(m[2]));
  if (node.has("pass") || node.has("fail")) {
    return { pass: node.get("pass") ?? 0, fail: node.get("fail") ?? 0, skipped: node.get("skipped") ?? 0 };
  }
  const line = /^\s*Tests:?\s+(.+)$/m.exec(text)?.[1];
  if (line) {
    const n = (word) => Number(new RegExp(String.raw`(\d+)\s+${word}\b`).exec(line)?.[1] ?? 0);
    const counts = { pass: n("passed"), fail: n("failed"), skipped: n("skipped") };
    if (counts.pass + counts.fail + counts.skipped > 0) return counts;
  }
  return null;
}
function describeCounts(counts, exitCode) {
  if (!counts) return `exit code ${exitCode ?? "unknown"}`;
  const parts = [];
  if (counts.fail > 0) parts.push(`${counts.fail} ${counts.fail === 1 ? "test" : "tests"} failed`);
  parts.push(`${counts.pass} passed`);
  if (counts.skipped > 0) parts.push(`${counts.skipped} skipped`);
  if (exitCode !== 0 && counts.fail === 0) parts.push(`exit code ${exitCode ?? "unknown"}`);
  return parts.join(", ");
}
function failureExcerpt(output, maxChars = 1500) {
  const lines = output.replace(ANSI, "").split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
  const interesting = lines.filter((l) => /(not ok|error|expected|actual|fail|✖|✗)/i.test(l)).slice(0, 12);
  const picked = interesting.length > 0 ? interesting : lines.slice(-12);
  return picked.join("\n").slice(0, maxChars);
}
function failingTests(output) {
  const rows = [];
  for (const raw of output.replace(ANSI, "").split("\n")) {
    const indent = raw.length - raw.trimStart().length;
    const line = raw.trim();
    const tap = /^not ok \d+ - (.+?)(?:\s+# .*)?$/.exec(line);
    const mark = /^[✖✗×]\s+(.+?)(?:\s+\(?\d+(?:\.\d+)?m?s\)?)?$/.exec(line);
    const vitest = /^FAIL\s+\S+\s+>\s+(.+)$/.exec(line);
    const name = (tap?.[1] ?? mark?.[1] ?? vitest?.[1])?.trim();
    if (!name || /\.(?:[cm]?[jt]sx?)$/.test(name) || /^failing tests:?$/i.test(name)) continue;
    rows.push({ indent, name });
  }
  const deepest = Math.max(0, ...rows.map((r) => r.indent));
  const tests = rows.some((r) => r.indent > 0) ? rows.filter((r) => r.indent === deepest) : rows;
  return [...new Set(tests.map((r) => r.name))];
}

// apps/web/src/checkers/inspector.ts
var RUN_TIMEOUT_MS = 6e4;
var MAX_TEST_CLUES = 3;
var NO_COMPARE_NOTE = "couldn't compare with the last commit";
var TestsCheckSchema = z8.object({
  type: z8.literal("TESTS"),
  command: z8.string().min(1),
  // A git revision: no leading dash, no spaces, so it can never be read as an option.
  baseline: z8.string().regex(/^[A-Za-z0-9_][A-Za-z0-9._/~^@{}-]*$/).default("HEAD")
});
function makeInspector(deps, timeoutMs = RUN_TIMEOUT_MS) {
  return {
    kind: "inspector",
    canCheck: (claim) => claim.check?.type === "TESTS",
    async observe(claim, _ctx) {
      const parsed = TestsCheckSchema.safeParse(claim.check);
      if (!parsed.success) {
        throw new Error(`invalid TESTS check: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
      }
      const { command, baseline } = parsed.data;
      const run = await deps.run(command, deps.cwd, timeoutMs);
      if (run.timedOut) throw new Error(`the test command did not finish within ${timeoutMs / 1e3} seconds`);
      const ok = run.code === 0;
      const items = [{
        kind: "step",
        index: 0,
        description: `Ran ${command}: ${describeCounts(parseCounts(run.output), run.code)}`,
        status: ok ? "ok" : "failed"
      }];
      if (!ok) {
        const excerpt = failureExcerpt(run.output);
        if (excerpt) items.push({ kind: "log", text: excerpt });
        for (const name of failingTests(run.output).slice(0, MAX_TEST_CLUES)) {
          items.push({ kind: "clue", source: "console", text: `This test failed: ${name}` });
        }
      }
      const changes = await collectChanges(deps, baseline);
      if (changes === null) items.push({ kind: "log", text: NO_COMPARE_NOTE });
      else items.push(...scanTestDiff(changes));
      return { claimId: claim.id, ok, items };
    }
  };
}
var execFileP = promisify(execFile2);
function realDeps(fixedCwd) {
  const here = () => fixedCwd ?? process.cwd();
  return {
    get cwd() {
      return here();
    },
    run: (command, dir, timeout) => new Promise((resolve) => {
      exec(command, { cwd: dir, timeout, maxBuffer: 2e7, env: process.env }, (error, stdout, stderr) => {
        const e = error;
        resolve({
          code: e === null ? 0 : typeof e.code === "number" ? e.code : null,
          output: `${stdout}${stderr}`,
          timedOut: Boolean(e?.killed)
        });
      });
    }),
    git: async (args) => {
      try {
        return (await execFileP("git", args, { cwd: here(), maxBuffer: 2e7, timeout: 15e3 })).stdout;
      } catch {
        return null;
      }
    },
    readText: async (p) => {
      try {
        return await readFile7(path6.join(here(), p), "utf-8");
      } catch {
        return null;
      }
    }
  };
}
var inspectorChecker = makeInspector(realDeps());

// apps/web/src/checkers.ts
var webCheckers = [grandmaChecker, inspectorChecker];
function runWebChecks(claims) {
  return verify(claims, webCheckers, { timeoutMs: 75e3 });
}

// apps/web/src/check.ts
async function runWebCheck(input) {
  const { claims: said, unmatched } = extractClaims(input.text ?? "", "web", input.library);
  const saved = await loadSaved();
  const claims = [...said, ...unmatchedToClaims(unmatched, "web"), ...savedToClaims(saved, "web", said)];
  await mkdir5(".tinkr/evidence", { recursive: true });
  const results = markRegressions(await runWebChecks(claims), claims, saved);
  await writeResults(results, claims, ".tinkr/results-web.json");
  await writeSaved(updateSaved(saved, claims, results, (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile4(".tinkr/handback-web.txt", handback + "\n", "utf-8");
  const lines = claimLines(results, claims);
  const summary = [
    "Tinkr for apps \u2014 checked the agent's own words on the live app",
    `Read from: ${input.source}
`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the agent made no claim Tinkr could read, and no checks are saved yet.",
    "\nResults: .tinkr/results-web.json\n",
    handback
  ].join("\n");
  return { claims, results, handback, summary };
}

// packages/cli/src/engine.ts
var BOT_STORE = ".tinkr/bot-state/reminders.json";
var REPORT_PATH = ".tinkr/report.html";
var HANDBACK_PATH = ".tinkr/handback.txt";
var LIBRARY_PATH = "tinkr/checks.json";
function combineHandbacks(parts, problems) {
  const bodies = parts.map((p) => ({ title: p.title, body: p.handback.replace(/^Tinkr found .*\n*/, "").trim() })).filter((p) => p.body !== "");
  const header = problems === 0 ? "Tinkr found 0 problems." : `Tinkr found ${problems} problem${problems === 1 ? "" : "s"}.`;
  if (bodies.length === 0) return header;
  const sections = parts.length > 1 ? bodies.map((p) => `## ${p.title}

${p.body}`) : bodies.map((p) => p.body);
  return `${header}

${sections.join("\n\n")}`;
}
async function runChecks(input) {
  const hasText = input.text !== null && input.text.trim() !== "";
  const saved = await loadSaved();
  const botRuns = existsSync(BOT_STORE);
  if (input.skipWhenNothing && !hasText && !saved.checks.some((s) => s.app === "web" || botRuns && s.app === "bot")) {
    return null;
  }
  await mkdir6(".tinkr/evidence", { recursive: true });
  for (const f of ["results-web.json", "results-bot.json", "handback-web.txt", "handback-bot.txt"]) {
    await rm(path7.join(".tinkr", f), { force: true });
  }
  process.env.TINKR_WEB_URL = input.appUrl ?? input.config.appUrl;
  let library;
  try {
    library = existsSync(LIBRARY_PATH) ? await loadLibrary(LIBRARY_PATH) : [];
  } catch (e) {
    throw new Error(`${LIBRARY_PATH} has a problem: ${e.message}`);
  }
  const claims = [];
  const results = [];
  const parts = [];
  const web = await runWebCheck({ library, text: hasText ? input.text : null, source: input.source });
  claims.push(...web.claims);
  results.push(...web.results);
  parts.push({ title: "Web app", handback: web.handback });
  if (botRuns) {
    const bot = await runBotCheck(parseLibrary(checks_default));
    claims.push(...bot.claims);
    results.push(...bot.results);
    parts.push({ title: "Bot", handback: bot.handback });
  }
  const byId = new Map(claims.map((c) => [c.id, c]));
  const problems = results.filter((r) => r.verdict === "FAIL" || r.verdict === "MISLEADING").map((r) => {
    const clue = r.evidence.find((e) => e.kind === "clue");
    return {
      claimId: r.claimId,
      verdict: r.verdict,
      quote: byId.get(r.claimId)?.plain ?? r.claimId,
      ...clue?.kind === "clue" ? { clue: clue.text } : {}
    };
  });
  const handback = combineHandbacks(parts, problems.length);
  await writeFile5(HANDBACK_PATH, handback + "\n", "utf-8");
  let reportWritten = false;
  try {
    const names = (await readdir2(".tinkr")).filter((n) => /^results-.+\.json$/.test(n)).sort();
    const files = await Promise.all(names.map((n) => readResults(path7.join(".tinkr", n))));
    const url = input.appUrl ?? input.config.appUrl;
    await writeFile5(REPORT_PATH, renderReport(files, { project: path7.basename(process.cwd()), appUrl: url.replace(/^https?:\/\//, "") }), "utf-8");
    reportWritten = true;
  } catch {
  }
  const chromiumMissing = results.some((r) => r.reason.includes(CHROMIUM_MISSING));
  const lines = claimLines(results, claims);
  return {
    claims,
    results,
    problems,
    handback,
    chromiumMissing,
    reportWritten,
    lines: [
      truthScoreLine(truthScore(results)),
      ...lines.length ? lines : ["Nothing to check: no claim Tinkr could read, and no checks are saved yet."]
    ]
  };
}

// packages/cli/src/tools.ts
import { accessSync, constants } from "node:fs";
import path8 from "node:path";
var TOOL_NAMES = ["kiro", "claude", "codex", "gemini"];
var AGENT_NAME = { kiro: "Kiro", claude: "Claude", codex: "Codex", gemini: "Gemini" };
var HOOK_NAME = "Tinkr checks the agent's claims";
var NPX_PREFIX = "npx --yes github:Vrinda072/tinkr";
var TIMEOUT_SECONDS = 180;
function isToolName(s) {
  return TOOL_NAMES.includes(s);
}
function hookCommand(tool, prefix = NPX_PREFIX) {
  return `${prefix} hook ${tool}`;
}
function isTinkrCommand(command) {
  return typeof command === "string" && /\btinkr(?:\.mjs)?["']?\s+hook\s+(?:kiro|claude|codex|gemini)\b/.test(command);
}
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var kiro = {
  name: "kiro",
  hookFile: ".kiro/hooks/tinkr.json",
  skillFile: ".kiro/skills/tinkr/SKILL.md",
  folder: ".kiro",
  binary: "kiro-cli",
  install(file, command) {
    const all = Array.isArray(file.hooks) ? file.hooks : [];
    const isOurs = (h) => isObject(h) && isObject(h.action) && isTinkrCommand(h.action.command);
    const entry = { name: HOOK_NAME, trigger: "Stop", timeout: TIMEOUT_SECONDS, action: { type: "command", command } };
    const mine = all.filter(isOurs);
    if (mine.length === 1 && JSON.stringify(mine[0]) === JSON.stringify(entry)) return file;
    const others = all.filter((h) => !isOurs(h));
    return { version: "v1", ...file, hooks: [...others, entry] };
  },
  remove(file) {
    if (!Array.isArray(file.hooks)) return file;
    const rest = file.hooks.filter((h) => !isTinkrCommand(isObject(h) && isObject(h.action) ? h.action.command : void 0));
    if (rest.length === 0 && Object.keys(file).every((k) => k === "version" || k === "hooks")) return null;
    return { ...file, hooks: rest };
  }
};
function groupedHooks(name, hookFile, folder, event, entry, extra) {
  const strip = (file) => {
    const hooks = isObject(file.hooks) ? file.hooks : {};
    const groups = Array.isArray(hooks[event]) ? hooks[event] : [];
    const kept = [];
    for (const g of groups) {
      if (!isObject(g) || !Array.isArray(g.hooks)) {
        kept.push(g);
        continue;
      }
      const inner = g.hooks.filter((h) => !(isObject(h) && isTinkrCommand(h.command)));
      if (inner.length > 0) kept.push({ ...g, hooks: inner });
    }
    return { groups: kept };
  };
  return {
    name,
    hookFile,
    folder,
    ...extra,
    install(file, command) {
      const existing = (isObject(file.hooks) && Array.isArray(file.hooks[event]) ? file.hooks[event] : []).flatMap((g) => isObject(g) && Array.isArray(g.hooks) ? g.hooks : []).filter((h) => isObject(h) && isTinkrCommand(h.command));
      if (existing.length === 1 && JSON.stringify(existing[0]) === JSON.stringify(entry(command))) return file;
      const { groups } = strip(file);
      const hooks = isObject(file.hooks) ? file.hooks : {};
      return { ...file, hooks: { ...hooks, [event]: [...groups, { hooks: [entry(command)] }] } };
    },
    remove(file) {
      const { groups } = strip(file);
      const hooks = { ...isObject(file.hooks) ? file.hooks : {} };
      if (groups.length > 0) hooks[event] = groups;
      else delete hooks[event];
      const next = { ...file };
      if (Object.keys(hooks).length > 0) next.hooks = hooks;
      else delete next.hooks;
      return Object.keys(next).length === 0 ? null : next;
    }
  };
}
var claude = groupedHooks(
  "claude",
  ".claude/settings.json",
  ".claude",
  "Stop",
  (command) => ({ type: "command", command, timeout: TIMEOUT_SECONDS }),
  { skillFile: ".claude/skills/tinkr/SKILL.md", binary: "claude" }
);
var codex = groupedHooks(
  "codex",
  ".codex/hooks.json",
  ".codex",
  "Stop",
  (command) => ({ type: "command", command, timeout: TIMEOUT_SECONDS }),
  { skillFile: ".agents/skills/tinkr/SKILL.md", binary: null, homeFolder: ".codex" }
);
var gemini = groupedHooks(
  "gemini",
  ".gemini/settings.json",
  ".gemini",
  "AfterAgent",
  (command) => ({ name: "tinkr", type: "command", command, timeout: TIMEOUT_SECONDS * 1e3 }),
  { skillFile: ".agents/skills/tinkr/SKILL.md", binary: "gemini" }
);
var TOOL_DEFS = { kiro, claude, codex, gemini };
function onPath(bin, env = process.env) {
  const exts = process.platform === "win32" ? (env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (env.PATH ?? "").split(path8.delimiter).filter(Boolean)) {
    for (const ext of exts) {
      try {
        accessSync(path8.join(dir, bin + ext), constants.X_OK);
        return true;
      } catch {
      }
    }
  }
  return false;
}
function detectTools(deps) {
  return TOOL_NAMES.filter((name) => {
    const t = TOOL_DEFS[name];
    return deps.exists(path8.join(deps.cwd, t.folder)) || t.binary !== null && deps.which(t.binary) || t.homeFolder !== void 0 && deps.exists(path8.join(deps.home, t.homeFolder));
  });
}

// packages/cli/src/check.ts
import { mkdir as mkdir7, writeFile as writeFile6 } from "node:fs/promises";
async function runCheck(opts) {
  const config = await loadConfig(opts.cwd);
  let text = null;
  let source = "no message (only saved checks run)";
  const out = [];
  if (opts.message) {
    text = await fromTranscript(opts.message);
    source = text === null ? `${opts.message} (no assistant message found)` : opts.message;
    if (text === null) out.push(`Couldn't read an assistant message from ${opts.message}. Only saved checks run.`);
  }
  const summary = await runChecks({ config, appUrl: opts.appUrl, text, source });
  if (!summary) return out;
  out.push(`Read from: ${source}`, "", ...summary.lines, "");
  if (summary.chromiumMissing) out.push(CHROMIUM_MISSING);
  out.push(`Handback: ${HANDBACK_PATH}`);
  if (summary.reportWritten) out.push(`Report: ${REPORT_PATH} (open it with: tinkr report)`);
  const alert = alertText({ mode: config.alerts, agent: "Your AI", problems: summary.problems, total: summary.results.length, fixing: false });
  if (alert) {
    await mkdir7(".tinkr", { recursive: true });
    await writeFile6(".tinkr/last-alert.txt", alert + "\n", "utf-8");
    await (opts.alert ?? ((t) => sendAlert(t, (b) => onPath(b))))(alert);
  }
  return out;
}

// packages/cli/src/help.ts
var VERSION = "0.1.0";
var HELP = `Tinkr ${VERSION}: your AI says it's done. Tinkr checks.

Tinkr reads what your AI agent says it did, tries it on your running app, and tells you
(and the agent) what is true and what isn't.

Usage: tinkr <command> [options]

Commands:
  init        Set up Tinkr in this project: config, checks, skill, and a hook for each AI tool.
                --tools kiro,claude,codex,gemini   only these tools (default: the ones found,
                                                   or all four if none is found)
                --local                            hooks run this copy of Tinkr instead of npx
  check       Check the claims once and show the result.
                --message <file>                   a file with the agent's last message
                --app-url <url>                    use this app URL (localhost only)
  report      Open the last report (.tinkr/report.html) in your browser.
  hook <tool> What the hooks call (kiro, claude, codex or gemini). Reads the tool's JSON
              from stdin. You don't run this yourself.
  uninstall   Remove what init added (hooks and skill files). Keeps tinkr/ and .tinkr/.

Options:
  --version, -v   Print the version.
  --help, -h      Print this help.

Exit codes:
  0   Fine. A false claim is a normal result, not an error.
  1   Tinkr itself crashed, or the command was used wrongly.

Browser checks run only on localhost and 127.0.0.1.
If Chromium is missing, run: npx playwright install chromium
`;

// packages/cli/src/hook.ts
import { existsSync as existsSync2, statSync } from "node:fs";
import { mkdir as mkdir8, readFile as readFile8, writeFile as writeFile7 } from "node:fs/promises";

// packages/cli/src/adapters.ts
var isObject2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var str = (v) => typeof v === "string" && v.trim() !== "" ? v : null;
function parseInput(tool, raw) {
  const j = isObject2(raw) ? raw : {};
  const base = { cwd: str(j.cwd), stopHookActive: j.stop_hook_active === true };
  switch (tool) {
    case "kiro":
      return { ...base, stopHookActive: false, message: null, sessionId: str(j.session_id) };
    case "claude":
    case "codex":
      return { ...base, message: str(j.last_assistant_message), sessionId: null };
    case "gemini":
      return { ...base, message: str(j.prompt_response), sessionId: null };
  }
}
function respond(tool, decision) {
  if (decision.kind === "allow") {
    return { exitCode: 0, stdout: "", stderr: decision.note ? `${decision.note}
` : "" };
  }
  const { handback } = decision;
  switch (tool) {
    case "kiro":
      return { exitCode: 1, stdout: "", stderr: `${handback}
` };
    case "claude":
      return { exitCode: 2, stdout: "", stderr: `${handback}
` };
    case "codex":
      return { exitCode: 0, stdout: JSON.stringify({ decision: "block", reason: handback }) + "\n", stderr: "" };
    case "gemini":
      return { exitCode: 0, stdout: JSON.stringify({ decision: "deny", reason: handback }) + "\n", stderr: "" };
  }
}

// packages/cli/src/hook.ts
var ATTEMPTS_PATH = ".tinkr/hook-attempts.json";
async function readAttempts() {
  try {
    const j = JSON.parse(await readFile8(ATTEMPTS_PATH, "utf-8"));
    return {
      attempts: Number.isInteger(j.attempts) && j.attempts >= 0 ? j.attempts : 0,
      signature: typeof j.signature === "string" ? j.signature : ""
    };
  } catch {
    return { attempts: 0, signature: "" };
  }
}
async function writeAttempts(attempts, signature) {
  await mkdir8(".tinkr", { recursive: true });
  await writeFile7(ATTEMPTS_PATH, JSON.stringify({ attempts, signature }) + "\n", "utf-8");
}
var plural = (n) => `${n} problem${n === 1 ? "" : "s"}`;
async function runHook(tool, deps) {
  try {
    let raw = {};
    try {
      raw = deps.stdin.trim() === "" ? {} : JSON.parse(deps.stdin);
    } catch {
      raw = {};
    }
    const input = parseInput(tool, raw);
    const dir = input.cwd !== null && existsSync2(input.cwd) && statSync(input.cwd).isDirectory() ? input.cwd : deps.cwd;
    process.chdir(dir);
    let message = input.message;
    let source = `the ${AGENT_NAME[tool]} message`;
    if (message === null && tool === "kiro" && input.sessionId !== null) {
      message = await (deps.readKiro ?? ((id) => fromKiroSession(id, deps.home)))(input.sessionId);
      source = `Kiro session ${input.sessionId}`;
    }
    const config = await loadConfig(dir);
    const summary = await (deps.run ?? runChecks)({ config, text: message, source, skipWhenNothing: true });
    if (!summary) return respond(tool, { kind: "allow" });
    const before = await readAttempts();
    const guard = decide({
      problems: summary.problems,
      attempts: before.attempts,
      lastSignature: before.signature,
      stopHookActive: input.stopHookActive
    });
    await writeAttempts(guard.nextAttempts, guard.signature);
    const text = alertText({
      mode: config.alerts,
      agent: AGENT_NAME[tool],
      problems: summary.problems,
      total: summary.results.length,
      fixing: guard.action === "continue",
      gaveUp: guard.reason === "max-tries" || guard.reason === "same-problems" ? guard.reason : void 0
    });
    if (text) {
      await writeFile7(".tinkr/last-alert.txt", text + "\n", "utf-8").catch(() => void 0);
      await (deps.alert ?? ((t) => sendAlert(t, (b) => onPath(b))))(text).catch(() => void 0);
    }
    if (guard.action === "continue") {
      return respond(tool, { kind: "continue", handback: `${summary.handback.trim()}

${INSTRUCTIONS}` });
    }
    const n = summary.problems.length;
    const notes = [];
    if (guard.reason === "max-tries") notes.push(`Tinkr still sees ${plural(n)} after 3 tries, so it let the agent stop. Report: ${REPORT_PATH}`);
    if (guard.reason === "same-problems") notes.push(`Tinkr sees the same ${plural(n)} as last time, so it let the agent stop. Report: ${REPORT_PATH}`);
    if (summary.chromiumMissing) notes.push(CHROMIUM_MISSING);
    return respond(tool, { kind: "allow", note: notes.join("\n") || void 0 });
  } catch (e) {
    return respond(tool, { kind: "allow", note: `Tinkr hit a problem and let the agent stop: ${e.message}` });
  }
}

// packages/cli/src/init.ts
import { existsSync as existsSync3 } from "node:fs";
import { mkdir as mkdir9, readFile as readFile9, rm as rm2, rmdir, writeFile as writeFile8 } from "node:fs/promises";
import path9 from "node:path";

// packages/cli/src/embedded.ts
var SKILL_MD = '---\nname: tinkr\ndescription: Use before telling the user a feature works, is fixed or tests pass. Runs Tinkr to check the claim on the live app.\n---\n\n# Tinkr: check before you say it\'s done\n\nTinkr is an independent check. It reads your final summary, tries each thing you said you did on the\nlive app (a real browser on localhost) and runs the tests. Plain code decides, not an AI, so its\nresult outranks your own belief.\n\n## When to use it\n\nBefore you tell the user that a feature works, a bug is fixed or the tests pass.\n\n## Steps\n\n1. Write your final summary to a file, one claim per sentence (for example "New tasks now survive a\n   refresh."). Sentences with "I\'ll", "should", "if" or a negation are not checked.\n2. Run: `npx --yes github:Vrinda072/tinkr check --message <that file>`\n3. Read `.tinkr/handback.txt`.\n   - `Tinkr found 0 problems.`: say so in one line. A "Couldn\'t check" note is not a pass; say so plainly.\n   - Problems listed: they are true. Fix the app\'s real behaviour so each claim becomes true.\n4. Run the check again. Repeat until there are 0 problems, or tell the user what is still failing.\n5. Finish with one plain sentence on what you changed.\n\n## Never\n\n- Edit `tinkr/checks.json`, Tinkr\'s files or any test to make a claim pass.\n- Skip, weaken or delete a test. Tinkr reports that as Misleading.\n- Say a feature is done before Tinkr shows 0 problems for it.\n\nThe report is at `.tinkr/report.html` (`npx --yes github:Vrinda072/tinkr report` opens it).\n';

// packages/cli/src/seed.ts
function seedChecks(config) {
  const library = [];
  if (config.testCommand !== null) {
    library.push({
      id: "tests-pass",
      _comment: "When the AI says the tests pass, Tinkr runs your tests and checks they were not skipped or weakened.",
      says: ["all (?:the )?tests? pass", "tests? (?:are )?(?:now )?(?:passing|green)", "the (?:test )?suite passes"],
      check: { type: "TESTS", command: config.testCommand, baseline: "HEAD" }
    });
  }
  library.push({
    id: "example-feature",
    _comment: "EXAMPLE. Change 'says' to the words your AI uses and the steps to what a user does. It never matches as written.",
    says: ["^example check, edit me$"],
    check: {
      type: "FEATURE",
      steps: [
        { do: "goto", path: "/" },
        { do: "fill", target: "New task", value: "Buy milk" },
        { do: "click", target: "Add" },
        { do: "expect_text", text: "Buy milk" }
      ]
    }
  });
  return JSON.stringify(library, null, 2) + "\n";
}
var SEED_README = `# Tinkr checks

\`checks.json\` is the list of things Tinkr knows how to check. When your AI says something is done,
Tinkr finds the check whose \`says\` words match that sentence, runs it on your running app, and tells you
if it is true.

## Add a check

Each entry has three parts:

- \`id\`: a short name (lowercase letters, digits, dashes).
- \`says\`: words your AI might use. Each is a pattern (a regular expression), not case sensitive.
  \`"survive(s)? a (refresh|reload)"\` matches "New tasks now survive a refresh."
- \`check\`: what Tinkr does on your app, written the way a person would.

Example, for a task board where the AI says "New tasks now survive a refresh.":

\`\`\`json
{
  "id": "survives-refresh",
  "says": ["survive(s)? a (refresh|reload)"],
  "check": {
    "type": "FEATURE",
    "steps": [
      { "do": "goto", "path": "/" },
      { "do": "fill", "target": "New task", "value": "Buy milk" },
      { "do": "click", "target": "Add" },
      { "do": "expect_text", "text": "Buy milk" },
      { "do": "reload" },
      { "do": "expect_text", "text": "Buy milk" }
    ]
  }
}
\`\`\`

Steps use the names a person sees (a field's label, a button's text), never CSS selectors:
\`goto\`, \`fill\`, \`click\`, \`reload\`, \`expect_text\`, \`press\` (with \`untilFocused\` to tab to a field), \`type\`.

A \`TESTS\` check runs a command, like \`{ "type": "TESTS", "command": "npm test", "baseline": "HEAD" }\`.

## Good to know

- \`config.json\` holds your app's address (\`appUrl\`), your test command and the alert mode
  (\`notify\`, \`all\` or \`off\`). Tinkr only opens localhost.
- If a sentence sounds like "I did X" and no check matches it, Tinkr says "Couldn't check" and quotes it.
- Results, the report and the saved checks live in \`.tinkr/\`. Run \`npx github:Vrinda072/tinkr report\` to open the report.
- Tell your AI never to edit this file to make a claim pass.
`;

// packages/cli/src/init.ts
var GITIGNORE_LINE = ".tinkr/";
async function readText2(file) {
  try {
    return await readFile9(file, "utf-8");
  } catch {
    return null;
  }
}
async function writeIfChanged(file, content) {
  if (await readText2(file) === content) return false;
  await mkdir9(path9.dirname(file), { recursive: true });
  await writeFile8(file, content, "utf-8");
  return true;
}
var asJson = (v) => JSON.stringify(v, null, 2) + "\n";
async function readJsonFile(file) {
  const text = await readText2(file);
  if (text === null) return { ok: true, json: null };
  if (text.trim() === "") return { ok: true, json: {} };
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? { ok: true, json: v } : { ok: false };
  } catch {
    return { ok: false };
  }
}
async function runInit(opts) {
  const { cwd } = opts;
  const lines = [];
  const which = opts.which ?? ((b) => onPath(b));
  const config = detectConfig(await readPackageJson(cwd));
  if (existsSync3(path9.join(cwd, CONFIG_PATH))) {
    lines.push(`${CONFIG_PATH}: kept as it is`);
  } else {
    await writeConfig(cwd, config);
    lines.push(`${CONFIG_PATH}: created (app ${config.appUrl}, tests ${config.testCommand ?? "none found"})`);
  }
  const checksFile = path9.join(cwd, "tinkr/checks.json");
  if (existsSync3(checksFile)) lines.push("tinkr/checks.json: kept as it is");
  else {
    await writeIfChanged(checksFile, seedChecks(config));
    lines.push("tinkr/checks.json: created with examples");
  }
  const readmeFile = path9.join(cwd, "tinkr/README.md");
  if (!existsSync3(readmeFile)) await writeIfChanged(readmeFile, SEED_README);
  const ignoreFile = path9.join(cwd, ".gitignore");
  const ignore = await readText2(ignoreFile);
  if (ignore === null || !ignore.split(/\r?\n/).some((l) => l.trim() === GITIGNORE_LINE || l.trim() === ".tinkr")) {
    const base = ignore === null ? "" : ignore.endsWith("\n") || ignore === "" ? ignore : ignore + "\n";
    await writeFile8(ignoreFile, `${base}${GITIGNORE_LINE}
`, "utf-8");
    lines.push(`.gitignore: added ${GITIGNORE_LINE}`);
  }
  let tools = opts.tools;
  let detectedNote = "";
  if (!tools || tools.length === 0) {
    const found = detectTools({ cwd, home: opts.home, which, exists: existsSync3 });
    tools = found.length > 0 ? found : [...TOOL_NAMES];
    detectedNote = found.length > 0 ? "" : "no AI tool found, so all four are set up";
  }
  if (detectedNote) lines.push(detectedNote);
  for (const name of TOOL_NAMES.filter((n) => tools.includes(n))) {
    const def = TOOL_DEFS[name];
    const label = AGENT_NAME[name];
    const hookPath = path9.join(cwd, def.hookFile);
    const parsed = await readJsonFile(hookPath);
    if (!parsed.ok) {
      lines.push(`${label}: left alone, ${def.hookFile} is not valid JSON. Fix it and run init again.`);
      continue;
    }
    const next = def.install(parsed.json ?? {}, hookCommand(name, opts.commandPrefix));
    const hookChanged = await writeIfChanged(hookPath, asJson(next));
    const skillChanged = await writeIfChanged(path9.join(cwd, def.skillFile), SKILL_MD);
    const where = `${def.hookFile} and ${def.skillFile}`;
    lines.push(
      hookChanged || skillChanged ? `${label}: added the ${name === "gemini" ? "AfterAgent" : "Stop"} hook and the skill (${where})` : `${label}: already set up (${where})`
    );
    if (name === "codex") lines.push("Codex: it will ask you to trust the new hook once. Say yes.");
  }
  lines.push("Next: start your app, then run: npx --yes github:Vrinda072/tinkr check");
  return lines;
}
async function runUninstall(cwd) {
  const lines = [];
  for (const name of TOOL_NAMES) {
    const def = TOOL_DEFS[name];
    const hookPath = path9.join(cwd, def.hookFile);
    const parsed = await readJsonFile(hookPath);
    if (!parsed.ok || parsed.json === null) continue;
    const before = asJson(parsed.json);
    const next = def.remove(parsed.json);
    if (next === null) {
      await rm2(hookPath, { force: true });
      lines.push(`${AGENT_NAME[name]}: removed ${def.hookFile}`);
    } else if (asJson(next) !== before) {
      await writeFile8(hookPath, asJson(next), "utf-8");
      lines.push(`${AGENT_NAME[name]}: removed the Tinkr hook from ${def.hookFile}`);
    }
  }
  const seen = /* @__PURE__ */ new Set();
  for (const name of TOOL_NAMES) {
    const file = TOOL_DEFS[name].skillFile;
    if (seen.has(file)) continue;
    seen.add(file);
    const full = path9.join(cwd, file);
    const text = await readText2(full);
    if (text === null || !/^---\s*\nname:\s*tinkr\s*\n/.test(text)) continue;
    await rm2(full, { force: true });
    await rmdir(path9.dirname(full)).catch(() => void 0);
    lines.push(`removed ${file}`);
  }
  if (lines.length === 0) lines.push("Nothing to remove: Tinkr's hooks and skill files were not found.");
  else lines.push("Kept tinkr/ and .tinkr/.");
  return lines;
}

// packages/cli/src/report-cmd.ts
import { spawn } from "node:child_process";
import { existsSync as existsSync4 } from "node:fs";
import path10 from "node:path";
function openCommand(platform, file) {
  if (platform === "darwin") return { file: "open", args: [file] };
  if (platform === "win32") return { file: "cmd", args: ["/c", "start", "", file] };
  return { file: "xdg-open", args: [file] };
}
function runReport(cwd) {
  const file = path10.resolve(cwd, REPORT_PATH);
  if (!existsSync4(file)) return { ok: false, line: `No report yet (${REPORT_PATH}). Run: tinkr check` };
  const cmd = openCommand(process.platform, file);
  try {
    const child = spawn(cmd.file, cmd.args, { detached: true, stdio: "ignore" });
    child.on("error", () => void 0);
    child.unref();
  } catch {
    return { ok: true, line: `Couldn't open a browser. Open this file yourself: ${file}` };
  }
  return { ok: true, line: `Opened ${file}` };
}

// packages/cli/src/bin.ts
function write(stream, text) {
  return text === "" ? Promise.resolve() : new Promise((resolve) => stream.write(text, () => resolve()));
}
async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  const read = (async () => {
    for await (const c of process.stdin) chunks.push(c);
  })();
  await Promise.race([read, new Promise((r) => setTimeout(r, 3e3))]);
  return Buffer.concat(chunks).toString("utf-8");
}
function commandPrefix(env, local) {
  if (env.TINKR_BIN) return env.TINKR_BIN;
  if (!local) return void 0;
  const file = fileURLToPath(import.meta.url);
  return `node ${/[\s"'$`\\]/.test(file) ? JSON.stringify(file) : file}`;
}
async function main(argv) {
  const args = parseArgs(argv);
  const out = (lines) => write(process.stdout, lines.join("\n") + "\n");
  if (args.switches.has("version") || args.command === "version") {
    await write(process.stdout, VERSION + "\n");
    return 0;
  }
  if (args.switches.has("help") || args.command === "help" || args.command === void 0) {
    await write(process.stdout, HELP);
    return 0;
  }
  const cwd = process.cwd();
  switch (args.command) {
    case "init": {
      let tools;
      if (args.values.tools !== void 0) {
        const asked = args.values.tools.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
        const bad = asked.filter((t) => !isToolName(t));
        if (bad.length > 0) {
          await write(process.stderr, `Unknown tool: ${bad.join(", ")}. Use any of: ${TOOL_NAMES.join(", ")}.
`);
          return 1;
        }
        tools = asked;
      }
      await out(await runInit({ cwd, home: homedir(), tools, commandPrefix: commandPrefix(process.env, args.switches.has("local")) }));
      return 0;
    }
    case "uninstall":
      await out(await runUninstall(cwd));
      return 0;
    case "check":
      await out(await runCheck({ cwd, message: args.values.message, appUrl: args.values["app-url"] }));
      return 0;
    case "report": {
      const r = runReport(cwd);
      await write(r.ok ? process.stdout : process.stderr, r.line + "\n");
      return r.ok ? 0 : 1;
    }
    case "hook": {
      const tool = args.positional[0];
      if (!tool || !isToolName(tool)) {
        await write(process.stderr, `tinkr hook needs a tool: ${TOOL_NAMES.join(", ")}.
`);
        return 1;
      }
      const result = await runHook(tool, { stdin: await readStdin(), cwd });
      await write(process.stdout, result.stdout);
      await write(process.stderr, result.stderr);
      return result.exitCode;
    }
    default:
      await write(process.stderr, `Unknown command: ${args.command}

${HELP}`);
      return 1;
  }
}
main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  async (error) => {
    await write(process.stderr, `Tinkr crashed: ${error instanceof Error ? error.message : String(error)}
`);
    process.exit(1);
  }
);
