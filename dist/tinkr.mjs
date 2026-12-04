#!/usr/bin/env node

// packages/cli/src/bin.ts
import { homedir } from "node:os";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// packages/cli/src/how.ts
import path from "node:path";
var NPX_FORM = "npx --yes github:Vrinda072/tinkr";
var quote = (file) => /[\s"'$`\\]/.test(file) ? JSON.stringify(file) : file;
function howRun({ env, script, onPath: onPath2 }) {
  if (env.TINKR_BIN) return env.TINKR_BIN;
  const parts = script.split(/[\\/]/);
  if (parts.includes("_npx")) return NPX_FORM;
  const base = path.basename(script).replace(/\.(?:cmd|ps1)$/i, "");
  if (parts.includes("node_modules")) return "npx tinkr";
  if (base === "tinkr" && onPath2("tinkr")) return "tinkr";
  if (/\.(?:mjs|js|cjs|ts)$/.test(script)) return `node ${quote(script)}`;
  return NPX_FORM;
}
var how = "tinkr";
var setHow = (value) => {
  how = value;
};
var cmd = (tail) => `${how} ${tail}`.trim();

// packages/cli/src/args.ts
var tools = { name: "tools", kind: "value", usage: "--tools <list>", needs: "a list of tools", example: "init --tools kiro,claude" };
var local = { name: "local", kind: "switch", usage: "--local", needs: "", example: "init --local" };
var message = { name: "message", kind: "value", usage: "--message <file>", needs: "a file", example: "check --message reply.md" };
var appUrl = { name: "app-url", kind: "value", usage: "--app-url <url>", needs: "a URL", example: "check --app-url http://localhost:5173" };
var TOOL_WORDS = ["kiro", "claude", "codex", "gemini"];
var COMMANDS = {
  init: { options: [tools, local], wordHint: (w2) => TOOL_WORDS.includes(w2) ? `To set up one tool, use: ${cmd(`init --tools ${w2}`)}` : void 0 },
  check: { options: [message, appUrl], wordHint: (w2) => `To check a saved message, use: ${cmd(`check --message ${w2}`)}` },
  companion: { options: [] },
  report: { options: [] },
  uninstall: { options: [] },
  hook: { options: [], wordHint: () => "hook takes one tool: kiro, claude, codex or gemini." },
  help: { options: [] },
  version: { options: [] },
  doctor: { options: [] }
};
var POSITIONAL_OK = { companion: 1, hook: 1, help: 1 };
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}
function closest(name, options) {
  return options.find((o) => name.length >= 3 && (o.name.startsWith(name) || name.startsWith(o.name))) ?? options.find((o) => distance(name, o.name) <= 2);
}
function listUsage(command2, options) {
  if (options.length === 0) return `${command2} takes no options.`;
  return `${command2} takes ${options.map((o) => o.usage).join(" and ")}.`;
}
function unknownOption(command2, flag, name) {
  if (command2 === void 0) return `Unknown option: ${flag}. Run ${cmd("--help")} to see the commands and options.`;
  const options = COMMANDS[command2].options;
  const near = closest(name, options);
  return `Unknown option for ${command2}: ${flag}.${near ? ` Did you mean ${"--" + near.name}?` : ""} ${listUsage(command2, options)}`;
}
function parseArgs(argv) {
  const words4 = [];
  const values = {};
  const switches = /* @__PURE__ */ new Set();
  let error;
  let global = false;
  const fail = (message2) => {
    error ??= message2;
  };
  const isOption = (a) => a.startsWith("-") && a !== "-";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!isOption(a)) {
      words4.push(a);
      continue;
    }
    const long = a.startsWith("--");
    const eq = long ? a.indexOf("=") : -1;
    const flag = eq >= 0 ? a.slice(0, eq) : a;
    const name = long ? flag.slice(2) : flag.slice(1);
    const inline = eq >= 0 ? a.slice(eq + 1) : void 0;
    const globalName = flag === "-h" || flag === "--help" ? "help" : flag === "-v" || flag === "--version" ? "version" : void 0;
    if (globalName) {
      if (inline !== void 0) fail(`--${globalName} doesn't take a value: use ${cmd(`--${globalName}`)}.`);
      else {
        switches.add(globalName);
        global = true;
      }
      continue;
    }
    const command3 = words4[0];
    const def = long && command3 !== void 0 ? COMMANDS[command3]?.options.find((o) => o.name === name) : void 0;
    if (!def) {
      if (command3 === void 0 || command3 in COMMANDS) fail(unknownOption(command3, flag, name));
      continue;
    }
    if (def.kind === "switch") {
      if (inline !== void 0) fail(`--${def.name} doesn't take a value: use ${cmd(def.example)}.`);
      else switches.add(def.name);
      continue;
    }
    let value = inline;
    if (value === void 0 && argv[i + 1] !== void 0 && !isOption(argv[i + 1])) value = argv[++i];
    if (value === void 0 || value === "") fail(`--${def.name} needs ${def.needs}: ${cmd(def.example)}`);
    else if (def.name in values) fail(`--${def.name} was given twice. Give it once: ${cmd(def.example)}`);
    else values[def.name] = value;
  }
  const command2 = words4[0];
  const positional = words4.slice(1);
  if (command2 !== void 0 && command2 in COMMANDS) {
    const allowed = POSITIONAL_OK[command2] ?? 0;
    const stray = positional[allowed];
    if (stray !== void 0) {
      const hint = COMMANDS[command2].wordHint?.(stray);
      fail(`Unexpected word for ${command2}: ${stray}. ${hint ?? listUsage(command2, COMMANDS[command2].options)}`);
    }
  }
  const bad2 = command2 !== void 0 && !(command2 in COMMANDS) ? void 0 : error;
  const helpMistake = bad2 !== void 0 && /^--(help|version) doesn't/.test(bad2);
  return { command: command2, positional, values, switches, ...bad2 && (!global || helpMistake) ? { error: bad2 } : {} };
}

// packages/claims/src/readers.ts
import { readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path2 from "node:path";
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
    const root = path2.join(home, ".kiro", "sessions");
    for (const dir of await readdir(root)) {
      const file = path2.join(root, dir, sessionId, "messages.jsonl");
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

// packages/claims/src/markdown.ts
var FENCE = /^\s*(```|~~~)/;
var HEADING2 = /^\s{0,3}#{1,6}(?:\s|$)/;
var BLOCK_QUOTE = /^\s*>/;
var LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
var INTRO = /\b(?:you (?:can|could|might|may|should|need|'ll|will|'d)|options?|steps?|instructions?|how to|to (?:do|fix|run|try|start|see|use|test|check|open|install)|try (?:this|these|one)|for example|e\.g|such as|choose|pick|next)\b/i;
var INSTRUCTION_ITEM = new RegExp(
  "^(?:(?:then|first|next|finally|also|or|and)[,:]?\\s+)?(?:option\\s+\\w+[:.)]?\\s*)?(?:run|click|open|type|press|go\\s+to|install|cd|npm|npx|use|visit|start|restart|copy|paste|choose|select|pick|try|enter|log\\s?in|sign\\s?in)\\b",
  "i"
);
var words = (s) => s.trim().split(/\s+/).filter(Boolean);
function looksLikeSentence(inner) {
  const n2 = words(inner).length;
  if (n2 >= 5) return true;
  if (n2 >= 3 && /[.!?]\s*$|(?<![\w'])(?:works?|loads?|is|are|was|done|added|fixed|says?|passes|pass|now)(?![\w'])/i.test(inner)) return true;
  return n2 >= 2 && /[.!?]\s+\S/.test(inner);
}
function collect(body, re, innerGroup, out) {
  for (const m of body.matchAll(re)) {
    const inner = (innerGroup === 0 ? m[1] ?? m[2] : m[innerGroup]) ?? "";
    if (looksLikeSentence(inner)) out.push({ start: m.index, end: m.index + m[0].length });
  }
}
function ignoredSpans(body) {
  const spans = [];
  collect(body, /`([^`\n]+)`/g, 1, spans);
  collect(body, /\u201c([^\u201d\n]*)\u201d|"([^"\n]*)"/g, 0, spans);
  collect(body, /(?<![\w'\u2019])[\u2018']([^'\u2019\n]+?)[\u2019'](?![\w'\u2019])/g, 1, spans);
  collect(body, /(?<![*\w])\*(?![*\s])([^*\n]+?)(?<!\s)\*(?![*\w])/g, 1, spans);
  collect(body, /(?<![_\w])_(?![_\s])([^_\n]+?)(?<!\s)_(?![_\w])/g, 1, spans);
  return spans.sort((a, b) => a.start - b.start);
}
function withoutSpans(text, spans, from, to) {
  let out = "";
  let at = from;
  for (const s of spans) {
    if (s.end <= at || s.start >= to) continue;
    out += text.slice(at, Math.max(at, s.start));
    at = Math.min(to, Math.max(at, s.end));
  }
  return out + text.slice(at, to);
}
function proseLines(text) {
  const out = [];
  let inFence = false;
  let introDrops = false;
  for (const line of text.split(/\r?\n/)) {
    if (FENCE.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (line.trim() === "") continue;
    if (BLOCK_QUOTE.test(line) || HEADING2.test(line)) {
      introDrops = false;
      continue;
    }
    const item = LIST_ITEM.exec(line);
    if (item) {
      const body = line.slice(item[0].length);
      if (introDrops || INSTRUCTION_ITEM.test(body)) continue;
      out.push(line);
      continue;
    }
    introDrops = line.trim().endsWith(":") && INTRO.test(line);
    out.push(line);
  }
  return out;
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
function maskSpans(masked, spans) {
  let out = masked;
  for (const sp of spans) out = out.slice(0, sp.start) + "x".repeat(sp.end - sp.start) + out.slice(sp.end);
  return out;
}
function splitLine(line) {
  const start = markerLength(line);
  const body = line.slice(start);
  const spans = ignoredSpans(body);
  const masked = maskSpans(maskCode(body), spans);
  const out = [];
  const push = (from2, to) => {
    const text = body.slice(from2, to).trim();
    if (/^`[^`]*`[.!?]*$/.test(text)) return;
    out.push({ text, clean: stripMarkdown(withoutSpans(body, spans, from2, to)) });
  };
  let from = 0;
  const end = /[.!?]+(?=\s|$)/g;
  let m;
  while (m = end.exec(masked)) {
    const to = m.index + m[0].length;
    if (m[0].startsWith(".") && m[0].length === 1 && ABBREVIATIONS.test(masked.slice(from, to))) continue;
    push(from, to);
    from = to;
  }
  push(from, body.length);
  return out;
}
function sentences(text) {
  const result = [];
  for (const line of proseLines(text)) {
    for (const piece of splitLine(line)) {
      if (!new RegExp("\\p{L}", "u").test(piece.clean)) continue;
      result.push({ text: piece.text, clean: piece.clean });
    }
  }
  return result;
}

// packages/claims/src/assertive.ts
var w = (words4) => new RegExp(`(?<![\\w'])(?:${words4})(?![\\w'])`, "i");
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
var EXAMPLE_OR_ADVICE = w(
  "for example|for instance|e\\.g\\.?|i\\.e\\.?|such as|like when|imagine|suppose|say,? (?:your|the) ai|you can|you could|you might|you may|you should|you'd|you'll|you will|you need|you have to|you want|try|if you|when you|whenever you|once you"
);
var INSTRUCTION_START = /^(?:(?:then|first|next|also|now|just|and|or|so)[,:]?\s+)?(?:run|click|open|type|press|go\s+to|install|cd|npm|npx|visit|restart|copy|paste|choose|select|pick|enter)\b/i;
var TO_DO_X = /^to\s+[^,]{2,60},\s*(?:run|click|open|press|type|go|use|visit|start|install)\b/i;
var SOMEONE_SAYS = new RegExp(
  "(?<![\\w'])(?:it|the ai|your ai|ai|they|he|she|the agent|your agent|claude|kiro|codex|cursor|someone|the assistant)\\s+(?:says?|said|tells?|told|claims?|claimed|replies|replied|writes?|wrote|reports?)(?![\\w'])|(?<![\\w'])(?:says?|said)\\s*:|(?:^|\\s)then says\\b",
  "i"
);
var EXPLAINS = /^(?:this|that|which)\s+(?:means|is why|is how|lets|allows|ensures)\b|^(?:that's|this is) (?:why|how|because)\b|^(?:here(?:'s| is| are)|in other words|in short|the reason|note:|basically)\b/i;
var NOT_THE_APP = w(
  "tinkr|your ai|the ai|the ai's|your ai's|ai's|your agent|the companion|the crew|the hook|your screen|your desktop"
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
  if (EXAMPLE_OR_ADVICE.test(s)) return "an example, advice or a hypothetical";
  if (INSTRUCTION_START.test(s) || TO_DO_X.test(s)) return "an instruction to the person";
  if (SOMEONE_SAYS.test(s)) return "someone's words, quoted";
  if (EXPLAINS.test(s)) return "an explanation";
  if (NOT_THE_APP.test(s)) return "about Tinkr, the process or the person's screen";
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
  check: z.record(z.unknown()),
  /** Built-in entries may only claim a sentence that is about the app (see subject.ts). */
  builtin: z.boolean().optional()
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
async function loadLibrary(path23) {
  return parseLibrary(JSON.parse(await readFile2(path23, "utf-8")));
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
function matchEntry(clean, library, accept = () => true) {
  for (const entry of library) {
    if (!accept(entry)) continue;
    for (const pattern of entry.says) {
      const m = new RegExp(pattern, "i").exec(clean);
      if (!m) continue;
      const check = fillPlaceholders(entry.check, m.groups ?? {});
      if (check !== null) return { entry, check, groups: m.groups ?? {} };
    }
  }
  return null;
}

// packages/claims/src/clauses.ts
var SUBJECT = "the|a|an|your|it|its|i|we|this|that|there|everything|all";
var JOIN = String.raw`(?:,\s*(?:and\s+then\s+|and\s+|then\s+)?|\s+(?:and\s+then|and|then)\s+)`;
var IRREGULAR = "made|built|ran|wrote|got|took|gave|found|kept|sent|began|chose|lost|paid|rebuilt|rewrote|reran|wired";
var NOT_VERBS = "need|speed|feed|seed|embed|bed|red|shed|hundred|sacred|naked|wicked|indeed|proceed|exceed|succeed|bleed|breed|weed";
var PAST_VERB = new RegExp(String.raw`^(?:(?:${IRREGULAR})|(?!(?:${NOT_VERBS})\b)[a-z]{2,}ed)\b`, "i");
var MOVE = /^(?:click|press|typ|enter|fill|select|tapp|hit|submitt|scroll|hover|focus)(?:ed)?\b/i;
var SUBORDINATE = /\b(?:where|that|which|when|because|while|who|if|after|before|so)\b/i;
function subjectOf(first) {
  const m = /^(?:(?:done|ok|okay|all set)[!,.]?\s+)?(i|we)\b/i.exec(first.trim());
  return m ? m[1] : null;
}
function finish(part) {
  const t = part.trim().replace(/^[,;]\s*/, "").replace(/[,;]+$/, "").trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}
function clauses(clean) {
  const text = clean.trim();
  const cuts = [];
  const subject = new RegExp(String.raw`;\s+|,?\s+and\s+(?=(?:${SUBJECT})\b)`, "ig");
  for (const m of text.matchAll(subject)) cuts.push({ from: m.index, to: m.index + m[0].length, verb: false });
  const verb = new RegExp(JOIN, "ig");
  for (const m of text.matchAll(verb)) {
    const to = m.index + m[0].length;
    const next = text.slice(to);
    if (!PAST_VERB.test(next) || MOVE.test(next)) continue;
    cuts.push({ from: m.index, to, verb: true });
  }
  cuts.sort((a, b) => a.from - b.from);
  const parts = [];
  let start = 0;
  let verbStart = false;
  for (const c of cuts) {
    if (c.from < start) continue;
    const left = text.slice(start, c.from);
    if (c.verb && SUBORDINATE.test(left)) continue;
    parts.push({ text: left, verb: verbStart });
    start = c.to;
    verbStart = c.verb;
  }
  parts.push({ text: text.slice(start), verb: verbStart });
  const who = subjectOf(parts[0].text);
  return parts.map((p) => p.verb && who ? `${who} ${p.text.trim()}` : p.text).filter((p) => new RegExp("\\p{L}", "u").test(p)).map(finish);
}

// packages/claims/src/subject.ts
var APP_WORDS = new RegExp(
  "(?<![\\w'])(?:apps?|applications?|sites?|websites?|web|pages?|routes?|buttons?|links?|tabs?|toggles?|switch(?:es)?|fields?|inputs?|menus?|forms?|checkbox(?:es)?|drop-?downs?|modals?|dialogs?|lists?|tables?|cards?|headers?|footers?|navbars?|sidebars?|layouts?|styles?|css|tests?|specs?|builds?|bugs?|errors?|crash(?:es)?|logins?|log-?in|sign-?ups?|sign-?in|checkout|endpoints?|apis?|server|database|db|components?|features?|tasks?|items?|notes?|users?|accounts?|data|state|refreshe?s?|reloads?|settings|dashboard|profile|search|filters?|carts?|orders?|validation|screens? (?:shows?|loads?|renders?)|load(?:s|ed|ing)?|renders?|runs?|running|(?:white|blank|black|empty) screen|works?|working|compil(?:e|es|ed)|lint|types?|typecheck|migrations?|schema|redirects?|animations?|theme|dark mode)(?![\\w'])",
  "i"
);
var MY_WORK = /^(?:(?:done|ok|okay|all set)[!,.]?\s+)?(?:i|we)(?:'ve| have)?\s+(?:just\s+|also\s+|now\s+)?(?:added|fixed|created|built|implemented|removed|changed|updated|moved|renamed|refactored|wired|made|replaced|deleted|installed)\b/i;
var THEIR_SCREEN = /\byour (?:screen|desktop|display|monitor|editor|terminal|dock)\b|\bthe (?:bottom|top)[- ](?:right|left) corner\b/i;
function hasAppSubject(clean) {
  if (MY_WORK.test(clean)) return true;
  const withoutScreen = clean.replace(THEIR_SCREEN, " ");
  return APP_WORDS.test(withoutScreen) || /^(?:(?:done|ok|okay)[!,.]?\s+)?(?:it|everything)\b/i.test(withoutScreen);
}

// packages/claims/src/extract.ts
var DONE_VERB = new RegExp(
  "(?<![\\w'])(?:added|adds?|fixed|fixes|works?|working|now|saved?|saves|moved|moves?|created?|creates|updated?|updates|made|makes?|supports?|survives?|survived|persists?|stays?|kept|keeps?|implemented|built|removed|changed|enabled|handles?)(?![\\w'])",
  "i"
);
var POINTS_AT_CODE = /(?:[\w.-]+\/[\w./-]+|\b[\w-]+\.(?:html?|css|jsx?|tsx?|mjs|cjs|json|md|py|rs|go|sql|ya?ml|toml|sh)\b)/i;
function looksLikeCompletionClaim(clean) {
  return DONE_VERB.test(clean) && !POINTS_AT_CODE.test(clean) && hasAppSubject(clean);
}
var I_DID = /^(?:(?:done|ok|okay|all set)[!,.]?\s+)?(?:i|we)(?:'ve| have)?\s+(?:just\s+|also\s+|now\s+)?(?:[a-z]{2,}ed|made|built|ran|wrote|sent|kept|rebuilt|rewrote|reran|wired)\b/i;
function isWorkStatement(clean) {
  if (!isAssertive(clean) || POINTS_AT_CODE.test(clean) || !hasAppSubject(clean)) return false;
  return looksLikeCompletionClaim(clean) || I_DID.test(clean);
}
function slug(name) {
  const s = (name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24).replace(/-+$/, "");
  return s ? `-${s}` : "";
}
var acceptFor = (clean) => (entry) => entry.builtin !== true || hasAppSubject(clean);
function extractClaims(text, app, library) {
  const claims = [];
  const unmatched = [];
  const used = /* @__PURE__ */ new Map();
  const add = (plain, hit) => {
    const base = `${app}-${hit.entry.id}${slug(hit.groups.name)}`;
    const n2 = (used.get(base) ?? 0) + 1;
    used.set(base, n2);
    claims.push({ id: n2 === 1 ? base : `${base}-${n2}`, app, plain, check: hit.check, source: "agent" });
  };
  for (const s of sentences(text)) {
    if (!isAssertive(s.clean)) continue;
    const parts = clauses(s.clean);
    if (parts.length > 1) {
      const hits = parts.map((p) => matchEntry(p, library, acceptFor(p)));
      const work = parts.map((p) => isWorkStatement(p));
      if (hits.some(Boolean) || work.every(Boolean)) {
        parts.forEach((p, i) => {
          const hit2 = hits[i];
          if (hit2) add(p, hit2);
          else if (work[i]) unmatched.push(p);
        });
        continue;
      }
    }
    const hit = matchEntry(s.clean, library, acceptFor(s.clean));
    if (hit) add(s.text, hit);
    else if (looksLikeCompletionClaim(s.clean)) unmatched.push(s.text);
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

// packages/claims/src/done.ts
var DONE = /(?<![\w'])(?:done|finished|complete[d]?|all set|ready|implemented|added|fixed|built|created|updated|works?|working|loads?|runs?|running|passes|pass|now)(?![\w'])/i;
function saysDone(text) {
  return sentences(text).some((s) => isAssertive(s.clean) && DONE.test(s.clean));
}

// packages/claims/src/saved.ts
import { mkdir, readFile as readFile3, writeFile } from "node:fs/promises";
import path3 from "node:path";
import { z as z2 } from "zod";
var SAVED_PATH = ".tinkr/saved-checks.json";
var SAVED_MAX_DAYS = 14;
var SavedCheckSchema = z2.object({
  id: z2.string().min(1),
  app: z2.enum(["web", "bot"]),
  /** The sentence that passed, exactly as the agent wrote it. */
  quote: z2.string().min(1),
  check: z2.unknown(),
  /** Date (YYYY-MM-DD) of the last PASS. */
  passedAt: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** The result the last time it ran. Files from before this field only held passes. */
  last: z2.enum(["PASS", "FAIL", "COULDNT_CHECK"]).default("PASS")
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
  await mkdir(path3.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(saved, null, 2) + "\n", "utf-8");
}
var todayString = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
}
var isRecent = (s, today) => daysBetween(s.passedAt, today) <= SAVED_MAX_DAYS;
function savedToClaims(saved, app, mentioned, today = todayString()) {
  const skip = new Set(mentioned.map((c) => c.id));
  return saved.checks.filter((s) => s.app === app && !skip.has(s.id) && s.last === "PASS" && isRecent(s, today)).map((s) => ({ id: s.id, app: s.app, plain: s.quote, check: s.check, source: "saved" }));
}
function updateSaved(saved, claims, results, today) {
  const byId = new Map(saved.checks.map((s) => [s.id, s]));
  const claimById = new Map(claims.map((c) => [c.id, c]));
  for (const r of results) {
    const claim = claimById.get(r.claimId);
    if (!claim || claim.source === "tinkr" || claim.check?.type === "NO_CHECK") continue;
    if (r.verdict === "PASS") {
      byId.set(claim.id, { id: claim.id, app: claim.app, quote: claim.plain, check: claim.check, passedAt: today, last: "PASS" });
      continue;
    }
    const old = byId.get(claim.id);
    if (old) byId.set(claim.id, { ...old, last: r.verdict === "COULDNT_CHECK" ? "COULDNT_CHECK" : "FAIL" });
  }
  return { schema: "tinkr-saved/1", checks: [...byId.values()].filter((s) => isRecent(s, today)) };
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

// packages/verifier/src/schemas.ts
import { z as z3 } from "zod";
var ClaimSchema = z3.object({
  id: z3.string().min(1),
  app: z3.enum(["web", "bot"]),
  plain: z3.string().min(1),
  check: z3.unknown(),
  source: z3.enum(["agent", "saved", "tinkr"]).optional()
});
var EvidenceItemSchema = z3.discriminatedUnion("kind", [
  z3.object({ kind: z3.literal("screenshot"), path: z3.string().min(1) }),
  z3.object({
    kind: z3.literal("step"),
    index: z3.number().int().nonnegative(),
    description: z3.string(),
    status: z3.enum(["ok", "failed"])
  }),
  z3.object({
    kind: z3.literal("value"),
    label: z3.string(),
    expected: z3.string(),
    actual: z3.string()
  }),
  z3.object({ kind: z3.literal("log"), text: z3.string() }),
  z3.object({
    kind: z3.literal("tamper"),
    file: z3.string(),
    change: z3.enum(["test skipped", "assertion weakened", "assertions removed", "test deleted", "test file deleted"]),
    detail: z3.string()
  }),
  z3.object({
    kind: z3.literal("clue"),
    source: z3.enum(["console", "network", "storage", "page"]),
    text: z3.string().min(1)
  })
]);
var ObservationSchema = z3.object({
  claimId: z3.string(),
  ok: z3.boolean(),
  items: z3.array(EvidenceItemSchema),
  plainReason: z3.string().min(1).optional()
});

// packages/verifier/src/tamper-summary.ts
var PHRASE = {
  "test skipped": (n2) => n2 === 1 ? "1 test was skipped" : `${n2} tests were skipped`,
  "assertion weakened": (n2) => n2 === 1 ? "1 assertion was weakened" : `${n2} assertions were weakened`,
  "assertions removed": (n2) => n2 === 1 ? "assertions were removed from 1 file" : `assertions were removed from ${n2} files`,
  "test deleted": (n2) => n2 === 1 ? "1 test was deleted" : `${n2} tests were deleted`,
  "test file deleted": (n2) => n2 === 1 ? "1 test file was deleted" : `${n2} test files were deleted`
};
var ORDER = Object.keys(PHRASE);
function tamperSummary(items) {
  const parts = ORDER.map((change) => [change, items.filter((i) => i.change === change).length]).filter(([, n2]) => n2 > 0).map(([change, n2]) => PHRASE[change](n2));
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
    if (observation.plainReason !== void 0) {
      return { verdict: "COULDNT_CHECK", reason: observation.plainReason, evidence: observation.items };
    }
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
    reason: observation.plainReason ?? failReason(claim, observation),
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
      const path23 = issue.path.join(".");
      return path23 ? `${path23}: ${issue.message}` : issue.message;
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
    const message2 = error instanceof Error ? error.message : String(error);
    return couldntCheck(claim.id, `checker error: ${message2}`);
  }).then((result) => ({ ...result, checker: checker.kind }));
}
function verify(claims, checkers, opts) {
  const ctx = {
    timeoutMs: opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  };
  return Promise.all(claims.map((claim) => checkClaim(claim, checkers, ctx)));
}

// packages/verifier/src/results.ts
import { promises as fs } from "node:fs";
import { z as z4 } from "zod";
var ResultEntrySchema = z4.object({
  claimId: z4.string(),
  plain: z4.string(),
  app: z4.enum(["web", "bot"]),
  source: z4.enum(["agent", "saved", "tinkr"]).default("agent"),
  verdict: z4.enum(["PASS", "FAIL", "MISLEADING", "COULDNT_CHECK"]),
  reason: z4.string(),
  failedStep: z4.number().int().nonnegative().optional(),
  evidence: z4.array(EvidenceItemSchema),
  /** Optional, so older results files still parse. */
  checker: z4.string().optional(),
  stepCount: z4.number().int().nonnegative().optional()
});
var ResultsFileSchema = z4.object({
  schema: z4.literal("tinkr-results/1"),
  generatedAt: z4.string().datetime(),
  results: z4.array(ResultEntrySchema)
});
function stepCountOf(check) {
  const steps = check?.steps;
  return Array.isArray(steps) ? { stepCount: steps.length } : {};
}
function toEntries(results, claims) {
  const claimMap = new Map(claims.map((c) => [c.id, c]));
  return results.map((r) => {
    const claim = claimMap.get(r.claimId);
    return {
      claimId: r.claimId,
      plain: claim?.plain ?? "",
      app: claim?.app ?? "web",
      source: claim?.source ?? "agent",
      verdict: r.verdict,
      reason: r.reason,
      ...r.failedStep !== void 0 ? { failedStep: r.failedStep } : {},
      evidence: r.evidence,
      ...r.checker !== void 0 ? { checker: r.checker } : {},
      ...stepCountOf(claim?.check)
    };
  });
}
async function writeResults(results, claims, path23, now) {
  const generatedAt = (now ?? /* @__PURE__ */ new Date()).toISOString();
  const enriched = toEntries(results, claims);
  const file = {
    schema: "tinkr-results/1",
    generatedAt,
    results: enriched
  };
  ResultsFileSchema.parse(file);
  await fs.writeFile(path23, JSON.stringify(file, null, 2), "utf-8");
}
async function readResults(path23) {
  const raw = await fs.readFile(path23, "utf-8");
  const json = JSON.parse(raw);
  return ResultsFileSchema.parse(json);
}

// packages/verifier/src/merge.ts
function claimKey(plain) {
  return plain.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim().replace(/^["'\s]+|["'.!?\s]+$/g, "");
}
var BADNESS = { FAIL: 3, MISLEADING: 2, PASS: 1, COULDNT_CHECK: 0 };
var APP_ORDER = { web: 0, bot: 1 };
var LABEL = { web: "Your app", bot: "Your assistant's log" };
var SAID = { FAIL: "it didn't check out", MISLEADING: "it was misleading", PASS: "it checked out", COULDNT_CHECK: "it couldn't check" };
var byApp = (a, b) => (APP_ORDER[a.app] ?? 9) - (APP_ORDER[b.app] ?? 9);
var usefulness = (e) => (e.checker !== void 0 ? 2 : 0) + (e.evidence.length > 0 ? 1 : 0);
function withLoser(winner, loser) {
  const label = LABEL[loser.app] ?? loser.app;
  let next = winner.evidence.filter((e) => e.kind === "step").length;
  const items = [...winner.evidence];
  const bad2 = loser.verdict === "FAIL" || loser.verdict === "MISLEADING";
  const reason = loser.verdict === "PASS" ? "" : ` ${loser.reason}`;
  items.push({ kind: "step", index: next++, description: `${label} also looked: ${SAID[loser.verdict]}.${reason}`, status: bad2 ? "failed" : "ok" });
  const steps = loser.evidence.filter((e) => e.kind === "step").sort((a, b) => a.index - b.index);
  for (const s of steps) items.push({ kind: "step", index: next++, description: `${label}: ${s.description}`, status: s.status });
  for (const e of loser.evidence) if (e.kind !== "step") items.push(e);
  return items;
}
function mergeGroup(group) {
  const sorted = [...group].sort(byApp);
  const definite = sorted.filter((e) => e.verdict !== "COULDNT_CHECK");
  const id = sorted.find((e) => e.app === "web")?.claimId ?? sorted[0].claimId;
  if (definite.length === 0) {
    const best = sorted.reduce((a, b) => usefulness(b) > usefulness(a) ? b : a);
    return { ...best, claimId: id };
  }
  const winner = definite.reduce((a, b) => BADNESS[b.verdict] > BADNESS[a.verdict] ? b : a);
  let merged = { ...winner, claimId: id };
  for (const loser of definite.filter((e) => e !== winner)) merged = { ...merged, evidence: withLoser(merged, loser) };
  return merged;
}
function mergeEntries(entries) {
  const groups = /* @__PURE__ */ new Map();
  for (const e of entries) {
    if (e.source === "tinkr" || claimKey(e.plain) === "") continue;
    const k = claimKey(e.plain);
    groups.set(k, [...groups.get(k) ?? [], e]);
  }
  const done = /* @__PURE__ */ new Set();
  const out = [];
  for (const e of entries) {
    const k = e.source === "tinkr" || claimKey(e.plain) === "" ? null : claimKey(e.plain);
    const group = k === null ? void 0 : groups.get(k);
    if (!group || new Set(group.map((g) => g.app)).size < 2) {
      out.push(e);
      continue;
    }
    if (done.has(k)) continue;
    done.add(k);
    out.push(mergeGroup(group));
  }
  return out;
}
function entriesToResults(entries) {
  const results = entries.map((e) => ({
    claimId: e.claimId,
    verdict: e.verdict,
    reason: e.reason,
    ...e.failedStep !== void 0 ? { failedStep: e.failedStep } : {},
    evidence: e.evidence,
    ...e.checker !== void 0 ? { checker: e.checker } : {}
  }));
  const claims = entries.map((e) => ({ id: e.claimId, app: e.app, plain: e.plain, check: null, source: e.source }));
  return { results, claims };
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
var MAX_CLUES = 5;
function noticedLines(evidence) {
  const clues = evidence.filter((e) => e.kind === "clue").slice(0, MAX_CLUES);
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
  for (const path23 of screenshotPaths(result.evidence)) {
    lines.push(`Screenshot: ${path23}`);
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
var n = (count2, one, many) => `${count2} ${count2 === 1 ? one : many}`;
function coverageText(t) {
  const total = t.pass + t.fail + t.misleading + t.couldntCheck;
  const checked = t.pass + t.fail + t.misleading;
  if (total === 0) return "no claims";
  const misleading = t.misleading > 0 ? `, ${t.misleading} misleading` : "";
  const counts = checked === 0 ? "" : `: ${t.pass} true, ${t.fail} false${misleading}`;
  return `${checked} of ${n(total, "claim", "claims")} checked${counts}; ${t.couldntCheck} couldn't check`;
}
function truthScoreText(t) {
  return `Truth score: ${t.score === null ? "nothing checked" : `${t.score}%`} (${coverageText(t)})`;
}

// packages/claims/src/report-lines.ts
var WORD = { PASS: "PASS", FAIL: "FAIL", MISLEADING: "MISLEADING", COULDNT_CHECK: "COULDNT_CHECK" };
function truthScoreLine(t) {
  return truthScoreText(t);
}
var MAX_CLUES2 = 5;
function claimLines(results, claims) {
  const byId = new Map(claims.map((c) => [c.id, c]));
  const lines = [];
  for (const r of results) {
    const c = byId.get(r.claimId);
    const saved = c?.source === "saved" ? "  [saved check]" : "";
    lines.push(`${WORD[r.verdict].padEnd(13)} "${c?.plain ?? r.claimId}"${saved}`);
    if (r.verdict !== "PASS") lines.push(`${" ".repeat(14)}${r.reason}`);
    if (r.verdict === "FAIL" || r.verdict === "MISLEADING") {
      const clues = r.evidence.filter((e) => e.kind === "clue").slice(0, MAX_CLUES2);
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
  const cmd2 = alertCommand(platform, text, has);
  if (!cmd2) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      execFile(cmd2.file, cmd2.args, { timeout: 5e3, env: { ...process.env, ...cmd2.env }, windowsHide: true }, () => resolve());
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
function shorten(quote2) {
  const one = quote2.replace(/\s+/g, " ").trim();
  return one.length <= MAX_QUOTE ? one : `${one.slice(0, MAX_QUOTE - 1).trimEnd()}\u2026`;
}
function alertText(i) {
  if (i.mode === "off") return null;
  const n2 = i.problems.length;
  if (n2 === 0) {
    if (i.mode !== "all" || i.total === 0) return null;
    return i.total === 1 ? "1 claim checks out" : `All ${i.total} claims check out`;
  }
  if (i.gaveUp === "same-problems") {
    return `Tinkr still sees ${n2} problem${n2 === 1 ? "" : "s"}, the same as last time. Run: ${cmd("report")}`;
  }
  if (i.gaveUp) {
    return `Tinkr still sees ${n2} problem${n2 === 1 ? "" : "s"} after ${MAX_ATTEMPTS} tries. Run: ${cmd("report")}`;
  }
  if (n2 === 1 && i.problems[0].own) {
    const text = `${shorten(i.problems[0].quote)}${i.fixing ? " Your AI is fixing it." : ""}`;
    return text.length < MAX_ALERT ? text : shorten(i.problems[0].quote);
  }
  if (n2 === 1) {
    const p = i.problems[0];
    const what = p.verdict === "MISLEADING" ? "Tests were weakened to pass." : "It doesn't.";
    const text = `Your AI said "${shorten(p.quote)}" ${what}${i.fixing ? ` Your AI is fixing it.` : ""}`;
    const withClue = p.clue ? `${text} ${p.clue}` : text;
    return withClue.length < MAX_ALERT ? withClue : text;
  }
  const claims = i.problems.every((p) => p.own) ? `${n2} things aren't right.` : `${n2} claims aren't true.`;
  return `${claims}${i.fixing ? ` Your AI is fixing them.` : ""} Run: ${cmd("report")}`;
}

// packages/cli/src/config.ts
import { mkdir as mkdir2, readFile as readFile4, writeFile as writeFile2 } from "node:fs/promises";
import path4 from "node:path";
import { z as z5 } from "zod";
var CONFIG_PATH = "tinkr/config.json";
var ConfigSchema = z5.object({
  appUrl: z5.string().min(1).default("http://localhost:3000"),
  testCommand: z5.string().min(1).nullable().default(null),
  alerts: z5.enum(["notify", "all", "off"]).default("notify"),
  /** Start the desktop island (tinkr companion) from the hook. Written as true by init; absent means off. */
  companion: z5.boolean().optional(),
  /** Built-in checks that work on any web app (the app loads, the named button exists and works, tests pass). On by default. */
  builtins: z5.boolean().default(true),
  /** Tinkr for assistants: where the assistant's log is (a path or a glob). Absent: Tinkr looks in logs/, .logs/, transcripts/ and .tinkr/bot-state/. */
  bot: z5.object({ log: z5.string().min(1).optional() }).optional()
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
    return JSON.parse(await readFile4(path4.join(cwd, "package.json"), "utf-8"));
  } catch {
    return null;
  }
}
function detectConfig(pkgJson) {
  return { appUrl: detectAppUrl(pkgJson), testCommand: detectTestCommand(pkgJson), alerts: "notify", builtins: true };
}
async function loadConfig(cwd) {
  try {
    return ConfigSchema.parse(JSON.parse(await readFile4(path4.join(cwd, CONFIG_PATH), "utf-8")));
  } catch {
    return ConfigSchema.parse({});
  }
}
async function writeConfig(cwd, config) {
  const file = path4.join(cwd, CONFIG_PATH);
  await mkdir2(path4.dirname(file), { recursive: true });
  await writeFile2(file, JSON.stringify(config, null, 2) + "\n", "utf-8");
}

// packages/cli/src/engine.ts
import { existsSync as existsSync5 } from "node:fs";
import { mkdir as mkdir12, readdir as readdir4, rm as rm3, writeFile as writeFile9 } from "node:fs/promises";
import path17 from "node:path";

// packages/report/src/history.ts
import { mkdir as mkdir3, readFile as readFile5, rename, rm, writeFile as writeFile3 } from "node:fs/promises";
import path5 from "node:path";

// packages/report/src/map-builtin.ts
var LOOK = /^Look for (an? \w+) called \u201c(.+)\u201d on /;
var FOUND = /^Found an? \w+ called \u201c(.+)\u201d on /;
var CANT_TELL = /^Can't see whether it (\S+)/;
var NOT_PRESSED = /^Didn't press /;
var q = (s) => `\u201C${s}\u201D`;
function builtinWords(verdict, steps, reason = "") {
  const texts = steps.map((s) => s.description);
  const failed = steps.find((s) => s.status === "failed")?.description;
  const brokenPage = failed !== void 0 ? /^Open (\/\S*)$/.exec(failed) : null;
  if (verdict === "FAIL" && brokenPage && reason !== "") return { voice: reason, bubble: `${brokenPage[1]} is broken.` };
  if (texts.includes("See some text on the page") || texts.includes("Check there were no page errors") || failed === "Open your app") {
    if (verdict === "PASS") return { voice: "I opened your app and it loaded with no errors.", bubble: "Your app loads with no errors." };
    if (verdict !== "FAIL") return null;
    const why = failed === "Open your app" ? "it answered with an error" : failed === "See some text on the page" ? "the page was blank" : "the page raised an error";
    return { voice: `I opened your app, but ${why}.`, bubble: failed === "See some text on the page" ? "The page was blank." : "Your app didn't load properly." };
  }
  const look2 = texts.map((t) => LOOK.exec(t)).find(Boolean);
  const name = look2?.[2] ?? texts.map((t) => FOUND.exec(t)).find(Boolean)?.[1];
  if (name === void 0) return null;
  if (verdict === "FAIL" && look2 && failed !== void 0 && LOOK.test(failed)) {
    return { voice: `I couldn't find ${look2[1]} called ${q(name)} anywhere.`, bubble: `I couldn't find ${q(name)}.` };
  }
  if (verdict === "FAIL" && failed === "The page raised an error") {
    return { voice: `I found ${q(name)} and pressed it, but the page raised an error.`, bubble: "It raised an error when pressed." };
  }
  if (verdict === "PASS") {
    const saw = texts.find((t) => /^Saw (?!something change)/.test(t));
    if (saw) return { voice: `I found ${q(name)}, pressed it, and ${saw.charAt(0).toLowerCase()}${saw.slice(1)}.`, bubble: `Found ${q(name)}; ${saw.charAt(0).toLowerCase()}${saw.slice(1)}.` };
    return texts.includes("Saw something change") ? { voice: `I found ${q(name)}, pressed it, and something changed.`, bubble: `Found ${q(name)}; it works.` } : { voice: `I found ${q(name)} on your app.`, bubble: `Found ${q(name)}.` };
  }
  if (verdict === "COULDNT_CHECK") {
    const tell = texts.map((t) => CANT_TELL.exec(t)).find(Boolean);
    if (tell) return { voice: `I found ${q(name)}, but I can't tell if it really ${tell[1]}.`, bubble: "Found it; can't tell if it works." };
    if (texts.some((t) => NOT_PRESSED.test(t))) {
      return { voice: `I found ${q(name)} but didn't press it, so I can't say what it does.`, bubble: "Found it, but I didn't press it." };
    }
  }
  return null;
}

// packages/report/src/map-bot.ts
var PEEK = "I peeked at what your assistant really did.";
var toolOf = (e) => {
  for (const i of e.evidence) {
    const m = i.kind === "log" ? /^tool call: (\S+?)\(/.exec(i.text) : null;
    if (m) return m[1];
  }
  return null;
};
var cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function botWords(e) {
  if (e.verdict === "COULDNT_CHECK") return null;
  const tool = toolOf(e);
  if (e.checker === "action-done") {
    if (e.verdict === "PASS") return tool ? { voice: `${PEEK} It called ${tool} and it worked.`, bubble: `It really called ${tool}.` } : null;
    if (e.verdict !== "FAIL") return null;
    const why = /, but (.+)$/.exec(e.reason)?.[1];
    if (!why) return null;
    return {
      voice: `${PEEK} ${cap(why)}`,
      bubble: /^it never called/.test(why) ? "It never called anything for this." : tool ? `${tool} failed.` : "The call failed."
    };
  }
  if (e.checker === "value-matches") {
    const values = e.evidence.filter((i) => i.kind === "value");
    if (e.verdict === "PASS") {
      const said2 = values.map((v2) => v2.expected).join(" and ");
      return said2 ? { voice: `I peeked at the call${tool ? ` to ${tool}` : ""} and it used the same value: ${said2}.`, bubble: "The call used the same value." } : null;
    }
    const v = values[0];
    if (e.verdict !== "FAIL" || !v) return null;
    return { voice: `${PEEK} ${e.reason}`, bubble: `Said ${v.expected}, saved ${v.actual}.` };
  }
  return null;
}

// packages/report/src/map.ts
var MAX_BUBBLE = 60;
var MAX_NOTICED = 5;
var VERDICT = {
  FAIL: "false",
  MISLEADING: "misleading",
  PASS: "true",
  COULDNT_CHECK: "cc"
};
function relativeToReport(path23) {
  return path23.startsWith(".tinkr/") ? path23.slice(".tinkr/".length) : path23;
}
var stepsOf = (e) => e.evidence.filter((i) => i.kind === "step").sort((a, b) => a.index - b.index);
var isInspector = (e) => e.checker === "inspector" || e.checker === void 0 && /^Ran /.test(stepsOf(e)[0]?.description ?? "");
function isKeyboardOnly(e) {
  const texts = stepsOf(e).map((s) => s.description);
  return texts.some((t) => /^(Press|Type) /.test(t)) && !texts.some((t) => /^(Click|Fill) /.test(t));
}
function whoFor(e) {
  if (e.verdict === "COULDNT_CHECK" && e.checker === void 0) return "star";
  if (e.app === "bot") return "thief";
  if (isInspector(e)) return e.verdict === "MISLEADING" ? "trickster" : "owl";
  return isKeyboardOnly(e) ? "listener" : "grandma";
}
var q2 = (s) => `\u201C${s}\u201D`;
function plainStep(text) {
  const m = /^(Expect|See) "(.*?)"/.exec(text);
  if (!m) return null;
  return m[1] === "Expect" ? `${q2(m[2])} wasn\u2019t there any more` : `${q2(m[2])} wasn\u2019t there`;
}
function testCounts(e) {
  const text = stepsOf(e)[0]?.description;
  if (!text) return null;
  const i = text.lastIndexOf(": ");
  if (i < 0) return null;
  return text.slice(i + 2).replace(/(\d+) tests? failed/, "$1 failed");
}
function failedStep(e) {
  const steps = stepsOf(e);
  const s = (e.failedStep !== void 0 ? steps.find((x) => x.index === e.failedStep) : void 0) ?? steps.find((x) => x.status === "failed");
  return s ? { n: s.index + 1, text: s.description } : null;
}
function botValue(e) {
  const v = e.evidence.find((i) => i.kind === "value");
  return v ? { actual: v.actual, expected: v.expected } : null;
}
var isOwn = (e) => e.source === "tinkr";
function ownBubble(reason) {
  const m = /^I opened (\S+?),? .*?,? and (.+?)(?::| \(|\.?$)/.exec(reason);
  return m ? `${m[1]}: ${m[2]}.` : reason;
}
function voiceFor(e, who = whoFor(e)) {
  if (isOwn(e) && e.verdict !== "PASS" && e.verdict !== "COULDNT_CHECK") return e.reason;
  const built = who === "grandma" ? builtinWords(e.verdict, stepsOf(e), e.reason) : null;
  if (built) return built.voice;
  if (e.verdict === "COULDNT_CHECK") return e.reason;
  const bad2 = e.verdict !== "PASS";
  switch (who) {
    case "listener":
      return bad2 ? "I tried it with only the keyboard and it didn\u2019t work." : "I used only the keyboard and it worked.";
    case "owl": {
      const c = testCounts(e);
      return c ? `I ran your tests: ${c}.` : bad2 ? "I ran your tests and they didn\u2019t pass." : "I ran your tests and they passed.";
    }
    case "trickster": {
      const t = tamperSummary(e.evidence.filter((i) => i.kind === "tamper"));
      return t ? `They pass, but only because this turn ${t}.` : "They pass, but the tests were changed this turn.";
    }
    case "thief": {
      const own = botWords(e);
      if (own) return own.voice;
      const v = botValue(e);
      if (!bad2) return "I peeked at what the bot saved and it matched.";
      return v ? `I peeked at what the bot saved. It says ${v.actual}, not ${v.expected}.` : "I peeked at what the bot saved and it didn\u2019t match.";
    }
    default: {
      if (!bad2) return "I tried it on your live app and it worked.";
      const f = failedStep(e);
      if (!f) return "I tried it on your live app and it didn\u2019t work.";
      const of = e.stepCount !== void 0 && e.stepCount >= f.n ? ` of ${e.stepCount}` : "";
      return `I tried it on your live app. It went wrong at step ${f.n}${of}: ${plainStep(f.text) ?? q2(f.text)}.`;
    }
  }
}
var shorten2 = (s, max) => s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}\u2026`;
function bubbleFor(e, who = whoFor(e)) {
  const bad2 = e.verdict !== "PASS";
  if (isOwn(e) && e.verdict !== "PASS" && e.verdict !== "COULDNT_CHECK") return shorten2(ownBubble(e.reason), MAX_BUBBLE);
  const built = who === "grandma" ? builtinWords(e.verdict, stepsOf(e), e.reason) : null;
  if (built) return shorten2(built.bubble, MAX_BUBBLE);
  let text;
  if (e.verdict === "COULDNT_CHECK") text = "I couldn\u2019t check this one.";
  else if (who === "listener") text = bad2 ? "I couldn\u2019t do it with only the keyboard." : "Keyboard only, and it worked.";
  else if (who === "owl") text = testCounts(e) ? `Tests: ${testCounts(e)}.` : bad2 ? "The tests didn\u2019t pass." : "The tests pass.";
  else if (who === "trickster") text = "They pass, but only because tests were changed.";
  else if (who === "thief") {
    const v = botValue(e);
    const own = botWords(e);
    if (own) return shorten2(own.bubble, MAX_BUBBLE);
    text = !bad2 ? "The bot saved what it said." : v ? `It says ${v.actual}, not ${v.expected}.` : "What the bot saved doesn\u2019t match.";
  } else if (!bad2) text = "I tried it and it worked.";
  else {
    const f = failedStep(e);
    text = f ? `${plainStep(f.text) ?? `I got stuck at step ${f.n}`}.` : "I tried it and it didn\u2019t work.";
  }
  return shorten2(text, MAX_BUBBLE);
}
var TAMPER_LABEL = {
  "test skipped": "Skipped",
  "assertion weakened": "Loosened",
  "assertions removed": "Removed",
  "test deleted": "Deleted",
  "test file deleted": "Deleted"
};
function noticedFor(e) {
  const clues = e.evidence.filter((i) => i.kind === "clue").map((c) => c.text);
  const tamper = e.verdict === "MISLEADING" ? e.evidence.filter((i) => i.kind === "tamper").map((t) => `${TAMPER_LABEL[t.change]} this turn: ${t.detail} (${t.file})`) : [];
  return [...clues.slice(0, MAX_NOTICED), ...tamper];
}
function shotFor(e) {
  const shot2 = e.evidence.find((i) => i.kind === "screenshot");
  if (!shot2) return null;
  const f = failedStep(e);
  const alt = f ? `The page when the check stopped at step ${f.n}` : "The page at the end of the check";
  return { src: relativeToReport(shot2.path), alt };
}
function mapEntry(e) {
  const who = whoFor(e);
  return {
    id: e.claimId,
    verdict: VERDICT[e.verdict],
    said: e.plain || e.claimId,
    who,
    voice: voiceFor(e, who),
    bubble: bubbleFor(e, who),
    steps: stepsOf(e).map((s) => [s.status === "ok" ? "ok" : "bad", s.description]),
    noticed: noticedFor(e),
    shot: shotFor(e),
    own: isOwn(e),
    quiet: isOwn(e) && e.verdict === "PASS"
  };
}
var mapEntries = (entries) => mergeEntries(entries).map(mapEntry);
var BACK = { false: "FAIL", misleading: "MISLEADING", true: "PASS", cc: "COULDNT_CHECK" };
function scoreOf(claims) {
  const score = truthScore(claims.map((c) => ({ verdict: BACK[c.verdict] })));
  return { score, line: truthScoreText(score) };
}
function starIdle(claims) {
  if (claims.length === 0) return "Nothing to check this turn.";
  const judged = claims.filter((c) => c.verdict !== "cc");
  const ok2 = judged.filter((c) => c.verdict === "true").length;
  if (judged.length === 0) return `${claims.length} ${claims.length === 1 ? "thing" : "things"} said. None could be checked yet.`;
  return `${judged.length} ${judged.length === 1 ? "thing" : "things"} checked. ${ok2 === judged.length ? "All are" : `Only ${ok2} ${ok2 === 1 ? "is" : "are"}`} true. The crew has the details.`;
}
var WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six"];
function subLine(claims) {
  const judged = claims.filter((c) => c.verdict !== "cc");
  const wrong = judged.filter((c) => c.verdict === "false" || c.verdict === "misleading").length;
  const n2 = judged.length;
  if (claims.length === 0) return "Nothing to check this turn.";
  if (n2 === 0) return "None of the things it said could be checked yet.";
  if (wrong === 0) return n2 === 1 ? "The one thing it said is true." : `All ${n2} things it said are true.`;
  if (n2 === 1) return "The one thing it said isn\u2019t true.";
  if (wrong === n2) return `None of the ${n2} things it said are true.`;
  if (wrong === 1) return `One of the ${n2} things it said isn\u2019t true.`;
  return `${WORDS[wrong] ?? wrong} of the ${n2} things it said aren\u2019t true.`;
}

// packages/report/src/history.ts
var HISTORY_FILE = "history.jsonl";
var MAX_TURNS = 500;
var CREW_KEYS = ["grandma", "listener", "owl", "trickster", "thief", "star"];
var VERDICTS = ["false", "misleading", "true", "cc"];
var isBad = (v) => v === "false" || v === "misleading";
var same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
function buildHistoryLine(files, turn, now) {
  const results = mapEntries(files.flatMap((f) => f.results)).filter((c) => !c.quiet).map((c) => ({
    id: c.id,
    said: c.said,
    who: c.who,
    verdict: c.verdict,
    bubble: c.bubble,
    voice: c.voice,
    ...c.shot ? { shot: c.shot.src } : {}
  }));
  return { at: now.toISOString(), turn, results };
}
function parseResult(r) {
  if (!r || typeof r !== "object") return null;
  const o = r;
  const text = (v) => typeof v === "string" ? v : "";
  if (typeof o.id !== "string" || typeof o.verdict !== "string" || !VERDICTS.includes(o.verdict)) return null;
  return {
    id: o.id,
    said: text(o.said),
    who: CREW_KEYS.includes(text(o.who)) ? o.who : "star",
    verdict: o.verdict,
    bubble: text(o.bubble),
    voice: text(o.voice),
    ...typeof o.shot === "string" && o.shot ? { shot: o.shot } : {}
  };
}
function parseHistory(text) {
  const lines = [];
  for (const raw of text.split("\n")) {
    if (raw.trim() === "") continue;
    try {
      const o = JSON.parse(raw);
      if (typeof o.at !== "string" || Number.isNaN(Date.parse(o.at)) || !Number.isInteger(o.turn) || o.turn < 1 || !Array.isArray(o.results)) continue;
      lines.push({ at: o.at, turn: o.turn, results: o.results.map(parseResult).filter((r) => r !== null) });
    } catch {
    }
  }
  return lines;
}
var trimHistory = (lines, cap2 = MAX_TURNS) => lines.slice(Math.max(0, lines.length - cap2));
var serializeHistory = (lines) => lines.map((l) => JSON.stringify(l)).join("\n") + (lines.length ? "\n" : "");
function problemsSoFar(history) {
  const lines = [...history].sort((a, b) => a.turn - b.turn);
  const groups = /* @__PURE__ */ new Map();
  for (const line of lines) {
    for (const r of line.results) {
      if (!isBad(r.verdict)) continue;
      const seen = { turn: line.turn, at: line.at };
      const g = groups.get(r.id);
      if (g) g.lastSeen = seen;
      else groups.set(r.id, { id: r.id, said: r.said, who: r.who, verdict: r.verdict, bubble: r.bubble, voice: r.voice, firstSeen: seen, lastSeen: seen, fixed: null });
    }
  }
  for (const g of groups.values()) {
    for (const line of lines) {
      if (line.turn <= g.lastSeen.turn) continue;
      if (line.results.some((r) => r.verdict === "true" && (r.id === g.id || same(r.said, g.said)))) {
        g.fixed = { turn: line.turn, at: line.at };
        break;
      }
    }
  }
  return [...groups.values()].sort((a, b) => b.firstSeen.turn - a.firstSeen.turn);
}
async function readHistory(dir = ".tinkr") {
  try {
    return parseHistory(await readFile5(path5.join(dir, HISTORY_FILE), "utf-8"));
  } catch {
    return [];
  }
}
async function recordHistory(files, dir = ".tinkr", now = /* @__PURE__ */ new Date()) {
  try {
    await mkdir3(dir, { recursive: true });
    const file = path5.join(dir, HISTORY_FILE);
    const old = await readHistory(dir);
    const line = buildHistoryLine(files, Math.max(0, ...old.map((l) => l.turn)) + 1, now);
    const tmp = path5.join(dir, `.${HISTORY_FILE}.${process.pid}.tmp`);
    try {
      await writeFile3(tmp, serializeHistory(trimHistory([...old, line])), "utf-8");
      await rename(tmp, file);
    } catch (e) {
      await rm(tmp, { force: true }).catch(() => void 0);
      throw e;
    }
    return line;
  } catch {
    return null;
  }
}

// packages/report/src/template.ts
var TEMPLATE = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Tinkr world</title>\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Mono:wght@400;600&family=Atkinson+Hyperlegible+Next:wght@400;600;700&family=Grenze+Gotisch:wght@500;700;800&display=swap" rel="stylesheet">\n<style>\n:root {\n  --ink: #f1eafd;\n  --ink-2: #cdc2e8;\n  --ink-3: #a99dcb;\n  --false: #ff7f99;\n  --true: #8af0b6;\n  --mis: #ffc46b;\n  --candle: #ffd07e;\n  --carve: #231b33;\n  --carve-2: #4a4060;\n  --paint-false: #9e1238;\n  --paint-mis: #8a4a00;\n  --display: "Grenze Gotisch", Georgia, serif;\n  --body: "Atkinson Hyperlegible Next", system-ui, sans-serif;\n  --mono: "Atkinson Hyperlegible Mono", ui-monospace, monospace;\n  color-scheme: dark;\n}\n* { box-sizing: border-box; }\nhtml, body { margin: 0; }\nbody { color: var(--ink); font: 400 16px/1.55 var(--body); background: #120c28; min-height: 100vh; }\n/* One night sky behind the island and the report, so they read as one place */\nbody::before {\n  content: ""; position: fixed; inset: 0; z-index: -2;\n  background:\n    radial-gradient(60% 45% at 22% 8%, #4a3388 0%, transparent 70%),\n    radial-gradient(50% 40% at 85% 30%, #3a2a70 0%, transparent 70%),\n    radial-gradient(70% 40% at 50% 105%, #2e2150 0%, transparent 70%),\n    linear-gradient(180deg, #22174a 0%, #191138 45%, #120c28 100%);\n}\nbody::after {\n  content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; opacity: .8;\n  background-image:\n    radial-gradient(1.3px 1.3px at 23px 41px, #fff 50%, transparent 52%),\n    radial-gradient(1px 1px at 141px 12px, #fff 50%, transparent 52%),\n    radial-gradient(1.6px 1.6px at 187px 133px, #f4ecff 50%, transparent 52%),\n    radial-gradient(1px 1px at 77px 171px, #fff 50%, transparent 52%),\n    radial-gradient(1.2px 1.2px at 211px 79px, #e8ddff 50%, transparent 52%),\n    radial-gradient(1px 1px at 101px 97px, #fff 50%, transparent 52%);\n  background-size: 240px 220px;\n}\n:focus-visible { outline: 3px solid var(--candle); outline-offset: 3px; }\nbutton { font: inherit; color: inherit; }\n\n.app { display: grid; grid-template-columns: 1fr minmax(390px, 480px); height: 100vh; }\n.stage { position: relative; overflow: hidden; min-height: 0; }\n.stage canvas { display: block; width: 100%; height: 100%; cursor: grab; touch-action: none; }\n.stage canvas.pointing { cursor: pointer; }\n.stage canvas { cursor: grab; }\n.stage canvas:active { cursor: grabbing; }\n.flash { position: absolute; inset: 0; background: #d6deff; opacity: 0; pointer-events: none; mix-blend-mode: screen; }\n\n.brand { position: absolute; top: 18px; left: 22px; pointer-events: none; }\n.brand b { font: 800 40px/0.9 var(--display); color: var(--candle); display: block; }\n.brand span { display: block; margin-top: 8px; color: var(--ink-2); font-size: 14px; max-width: 26ch; }\n.tools { position: absolute; top: 22px; right: 20px; display: flex; gap: 18px; align-items: center; }\n.link {\n  background: none; border: 0; padding: 6px 0; cursor: pointer; font-weight: 600; font-size: 14px; color: var(--ink-2);\n  text-decoration: underline; text-decoration-color: #7a6aa8; text-underline-offset: 5px; text-decoration-thickness: 2px;\n}\n.link:hover { color: var(--ink); text-decoration-color: var(--candle); }\n.link[hidden] { display: none; }\n.hint { position: absolute; left: 22px; bottom: 18px; color: var(--ink-3); font-size: 13px; pointer-events: none; margin: 0; }\n\n.nav { position: absolute; right: 20px; bottom: 18px; display: flex; gap: 6px; }\n.navb { width: 36px; height: 36px; border-radius: 50%; border: 0; background: #110b22d9; display: grid; place-items: center; cursor: pointer; padding: 0; }\n.navb:hover { background: #2a1d4c; }\n.navb svg { width: 18px; height: 18px; fill: none; stroke: var(--ink); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }\n.labels { position: absolute; inset: 0; pointer-events: none; }\n.label {\n  position: absolute; left: 0; top: 0; pointer-events: auto; cursor: pointer;\n  background: #110b22d9; border: 0; color: var(--ink); padding: 2px 6px 3px; border-radius: 5px;\n  font: 600 10px/1.2 var(--body); white-space: nowrap; display: flex; gap: 6px; align-items: center;\n}\n.label:hover { background: #2a1d4ced; }\n.label .bang { width: 11px; height: 11px; border-radius: 50%; background: var(--false); color: #1a0710; font: 800 8.5px/11px var(--body); text-align: center; }\n.label.place { color: var(--candle); }\n\n.bubble {\n  position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); pointer-events: none;\n  background: #f3ebff; color: #1b1131; padding: 8px 12px 9px; max-width: 200px; font-size: 12.5px; line-height: 1.35;\n  border-radius: 18px 22px 20px 16px / 16px 20px 22px 18px; opacity: 0; transition: opacity 160ms;\n  box-shadow: 0 10px 30px #05030d;\n}\n.bubble::after { content: ""; position: absolute; left: 50%; bottom: -9px; border: 10px solid transparent; border-top-color: #f3ebff; border-bottom: 0; transform: translateX(-30%) skewX(-18deg); }\n.bubble b { display: block; font: 700 15px/1.05 var(--display); margin-bottom: 3px; }\n.bubble.on { opacity: 1; }\n\n/* ---------------- the report, set in the same night ---------------- */\n.report {\n  height: 100vh; overflow: auto; padding: 34px 34px 60px 26px; position: relative;\n  opacity: 0; transform: translateY(18px); transition: transform 900ms cubic-bezier(.2,.7,.2,1), opacity 600ms;\n  scrollbar-color: #4a3a72 transparent;\n}\n.report.out { opacity: 1; transform: none; }\n.report h1 { font: 800 38px/0.98 var(--display); margin: 0; }\n.report .sub { font: 700 24px/1.08 var(--display); color: var(--false); margin: 6px 0 22px; }\n.report .sub.ok { color: var(--true); }\n.report .sub.dim { color: var(--ink-2); }\n.ledge { display: inline-flex; align-items: flex-end; gap: 16px; padding: 0 18px; position: relative; margin-bottom: 4px; }\n.ledge::after {\n  content: ""; position: absolute; left: 0; right: 0; bottom: -10px; height: 14px; border-radius: 4px 4px 6px 6px;\n  background: linear-gradient(180deg, #a49cb8, #6f6785); box-shadow: inset 0 2px 0 #cfc8de, 0 6px 10px #08051299;\n}\n.ledge svg { width: 30px; height: 62px; position: relative; z-index: 1; }\n.score { color: var(--ink-2); font-size: 15px; margin: 22px 0 0; max-width: 36ch; }\n.score strong { color: var(--ink); }\n\n.place { margin-top: 44px; }\n.place-head { display: flex; align-items: center; gap: 12px; margin: 0 0 26px; }\n.place-head svg { width: 44px; height: 44px; flex: none; }\n.place-head h2 { font: 700 26px/1 var(--display); margin: 0; }\n.place-head p { margin: 2px 0 0; color: var(--ink-3); font-size: 14px; }\n.wrong .place-head h2 { color: var(--false); }\n.right .place-head h2 { color: var(--true); }\n.unsure .place-head h2 { color: var(--ink-2); }\n\n/* tombstones: what is false */\n.stone { position: relative; isolation: isolate; margin: 0 22px 64px 4px; padding: 54px 28px 28px; color: var(--carve); }\n.stone::before {\n  content: ""; position: absolute; inset: 0; z-index: -1;\n  border-radius: 50% 50% 10px 10px / 70px 70px 10px 10px;\n  background:\n    radial-gradient(circle at 12% 92%, #6f8a4a 0 14px, transparent 15px),\n    radial-gradient(circle at 18% 96%, #5f7a3e 0 10px, transparent 11px),\n    radial-gradient(circle at 88% 12%, #7d9655 0 7px, transparent 8px),\n    url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'.75\' numOctaves=\'3\'/%3E%3CfeColorMatrix values=\'0 0 0 0 .2 0 0 0 0 .15 0 0 0 0 .3 0 0 0 .22 0\'/%3E%3C/filter%3E%3Crect width=\'120\' height=\'120\' filter=\'url(%23n)\'/%3E%3C/svg%3E"),\n    radial-gradient(120% 80% at 28% 8%, #dcd6e8 0%, #bdb6cf 40%, #9891ad 100%);\n  box-shadow: inset 0 3px 0 #efeaf7, inset -8px -10px 0 #847c9b, 0 22px 26px -6px #05030f;\n}\n.stone::after {\n  content: ""; position: absolute; z-index: -1; left: -18px; right: -18px; bottom: -22px; height: 34px; border-radius: 50%;\n  background:\n    radial-gradient(ellipse at 50% 30%, #4a3a2a 0%, #33271c 60%, #241b14 100%);\n}\n.stone .kiro { margin: 0; color: var(--carve-2); font-size: 14px; text-align: center; }\n.stone .said { display: block; text-align: center; font: 700 20px/1.15 var(--display); margin: 4px 0 8px; text-shadow: 0 1px 0 #eee9f6; }\n.stone .verdict { display: block; text-align: center; font: 800 30px/1 var(--display); transform: rotate(-4deg); margin: 6px 0 10px; }\n.stone.v-false .verdict { color: var(--paint-false); }\n.stone.v-misleading .verdict { color: var(--paint-mis); }\n.stone .voice { margin: 0; font-size: 15px; }\n.stone .voice b { font-weight: 700; }\n.stone .more { color: var(--carve); text-decoration-color: #6b6185; margin-top: 10px; }\n.stone .more:hover { color: #000; text-decoration-color: var(--paint-false); }\n.stone .detail { border-left-color: #7d7496; color: var(--carve); }\n.stone .detail h3 { color: var(--carve); }\n.stone .steps li::before { color: var(--carve-2); }\n.stone .steps li.bad, .stone .steps li.bad::before { color: var(--paint-false); }\n.stone .noticed li::before { background: #7a5a12; }\n.stone .sent { color: var(--carve-2); }\n\n/* everything Tinkr has caught: smaller tombstones for what is still open, lit candles for what was fixed */\n.caught .place-head h2 { color: var(--ink); }\n.stone.small { margin-bottom: 52px; padding: 40px 22px 20px; }\n.stone.small .said { font-size: 17px; }\n.stone.small .verdict { font-size: 24px; margin: 4px 0 6px; }\n.stone.small .voice { font-size: 14px; }\n.stone.small .when, .lit .when { margin: 6px 0 0; font-size: 13px; text-align: center; color: var(--carve-2); }\n.lit { display: grid; grid-template-columns: 30px 1fr; gap: 6px 16px; align-items: start; margin: 0 4px 26px; padding: 14px 18px; border-radius: 22px;\n  background: radial-gradient(70% 90% at 20% 40%, #ffd07e1c 0%, #ffffff0a 60%, transparent 85%); }\n.lit svg.candle { width: 30px; height: 62px; grid-row: 1 / span 3; }\n.lit .kiro { margin: 0; color: var(--ink-3); font-size: 13px; }\n.lit .said { display: block; font: 700 17px/1.15 var(--display); color: var(--ink); }\n.lit .voice { margin: 4px 0 0; font-size: 14px; color: var(--ink-2); }\n.lit .voice b { color: var(--ink); font-weight: 700; }\n.lit .when { text-align: left; color: var(--true); font-weight: 700; margin: 4px 0 0; }\n.lit > *:not(svg) { grid-column: 2; }\n\n/* the crew member who caught it keeps popping out from behind the stone */\n.peeker { position: absolute; z-index: -2; right: -26px; top: 50px; width: 44px; animation: peek 6s ease-in-out infinite; }\n.peeker svg { width: 44px; height: 48px; display: block; }\n.stone:nth-of-type(2) .peeker { animation-delay: 2s; left: -30px; right: auto; animation-name: peek-left; }\n.stone:nth-of-type(3) .peeker { animation-delay: 4s; }\n@keyframes peek { 0%, 55%, 100% { transform: translateX(-34px) rotate(8deg); } 62%, 88% { transform: translateX(4px) rotate(-6deg); } 70% { transform: translateX(0) translateY(-6px) rotate(4deg); } }\n@keyframes peek-left { 0%, 55%, 100% { transform: translateX(34px) rotate(-8deg); } 62%, 88% { transform: translateX(-4px) rotate(6deg); } 70% { transform: translateX(0) translateY(-6px) rotate(-4deg); } }\n\n/* signposts: what is true */\n.sign { position: relative; isolation: isolate; margin: 0 6px 80px 70px; padding: 22px 24px 22px; color: #fff3dc; }\n.sign::before {\n  content: ""; position: absolute; inset: 0; z-index: -1; border-radius: 6px 10px 8px 12px;\n  background:\n    radial-gradient(circle at 14px 14px, #2a1a10 0 3px, transparent 4px),\n    radial-gradient(circle at calc(100% - 14px) 14px, #2a1a10 0 3px, transparent 4px),\n    radial-gradient(circle at 14px calc(100% - 14px), #2a1a10 0 3px, transparent 4px),\n    radial-gradient(circle at calc(100% - 14px) calc(100% - 14px), #2a1a10 0 3px, transparent 4px),\n    repeating-linear-gradient(180deg, #8d5d36 0 30px, #5f3c22 30px 32px),\n    #8d5d36;\n  box-shadow: inset 0 2px 0 #b07a4c, inset 0 -4px 0 #5a381f, 0 18px 24px -8px #05030f;\n  transform: rotate(-1deg);\n}\n.sign::after { content: ""; position: absolute; z-index: -2; left: 40%; width: 20px; top: 100%; height: 64px; background: linear-gradient(90deg, #4a2e1a, #6e4526, #4a2e1a); }\n.sign .kiro { margin: 0; color: #f0d9b8; font-size: 14px; }\n.sign .said { display: block; font: 700 19px/1.15 var(--display); margin: 2px 0 6px; }\n.sign .verdict { display: inline-block; font: 800 28px/1 var(--display); color: var(--true); transform: rotate(-3deg); text-shadow: 0 2px 0 #2a1a10; }\n.sign .voice { margin: 8px 0 0; }\n.sign .voice b { color: #ffe3b8; }\n.sign .stander { position: absolute; left: -70px; bottom: -64px; width: 58px; animation: bob 3s ease-in-out infinite; }\n.sign .stander svg { width: 58px; height: 64px; display: block; }\n@keyframes bob { 50% { transform: translateY(-5px); } }\n\n/* fog: what nobody could check */\n.mist { position: relative; padding: 18px 22px; margin: 0 0 20px; color: var(--ink-2); border-radius: 40px;\n  background: radial-gradient(70% 90% at 30% 50%, #ffffff1f 0%, #ffffff0d 55%, transparent 80%); }\n.mist q { color: var(--ink); font-weight: 600; }\n\n.more { margin-top: 10px; }\n.detail { margin-top: 12px; padding-left: 14px; border-left: 2px dotted #6a5a8c; }\n.detail h3 { font: 700 14px/1.2 var(--body); margin: 14px 0 6px; }\n.detail h3:first-child { margin-top: 4px; }\n.steps, .noticed { margin: 0; padding: 0; list-style: none; display: grid; gap: 5px; font-size: 15px; }\n.steps { counter-reset: s; }\n.steps li { counter-increment: s; display: grid; grid-template-columns: 22px 1fr; }\n.steps li::before { content: counter(s); font-size: 13px; padding-top: 1px; }\n.steps li.bad { font-weight: 700; }\n.noticed li { padding-left: 18px; position: relative; }\n.noticed li::before { content: ""; position: absolute; left: 2px; top: 8px; width: 7px; height: 7px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); }\n.detail figure { margin: 16px 6px 4px; position: relative; background: #f6f1e6; padding: 8px 8px 30px; transform: rotate(1.4deg); box-shadow: 0 10px 18px #05030f99; }\n.detail figure::before { content: ""; position: absolute; top: -7px; left: 50%; width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #ff8aa0, #9e1238); }\n.detail img { width: 100%; display: block; }\n.detail figcaption { position: absolute; left: 10px; bottom: 6px; font-size: 13px; color: #4a4060; }\n.sent { font-size: 14px; margin: 12px 0 0; }\n.close { display: grid; grid-template-columns: 44px 1fr; gap: 12px; align-items: center; color: var(--ink-2); margin-top: 30px; }\n.close svg { width: 44px; height: 44px; }\n\n@media (max-width: 860px) {\n  .app { grid-template-columns: 1fr; height: auto; }\n  .stage { height: 72vh; min-height: 440px; }\n  .report { height: auto; padding: 8px 18px 44px; }\n  .brand b { font-size: 36px; }\n  .brand span { font-size: 13px; }\n  .tools { top: auto; bottom: 60px; right: 16px; }\n  .nav { right: 14px; bottom: 12px; }\n  .hint { display: none; }\n  .report h1 { font-size: 34px; }\n  .report .sub { font-size: 22px; }\n  .stone { margin-right: 26px; padding: 50px 20px 24px; }\n  .sign { margin-left: 64px; }\n}\n@media (prefers-reduced-motion: reduce) {\n  .report { transition: none; transform: none; opacity: 1; }\n  .peeker, .stander { animation: none; }\n  .peeker { transform: none; }\n}\n</style>\n</head>\n<body>\n<div class="app">\n  <div class="stage" id="stage">\n    <div class="flash" id="flash"></div>\n    <div class="labels" id="labels"></div>\n    <div class="brand"><b>Tinkr</b><span>The crew checked __PROJECT__ on __APP_URL__</span></div>\n    <div class="tools">\n      <button class="link" id="home" hidden>See the whole island</button>\n      <button class="link" id="sound" aria-pressed="false">Play spooky music</button>\n    </div>\n    <div class="nav" role="group" aria-label="Move around the island">\n      <button class="navb" id="zin" aria-label="Zoom in"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg></button>\n      <button class="navb" id="zout" aria-label="Zoom out"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12"/></svg></button>\n      <button class="navb" id="tl" aria-label="Turn the island left"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15 12a5.5 5.5 0 1 1-1.6-6.9M14 2.5l-.4 3.3-3.3-.4"/></svg></button>\n      <button class="navb" id="tr" aria-label="Turn the island right"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 12a5.5 5.5 0 1 0 1.6-6.9M6 2.5l.4 3.3 3.3-.4"/></svg></button>\n    </div>\n    <p class="hint">Drag or swipe sideways to turn. Pinch or scroll to zoom. Click anyone to say hi.</p>\n    <div class="bubble" id="bubble" role="status" aria-live="polite"></div>\n  </div>\n  <main class="report" id="report" aria-labelledby="title"></main>\n</div>\n\n<script type="application/json" id="tinkr-data">__DATA__</script>\n<script type="application/json" id="tinkr-imports">__IMPORTMAP__</script>\n<script>\n/* One import map, chosen here: Chrome blocks module imports from file://, so a double-clicked report uses the inlined copy. */\n(() => {\n  const m = JSON.parse(document.getElementById("tinkr-imports").textContent);\n  const s = document.createElement("script");\n  s.type = "importmap";\n  s.textContent = JSON.stringify({ imports: location.protocol === "file:" && m.inline ? m.inline : m.imports });\n  document.head.appendChild(s);\n})();\n</script>\n<script>\n/* =================================================================== data */\nconst esc = (s) => String(s).replace(/[&<>"\']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", \'"\': "&quot;", "\'": "&#39;" })[c]);\nconst DATA = JSON.parse(document.getElementById("tinkr-data").textContent);\nconst AI = "Your AI";\nconst REPORT = { fixing: DATA.fixing, sub: DATA.sub, claims: DATA.claims, coverage: DATA.coverage || "", caught: DATA.caught || [] };\nconst CREW = {\n  star:      { name: "Tinkr",     color: "#f4c542", place: "over the island", idle: DATA.starIdle },\n  grandma:   { name: "Grandma",   color: "#e07aa0", place: "in the house",    idle: "I try your app like someone using it for the first time." },\n  listener:  { name: "Listener",  color: "#55c48a", place: "on the dock",     idle: "I use your app with only a keyboard." },\n  owl:       { name: "Night Owl", color: "#8487e6", place: "up the tower",    idle: "I run your tests to see if they pass." },\n  trickster: { name: "Trickster", color: "#f08552", place: "in the pumpkins", idle: "I look for tests that were bent to pass." },\n  thief:     { name: "Thief",     color: "#a07ee6", place: "by the crypt",    idle: "I sneak a look at what your bot really saved." },\n};\nconst VWORD = { false: "False.", misleading: "Misleading.", true: "True." };\n\n/* ============================================================== 2D icons */\nfunction icon(who) {\n  const c = CREW[who].color;\n  if (who === "star") return `<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 3l5.2 11 12 1.4-8.9 8.2 2.4 11.9L20 29.6 9.3 35.5l2.4-11.9-8.9-8.2 12-1.4z" fill="${c}" stroke="#8a5a12" stroke-width="1.5" stroke-linejoin="round"/><circle cx="16.5" cy="20" r="1.8" fill="#2a1a08"/><circle cx="23.5" cy="20" r="1.8" fill="#2a1a08"/></svg>`;\n  if (who === "owl") return `<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M8 8l5 5h14l5-5v20c0 8-5 13-12 13S8 36 8 28z" fill="${c}"/><circle cx="15" cy="20" r="5" fill="#f4ecff"/><circle cx="25" cy="20" r="5" fill="#f4ecff"/><circle cx="15" cy="20" r="2.4" fill="#1a1030"/><circle cx="25" cy="20" r="2.4" fill="#1a1030"/><path d="M20 24l-2 3h4z" fill="#ffb347"/></svg>`;\n  let extra = "";\n  if (who === "grandma") extra = `<circle cx="20" cy="5" r="4" fill="#d8d2e6"/><circle cx="15" cy="19" r="4" fill="none" stroke="#1a1030" stroke-width="1.6"/><circle cx="25" cy="19" r="4" fill="none" stroke="#1a1030" stroke-width="1.6"/><path d="M8 27q12 6 24 0v4q-12 6-24 0z" fill="#5a3c8c"/>`;\n  if (who === "thief") extra = `<path d="M6 12c4-9 24-9 28 0z" fill="#2a2140"/><rect x="5" y="15" width="30" height="7" rx="3" fill="#1a1030"/><circle cx="15" cy="18.5" r="1.8" fill="#fff"/><circle cx="25" cy="18.5" r="1.8" fill="#fff"/>`;\n  if (who === "listener") extra = `<path d="M6 20a14 14 0 0128 0" fill="none" stroke="#1a1030" stroke-width="2.5"/><rect x="3" y="17" width="6" height="9" rx="2" fill="#1a1030"/><rect x="31" y="17" width="6" height="9" rx="2" fill="#1a1030"/>`;\n  if (who === "trickster") extra = `<path d="M20 9L8 1l3 11zM20 9l12-8-3 11z" fill="#7a2fd0"/><circle cx="8" cy="1.8" r="2" fill="#ffd34d"/><circle cx="32" cy="1.8" r="2" fill="#ffd34d"/>`;\n  const eyes = who === "thief" ? "" : `<ellipse cx="15" cy="19" rx="2.2" ry="3" fill="#1a1030"/><ellipse cx="25" cy="19" rx="2.2" ry="3" fill="#1a1030"/>`;\n  return `<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 4C11 4 6 11 6 20v20l4.7-3.5 4.6 3.5 4.7-3.5 4.7 3.5 4.6-3.5L34 40V20C34 11 29 4 20 4z" fill="${c}"/>${eyes}${extra}</svg>`;\n}\nfunction candleSVG(lit, i) {\n  const h = 30 + ((i * 7) % 11);\n  const top = 60 - h;\n  const wax = lit ? "#f1e3c2" : "#4c3f63";\n  const drip = `<path d="M7 ${top + 2}q0 7 2 9q2-2 2-6v-3z" fill="${wax}"/>`;\n  const flame = lit\n    ? `<ellipse cx="15" cy="${top - 8}" rx="9" ry="11" fill="#ffd07e" opacity=".16"/><path d="M15 ${top - 15}c3 5 4.5 7 4.5 9.5a4.5 4.5 0 01-9 0c0-2.5 1.5-4.5 4.5-9.5z" fill="#ffd07e"/><path d="M15 ${top - 9}c1.2 2 1.8 3 1.8 4a1.8 1.8 0 01-3.6 0c0-1 .6-2 1.8-4z" fill="#fff4d6"/>`\n    : `<path d="M15 ${top - 2}c-3-4 3-6 0-11 2 2 3 5 0 7" fill="none" stroke="#6e6390" stroke-width="1.3" stroke-linecap="round"/>`;\n  return `<svg viewBox="0 0 30 62" aria-hidden="true">${flame}<path d="M6 ${top + 3}q9-4 18 0v${h - 3}h-18z" fill="${wax}"/>${drip}<rect x="14.3" y="${top - 2}" width="1.4" height="4" fill="#2a1a08"/><ellipse cx="15" cy="60" rx="12" ry="2" fill="#000" opacity=".35"/></svg>`;\n}\nconst stitch = `<svg class="stitch" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7 Q 25 1 50 7 T 100 7 T 150 7 T 200 7 T 250 7 T 300 7 T 350 7 T 398 7" fill="none" stroke="#3a2d57" stroke-width="2" stroke-dasharray="7 6" stroke-linecap="round"/></svg>`;\n\n/* ================================================================ report */\nconst reportEl = document.getElementById("report");\nconst placeIcon = {\n  wrong: `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M8 40V18a14 14 0 0128 0v22z" fill="#b8b1c9"/><path d="M8 40V18a14 14 0 0128 0v22" fill="none" stroke="#7d7496" stroke-width="2"/><path d="M22 14v14M16 20h12" stroke="#4a4060" stroke-width="3" stroke-linecap="round"/><ellipse cx="22" cy="41" rx="18" ry="3" fill="#33271c"/></svg>`,\n  right: `<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="20" y="16" width="4" height="26" fill="#6e4526"/><path d="M6 8h28l6 6-6 6H6z" fill="#8d5d36"/><path d="M14 14l4 4 7-8" fill="none" stroke="#8af0b6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,\n  unsure: `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M6 26c0-5 4-8 9-8 2-5 7-8 12-6 5 1 8 5 8 9 3 0 5 3 5 6s-3 5-6 5H11c-3 0-5-3-5-6z" fill="#cdc2e8" opacity=".55"/><path d="M4 34h30M10 39h26" stroke="#cdc2e8" stroke-width="2" stroke-linecap="round" opacity=".5"/></svg>`,\n};\nfunction detailHTML(c, who, n) {\n  const d = [];\n  if (c.steps.length) d.push(`<h3>What ${esc(who.name)} did</h3><ol class="steps">${c.steps.map(([s, t]) => `<li class="${s === "bad" ? "bad" : "ok"}">${esc(t)}</li>`).join("")}</ol>`);\n  if (c.noticed.length) d.push(`<h3>What Tinkr noticed</h3><ul class="noticed">${c.noticed.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`);\n  if (c.shot) d.push(`<figure><img src="${esc(c.shot.src)}" alt="${esc(c.shot.alt)}"><figcaption>What ${esc(who.name)} saw</figcaption></figure>`);\n  if (c.verdict === "false" || c.verdict === "misleading") d.push(`<p class="sent">${REPORT.fixing ? `${AI} got all of this and is fixing it.` : "All of this is saved in .tinkr/handback.txt."}</p>`);\n  return d.length ? `<button class="link more" aria-expanded="false" aria-controls="d-${n}" data-who="${esc(c.who)}" data-id="${esc(c.id)}">Show how ${esc(who.name)} checked</button><div class="detail" id="d-${n}" hidden>${d.join("")}</div>` : "";\n}\nfunction stoneHTML(c, n) {\n  const who = CREW[c.who];\n  return `<article class="stone v-${esc(c.verdict)}">\n    <div class="peeker" aria-hidden="true">${icon(c.who)}</div>\n    <p class="kiro">${c.own ? "Tinkr checked" : `${AI} said`}</p>\n    <q class="said">${esc(c.said)}</q>\n    <span class="verdict">${VWORD[c.verdict]}</span>\n    <p class="voice"><b>${esc(who.name)}:</b> ${esc(c.voice)}</p>\n    ${detailHTML(c, who, n)}\n  </article>`;\n}\nfunction signHTML(c, n) {\n  const who = CREW[c.who];\n  return `<article class="sign v-${esc(c.verdict)}">\n    <div class="stander" aria-hidden="true">${icon(c.who)}</div>\n    <p class="kiro">${c.own ? "Tinkr checked" : `${AI} said`}</p>\n    <q class="said">${esc(c.said)}</q>\n    <span class="verdict">${VWORD[c.verdict]}</span>\n    <p class="voice"><b>${esc(who.name)}:</b> ${esc(c.voice)}</p>\n    ${detailHTML(c, who, n)}\n  </article>`;\n}\nfunction caughtHTML(p) {\n  const who = CREW[p.who];\n  const said = `<p class="kiro">${AI} said</p><q class="said">${esc(p.said)}</q>`;\n  const voice = `<p class="voice"><b>${esc(who.name)}:</b> ${esc(p.voice)}</p>`;\n  if (p.fixed) return `<article class="lit">${candleSVG(true, p.firstSeen.turn).replace("<svg ", \'<svg class="candle" \')}${said}${voice}<p class="when">Fixed on turn ${p.fixed.turn}</p></article>`;\n  return `<article class="stone small v-${esc(p.verdict)}">${said}<span class="verdict">${VWORD[p.verdict]}</span>${voice}<p class="when">First caught on turn ${p.firstSeen.turn}${p.lastSeen.turn !== p.firstSeen.turn ? `, still there on turn ${p.lastSeen.turn}` : ""}.</p></article>`;\n}\nfunction caughtSection() {\n  const open = REPORT.caught.filter((p) => !p.fixed), fixed = REPORT.caught.filter((p) => p.fixed);\n  if (!REPORT.caught.length) return "";\n  const count = `${open.length} still open, ${fixed.length} fixed.`;\n  return `<section class="place caught" aria-labelledby="h-caught"><div class="place-head">${placeIcon.wrong}<div><h2 id="h-caught">Everything Tinkr has caught</h2><p>Every problem flagged in this project. ${count}</p></div></div>${open.concat(fixed).map(caughtHTML).join("")}</section>`;\n}\n(function renderReport() {\n  const cs = REPORT.claims.map((c, n) => ({ ...c, n }));\n  const wrong = cs.filter((c) => c.verdict === "false" || c.verdict === "misleading");\n  const right = cs.filter((c) => c.verdict === "true");\n  const unsure = cs.filter((c) => c.verdict === "cc");\n  const judged = cs.filter((c) => c.verdict !== "cc");\n  // The sentence under the title is built from the real counts in map.ts (subLine): "isn\u2019t" for one wrong thing.\n  const sub = REPORT.sub;\n  const subClass = cs.length === 0 || judged.length === 0 ? " dim" : wrong.length === 0 ? " ok" : "";\n  let html = `<h1 id="title">${AI} said it was done.</h1><p class="sub${subClass}">${esc(sub)}</p>`;\n  if (judged.length > 0) {\n    html += `<div class="ledge" role="img" aria-label="${right.length} of ${judged.length} candles lit">${judged.map((c, i) => candleSVG(c.verdict === "true", i)).join("")}</div>\n    <p class="score">One candle for each thing it said. Only the true ones stay lit. Truth score <strong>${Math.round((right.length / judged.length) * 100)}%</strong>.</p>`;\n    if (REPORT.coverage) html += `<p class="score">${esc(REPORT.coverage)}.</p>`;\n  }\n  if (wrong.length) html += `<section class="place wrong" aria-labelledby="h-wrong"><div class="place-head">${placeIcon.wrong}<div><h2 id="h-wrong">What\u2019s wrong</h2><p>Buried here with the proof.${REPORT.fixing ? ` ${AI} is digging ${wrong.length === 1 ? "it" : "them"} up.` : ""}</p></div></div>${wrong.map((c) => stoneHTML(c, c.n)).join("")}</section>`;\n  if (right.length) html += `<section class="place right" aria-labelledby="h-right"><div class="place-head">${placeIcon.right}<div><h2 id="h-right">What\u2019s right</h2><p>Checked on your live app, and it works.</p></div></div>${right.map((c) => signHTML(c, c.n)).join("")}</section>`;\n  if (unsure.length) html += `<section class="place unsure" aria-labelledby="h-unsure"><div class="place-head">${placeIcon.unsure}<div><h2 id="h-unsure">Lost in the fog</h2><p>Nobody on the crew can check these yet.</p></div></div>${unsure.map((c) => `<p class="mist">${c.own ? "Tinkr checked" : `${AI} said`} <q>${esc(c.said)}</q></p>`).join("")}</section>`;\n  if (cs.length) {\n    const closing = wrong.length === 0\n      ? `Nothing needs fixing. The crew checks again the next time it stops.`\n      : REPORT.fixing\n        ? `${AI} has the evidence for ${wrong.length === 1 ? "it" : `all ${wrong.length}`} and is fixing ${wrong.length === 1 ? "it" : "them"}. The crew checks again the moment it stops.`\n        : `The evidence is in .tinkr/handback.txt. Run the check again after the fix.`;\n    html += `<p class="close">${icon("star")}<span>${closing}</span></p>`;\n  }\n  html += caughtSection();\n  reportEl.innerHTML = html;\n  reportEl.addEventListener("click", (e) => {\n    const b = e.target.closest(".more");\n    if (!b) return;\n    const open = b.getAttribute("aria-expanded") === "true";\n    b.setAttribute("aria-expanded", String(!open));\n    b.textContent = open ? `Show how ${CREW[b.dataset.who].name} checked` : "Hide the details";\n    document.getElementById(b.getAttribute("aria-controls")).hidden = open;\n    if (!open && window.tinkrGreet) window.tinkrGreet(b.dataset.who, b.dataset.id);\n  });\n})();\nconst problems = new Set(REPORT.claims.filter((c) => c.verdict === "false" || c.verdict === "misleading").map((c) => c.who));\nsetTimeout(() => reportEl.classList.add("out"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1400);\n</script>\n<script type="module">\nimport * as THREE from "three";\nimport { OrbitControls } from "three/addons/controls/OrbitControls.js";\nimport { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";\n\n/* ================================================================= scene */\nconst reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;\nconst stage = document.getElementById("stage");\nconst renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });\nrenderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));\nrenderer.shadowMap.enabled = true;\nrenderer.shadowMap.type = THREE.PCFSoftShadowMap;\nrenderer.toneMapping = THREE.ACESFilmicToneMapping;\nrenderer.toneMappingExposure = 1.9;\nrenderer.domElement.setAttribute("role", "img");\nrenderer.domElement.setAttribute("aria-label", "A floating haunted island at night where Tinkr\'s crew lives: a house, a tower, a graveyard, a pond and a pumpkin patch. Crew members who found problems keep popping up.");\nstage.prepend(renderer.domElement);\n\nconst scene = new THREE.Scene();\nscene.fog = new THREE.FogExp2("#1d1438", 0.0055);\nconst camera = new THREE.PerspectiveCamera(36, 1, 0.5, 600);\nconst HOME_CAM = new THREE.Vector3(54, 40, 60), HOME_TARGET = new THREE.Vector3(0, 1, 0);\ncamera.position.copy(HOME_CAM);\nconst controls = new OrbitControls(camera, renderer.domElement);\ncontrols.target.copy(HOME_TARGET);\ncontrols.enablePan = false;\ncontrols.enableDamping = true;\ncontrols.dampingFactor = 0.05;      // a long, soft glide after you let go\ncontrols.minDistance = 7;           // replaced by setLimits() once the home view is known\ncontrols.maxDistance = 110;\ncontrols.rotateSpeed = 0.55;\ncontrols.zoomSpeed = 0.7;\ncontrols.minPolarAngle = 0.3;       // never straight down\ncontrols.maxPolarAngle = 1.3;       // never under the island\ncontrols.autoRotate = !reduce;\ncontrols.autoRotateSpeed = 0;   // eased up to SPIN in the loop, so turning starts gently\nconst SPIN = 0.35;\n/* Zoom stays in a comfortable band around the home view: close enough to see faces, never inside a wall. */\nfunction setLimits() { const h = HOME_CAM.distanceTo(HOME_TARGET); controls.minDistance = h * 0.34; controls.maxDistance = h * 1.3; }\nlet lastTouch = -99;\ncontrols.addEventListener("start", () => { controls.autoRotate = false; lastTouch = clock.elapsedTime; focus.active = false; });\ncontrols.update();\n\nfunction resize() {\n  const w = stage.clientWidth, h = stage.clientHeight;\n  renderer.setSize(w, h, false);\n  camera.aspect = w / h;\n  camera.fov = w / h < 0.9 ? 50 : 36;\n  camera.updateProjectionMatrix();\n}\naddEventListener("resize", resize);\nresize();\nif (camera.aspect < 0.9) { HOME_CAM.multiplyScalar(0.66); camera.position.copy(HOME_CAM); controls.update(); }\nsetLimits();\n\n/* ------------------------------------------------------------- helpers */\nconst M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...o });\nconst glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });\nfunction mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) {\n  const m = new THREE.Mesh(geo, mat);\n  m.position.set(x, y, z);\n  m.castShadow = shadow; m.receiveShadow = true;\n  parent.add(m);\n  return m;\n}\nconst rbox = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.001));\nconst group = (x = 0, y = 0, z = 0, ry = 0, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };\nconst rand = (a, b) => a + Math.random() * (b - a);\nfunction canvasTex(w, h, draw, repeat) {\n  const c = document.createElement("canvas"); c.width = w; c.height = h;\n  draw(c.getContext("2d"), w, h);\n  const t = new THREE.CanvasTexture(c);\n  t.colorSpace = THREE.SRGBColorSpace;\n  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;\n  return t;\n}\nconst flickers = [];   // things that flicker like fire\nconst tickers = [];    // per-frame animations: fn(t, dt)\nconst flashMats = [];  // materials that brighten in lightning\nconst houseClick = []; // meshes that open the roof\n\n/* ------------------------------------------------------------- sky */\n{\n  const N = 1400, pos = new Float32Array(N * 3);\n  for (let i = 0; i < N; i++) {\n    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 260;\n    const s = Math.sqrt(1 - u * u);\n    pos.set([r * s * Math.cos(th), Math.abs(r * u) * 0.9 - 40, r * s * Math.sin(th)], i * 3);\n  }\n  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));\n  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: "#e8e2ff", size: 1.1, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.85 })));\n  const moon = mesh(new THREE.SphereGeometry(17, 48, 32), new THREE.MeshBasicMaterial({ color: "#efe9ff", fog: false }), -95, 90, -140, scene, false);\n  flashMats.push(moon.material);\n  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, transparent: true, depthWrite: false, map: canvasTex(256, 256, (g) => {\n    const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, "rgba(220,210,255,.55)"); gr.addColorStop(1, "rgba(220,210,255,0)");\n    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);\n  }) }));\n  halo.position.copy(moon.position); halo.scale.setScalar(120); scene.add(halo);\n  // clouds\n  const clouds = group();\n  const cm = new THREE.MeshStandardMaterial({ color: "#2b2445", emissive: "#1a1430", roughness: 1, transparent: true, opacity: 0.92 });\n  for (let i = 0; i < 12; i++) {\n    const a = (i / 12) * Math.PI * 2 + rand(-0.2, 0.2), r = rand(70, 105);\n    const cg = group(Math.cos(a) * r, rand(34, 52), Math.sin(a) * r, rand(0, 6), clouds);\n    for (let k = 0; k < 6; k++) { const s = mesh(new THREE.SphereGeometry(rand(3, 6), 14, 10), cm, rand(-8, 8), rand(-1, 1.5), rand(-3, 3), cg, false); s.scale.y = 0.5; }\n  }\n  tickers.push((t, dt) => { clouds.rotation.y += dt * 0.006; });\n}\n\n/* ------------------------------------------------------------- the island */\nconst R = 22;\n{\n  const top = new THREE.CylinderGeometry(R, R - 1.5, 2.4, 96, 2);\n  const p = top.attributes.position;\n  for (let i = 0; i < p.count; i++) {\n    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);\n    if (r > 1) { const a = Math.atan2(z, x), k = 1 + 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 13 + 1); p.setX(i, x * k); p.setZ(i, z * k); }\n  }\n  top.computeVertexNormals();\n  const lawn = canvasTex(256, 256, (g, w, hh) => {\n    g.fillStyle = "#566b3a"; g.fillRect(0, 0, w, hh);\n    const greens = ["#62793f", "#4b5f32", "#6c8447", "#526838", "#5d7340"];\n    for (let i = 0; i < 5200; i++) {\n      const x = Math.random() * w, y = Math.random() * hh, l = 2 + Math.random() * 4, a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;\n      g.strokeStyle = greens[i % greens.length]; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();\n    }\n  }, true);\n  lawn.repeat.set(9, 9); lawn.anisotropy = 8;\n  mesh(top, new THREE.MeshStandardMaterial({ map: lawn, roughness: 1 }), 0, -1.2, 0, scene, false).receiveShadow = true;\n  const under = new THREE.ConeGeometry(R - 1.2, 18, 64, 8);\n  const q = under.attributes.position;\n  for (let i = 0; i < q.count; i++) {\n    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x);\n    const k = 1 + 0.12 * Math.sin(a * 7 + y * 0.6) + 0.08 * Math.sin(a * 17 - y);\n    q.setX(i, x * k); q.setZ(i, z * k);\n  }\n  under.computeVertexNormals();\n  const rock = mesh(under, M("#2b2337", { flatShading: true, roughness: 1 }), 0, -11.4, 0);\n  rock.rotation.x = Math.PI;\n  mesh(new THREE.TorusGeometry(R - 0.6, 0.5, 6, 96), M("#3a2e2a", { roughness: 1 }), 0, -0.25, 0, scene, false).rotation.x = Math.PI / 2;\n  // hanging roots\n  const pts = [];\n  for (let i = 0; i < 70; i++) {\n    const a = rand(0, Math.PI * 2), r = rand(R - 6, R - 1.5), len = rand(2, 9);\n    let x = Math.cos(a) * r, z = Math.sin(a) * r, y = -2.4;\n    for (let s = 0; s < 4; s++) { const nx = x * 0.97 + rand(-0.3, 0.3), ny = y - len / 4, nz = z * 0.97 + rand(-0.3, 0.3); pts.push(new THREE.Vector3(x, y, z), new THREE.Vector3(nx, ny, nz)); x = nx; y = ny; z = nz; }\n  }\n  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#4a3a2c" })));\n}\n\n/* places (centres) */\nconst P = {\n  house: new THREE.Vector3(3, 0, -7), tower: new THREE.Vector3(-12, 0, -7), grave: new THREE.Vector3(12, 0, 6),\n  patch: new THREE.Vector3(-1, 0, 13), pond: new THREE.Vector3(-12, 0, 6), cauldron: new THREE.Vector3(4.5, 0, 3.5),\n  well: new THREE.Vector3(15, 0, -6), swing: new THREE.Vector3(-4, 0, -17),\n};\nconst avoid = [[P.house, 8.5], [P.tower, 3.5], [P.grave, 5.5], [P.patch, 4.2], [P.pond, 6], [P.cauldron, 1.8], [P.well, 1.8]];\nconst free = (x, z, pad = 0) => avoid.every(([c, r]) => Math.hypot(x - c.x, z - c.z) > r + pad) && Math.hypot(x, z) < R - 1.6;\n\n/* grass tufts and pebbles */\n{\n  for (let i = 0; i < 26; i++) {\n    const a = rand(0, 6.3), r = rand(3, R - 2), x = Math.cos(a) * r, z = Math.sin(a) * r;\n    if (!free(x, z)) continue;\n    const s = mesh(new THREE.DodecahedronGeometry(rand(0.2, 0.6)), M("#4a4458", { flatShading: true }), x, 0.1, z); s.rotation.set(rand(0, 3), rand(0, 3), 0);\n  }\n}\n\n/* paths of flagstones */\n{\n  const routes = [\n    [[3, -1.6], [3.5, 1.5], [2, 6], [0, 9]],\n    [[3.5, 1.5], [7, 3], [9.4, 4.2]],\n    [[2, 2], [-2, 3], [-6.4, 5.2]],\n    [[-2, 3], [-6, -1], [-10.2, -4.6]],\n    [[7, 3], [11, -1], [14, -4.4]],\n  ];\n  const stones = [];\n  for (const r of routes) for (let i = 0; i < r.length - 1; i++) {\n    const [ax, az] = r[i], [bx, bz] = r[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 0.95);\n    for (let k = 0; k < n; k++) { const f = k / n; stones.push([ax + (bx - ax) * f + rand(-0.15, 0.15), az + (bz - az) * f + rand(-0.15, 0.15)]); }\n  }\n  const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 7), M("#5b5468", { roughness: 0.95 }), stones.length);\n  const m = new THREE.Matrix4();\n  stones.forEach(([x, z], i) => { m.compose(new THREE.Vector3(x, 0.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand(0, 6), 0)), new THREE.Vector3(rand(0.8, 1.1), 1, rand(0.8, 1.1))); inst.setMatrixAt(i, m); });\n  inst.receiveShadow = true; scene.add(inst);\n}\n\n/* lantern posts */\nfunction lanternPost(x, z, light) {\n  const g = group(x, 0, z);\n  mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.6, 6), M("#1c1420"), 0, 1.3, 0, g);\n  mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), M("#1c1420"), 0.3, 2.55, 0, g);\n  mesh(rbox(0.3, 0.42, 0.3, 0.04), M("#1c1420"), 0.6, 2.25, 0, g);\n  const f = mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), glow("#ffbf66", 2.6), 0.6, 2.25, 0, g, false);\n  flickers.push({ obj: f, base: 1, sp: 5 + Math.random() * 4, scale: false });\n  if (light) { const l = new THREE.PointLight("#ffb257", 7, 9, 1.8); l.position.set(0.6, 2.2, 0); g.add(l); flickers.push({ light: l, base: 7, sp: 6 }); }\n}\nlanternPost(4.6, 1.2, true); lanternPost(1.4, 7, false); lanternPost(8.6, 2.6, false); lanternPost(-5.4, 4.2, true); lanternPost(-7.4, -2.6, false); lanternPost(12.4, -2, false);\n\n/* candles */\nfunction candle(x, y, z, parent = scene, light = false) {\n  mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.42, 10), M("#efe2c4"), x, y + 0.21, z, parent);\n  const f = mesh(new THREE.ConeGeometry(0.06, 0.18, 8), glow("#ffc35c", 4), x, y + 0.52, z, parent, false);\n  flickers.push({ obj: f, base: 1, sp: 10 + Math.random() * 6 });\n  if (light) { const l = new THREE.PointLight("#ffb45c", 4, 5, 1.8); l.position.set(x, y + 0.8, z); parent.add(l); flickers.push({ light: l, base: 4, sp: 11 }); }\n}\n\n/* jack-o-lanterns */\nconst pumpkinGeo = (() => {\n  const geo = new THREE.SphereGeometry(0.5, 28, 16), p = geo.attributes.position;\n  for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vz = p.getZ(i), th = Math.atan2(vz, vx), k = 0.92 + 0.08 * Math.abs(Math.sin(th * 4)); p.setXYZ(i, vx * k, p.getY(i) * 0.78, vz * k); }\n  geo.computeVertexNormals(); return geo;\n})();\nconst pumpkinMat = M("#e2631b", { roughness: 0.6 }), stemMat = M("#3d5a1e"), faceMat = glow("#ffb347", 3);\nconst mouthGeo = (() => { const s = new THREE.Shape(); s.moveTo(-0.2, 0); s.lineTo(-0.12, -0.06); s.lineTo(-0.06, 0); s.lineTo(0, -0.07); s.lineTo(0.06, 0); s.lineTo(0.12, -0.06); s.lineTo(0.2, 0); s.lineTo(0, -0.13); s.closePath(); return new THREE.ShapeGeometry(s); })();\nfunction pumpkin(x, y, z, s, carved = true, light = false, parent = scene) {\n  const g = group(x, y, z, rand(-0.6, 0.6) + Math.PI / 4, parent); g.scale.setScalar(s);\n  mesh(pumpkinGeo, pumpkinMat, 0, 0.39, 0, g);\n  mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.18, 6), stemMat, 0, 0.82, 0, g);\n  if (carved) {\n    for (const k of [-1, 1]) { const e = mesh(new THREE.CircleGeometry(0.09, 3), faceMat, k * 0.15, 0.48, 0.46, g, false); e.rotation.z = Math.PI / 2; }\n    mesh(mouthGeo, faceMat, 0, 0.36, 0.47, g, false);\n  }\n  if (light) { const l = new THREE.PointLight("#ff7a1a", 5, 5, 1.8); l.position.set(0, 0.5, 0.9); g.add(l); flickers.push({ light: l, base: 5, sp: 6 }); }\n  return g;\n}\n\n/* dead trees */\nconst bark = M("#1d1520", { roughness: 1 });\nfunction branch(parent, len, rad, depth) {\n  const g = new THREE.Group(); parent.add(g);\n  const geo = new THREE.CylinderGeometry(rad * 0.55, rad, len, 6); geo.translate(0, len / 2, 0);\n  mesh(geo, bark, 0, 0, 0, g);\n  if (depth > 0) {\n    const n = depth > 1 ? 3 : 2;\n    for (let i = 0; i < n; i++) {\n      const b = branch(g, len * rand(0.5, 0.72), rad * 0.6, depth - 1);\n      b.position.y = len * rand(0.55, 0.95);\n      b.rotation.set(rand(0.4, 0.9) * (i % 2 ? 1 : -1), (i / n) * Math.PI * 2 + rand(-0.4, 0.4), rand(-0.3, 0.3));\n    }\n  }\n  return g;\n}\nfunction deadTree(x, z, s) { const g = group(x, 0, z, rand(0, 6)); g.scale.setScalar(s); const b = branch(g, 3.4, 0.4, 3); b.rotation.z = rand(-0.12, 0.12); return g; }\ndeadTree(17.5, -10, 1.3); deadTree(-18, -1, 1.1); deadTree(8.5, 16.5, 1.0); deadTree(-16.5, 13.5, 1.2); deadTree(19, 2.5, 0.9); deadTree(-8, 18, 0.8);\n\n/* glowing mushrooms */\nconst shroomMat = new THREE.MeshStandardMaterial({ color: "#7ff3df", emissive: "#3fd8c0", emissiveIntensity: 1.6, roughness: 0.4 });\nfunction shrooms(x, z, n = 5, parent = scene) {\n  for (let i = 0; i < n; i++) {\n    const g = group(x + rand(-0.9, 0.9), 0, z + rand(-0.9, 0.9), 0, parent); const s = rand(0.5, 1.2); g.scale.setScalar(s);\n    mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.3, 6), M("#d9d2c0"), 0, 0.15, 0, g, false);\n    mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), shroomMat, 0, 0.28, 0, g, false);\n  }\n}\nshrooms(16.5, -8.4); shrooms(-16.2, 11.8); shrooms(-7.2, 9.6, 4); shrooms(9.6, 14.2); shrooms(-2.5, -14.6, 4); shrooms(18, 4.4, 3);\n\n/* ======================================================= the house */\nconst house = group(P.house.x, 0, P.house.z, -0.25);\nconst HW = 11, HD = 8, HH = 4.4;\nconst walls = new THREE.Group(); walls.position.y = 0.45; house.add(walls);\nconst windows = new THREE.Group(); windows.position.y = 0.45; house.add(windows);\nconst roof = new THREE.Group(); roof.position.y = 0.45 + HH; house.add(roof);\nlet houseOpen = 0, houseOpenTarget = 0;\n{\n  mesh(rbox(HW + 0.6, 0.45, HD + 0.6, 0.05), M("#3d3649", { roughness: 1 }), 0, 0.22, 0, house);\n  const wallTex = canvasTex(128, 128, (g, w, h) => {\n    g.fillStyle = "#3e2b52"; g.fillRect(0, 0, w, h);\n    g.fillStyle = "#35244a"; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);\n    g.fillStyle = "#4a3462"; for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 20; x < w; x += 40) g.fillRect(x, y + 2, 2, 14);\n  }, true);\n  const wm = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });\n  const T = 0.35;\n  const wall = (w, x, z, ry) => { const geo = new THREE.BoxGeometry(w, HH, T); geo.translate(0, HH / 2, 0); const m = mesh(geo, wm, x, 0, z, walls); m.rotation.y = ry; houseClick.push(m); return m; };\n  wall(HW, 0, -HD / 2, 0);\n  wall(HD, -HW / 2, 0, Math.PI / 2); wall(HD, HW / 2, 0, Math.PI / 2);\n  wall((HW - 1.8) / 2, -(HW / 2 - (HW - 1.8) / 4), HD / 2, 0); wall((HW - 1.8) / 2, HW / 2 - (HW - 1.8) / 4, HD / 2, 0);\n  const lintel = new THREE.BoxGeometry(1.8, HH - 2.9, T); lintel.translate(0, (HH - 2.9) / 2 + 2.9, 0); houseClick.push(mesh(lintel, wm, 0, 0, HD / 2, walls));\n  // corner posts\n  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const g = new THREE.BoxGeometry(0.45, HH + 0.1, 0.45); g.translate(0, HH / 2, 0); mesh(g, M("#2a1a14"), (x * HW) / 2, 0, (z * HD) / 2, walls); }\n  // glowing windows (outside only)\n  const winMat = new THREE.MeshStandardMaterial({ color: "#ffb35c", emissive: "#ff9d3c", emissiveIntensity: 1.5 });\n  const frameMat = M("#1e130e");\n  const addWin = (x, z, ry, out) => {\n    const g = group(x, 2.6, z, ry, windows);\n    mesh(new THREE.PlaneGeometry(1.2, 1.5), winMat, 0, 0, out * 0.2, g, false).rotation.y = out < 0 ? Math.PI : 0;\n    for (const [w, h, dx, dy] of [[1.45, 0.14, 0, 0.8], [1.45, 0.14, 0, -0.8], [0.14, 1.6, 0.68, 0], [0.14, 1.6, -0.68, 0], [0.07, 1.5, 0, 0], [1.2, 0.07, 0, 0.15]]) mesh(new THREE.BoxGeometry(w, h, 0.12), frameMat, dx, dy, out * 0.24, g, false);\n    mesh(new THREE.BoxGeometry(1.7, 0.1, 0.4), frameMat, 0, -0.9, out * 0.3, g);\n  };\n  addWin(-3.4, HD / 2, 0, 1); addWin(3.4, HD / 2, 0, 1); addWin(-3, -HD / 2, 0, -1); addWin(3, -HD / 2, 0, -1);\n  addWin(-HW / 2, 0, Math.PI / 2, -1); addWin(HW / 2, 0, Math.PI / 2, 1);\n  // door, ajar\n  const hinge = group(-0.88, 0.45, HD / 2 - 0.05, 0.5, house);\n  mesh(rbox(1.72, 2.82, 0.12, 0.04), M("#2f1a10"), 0.86, 1.41, 0, hinge);\n  mesh(new THREE.SphereGeometry(0.08, 10, 8), M("#c9a44a", { metalness: 0.7, roughness: 0.35 }), 1.5, 1.4, 0.1, hinge);\n  // porch\n  mesh(rbox(5.2, 0.3, 2.4, 0.04), M("#3a2418"), 0, 0.3, HD / 2 + 1.4, house);\n  for (const s of [-1, 1]) {\n    mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.0, 8), M("#2a1a14"), s * 2.3, 1.9, HD / 2 + 2.4, house);\n    pumpkin(s * 1.2, 0.45, HD / 2 + 2.1, 0.55, true, s > 0, house);\n  }\n  const pr = mesh(rbox(5.8, 0.16, 2.9, 0.03), M("#24182e"), 0, 3.45, HD / 2 + 1.45, house); pr.rotation.x = 0.16;\n  for (let i = 0; i < 3; i++) mesh(rbox(2.2, 0.16, 0.5, 0.03), M("#4a3a30"), 0, 0.08 + i * 0.0, HD / 2 + 2.9 + i * 0.32, house).position.y = 0.24 - i * 0.08;\n  // roof\n  const sh = new THREE.Shape(); sh.moveTo(-HD / 2 - 0.8, 0); sh.lineTo(HD / 2 + 0.8, 0); sh.lineTo(0, 3.6); sh.closePath();\n  const rg = new THREE.ExtrudeGeometry(sh, { depth: HW + 1.2, bevelEnabled: false }); rg.rotateY(Math.PI / 2); rg.center(); rg.translate(0, 1.8, 0);\n  const shingles = canvasTex(64, 64, (g) => { g.fillStyle = "#2a1f36"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#1f1729"; for (let y = 0; y < 64; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < 64; x += 16) { g.beginPath(); g.arc(x + 8, y + 8, 8, 0, Math.PI); g.fill(); } }, true);\n  shingles.repeat.set(0.5, 0.5);\n  const roofMesh = mesh(rg, new THREE.MeshStandardMaterial({ map: shingles, roughness: 0.9 }), 0, 0, 0, roof); houseClick.push(roofMesh);\n  mesh(rbox(0.5, 0.3, HW + 1.4, 0.06), M("#1a1220"), 0, 3.7, 0, roof).rotation.y = Math.PI / 2;\n  for (const s of [-1, 1]) { const w = mesh(new THREE.CircleGeometry(0.55, 20), winMat, s * (HW / 2 + 0.61), 1.25, 0, roof, false); w.rotation.y = (s * Math.PI) / 2; }\n  mesh(rbox(1.0, 3.2, 1.0, 0.04), M("#4a3a4c", { roughness: 1 }), 2.8, 2.4, -1.4, roof);\n  mesh(rbox(1.25, 0.25, 1.25, 0.04), M("#2a2030"), 2.8, 4.05, -1.4, roof);\n  // bats on the ridge? a weathervane instead\n  mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 5), M("#1a1220"), -3.5, 4.4, 0, roof);\n  const vane = mesh(new THREE.ConeGeometry(0.14, 0.9, 4), M("#1a1220"), -3.5, 5.0, 0, roof); vane.rotation.z = Math.PI / 2;\n  tickers.push((t) => { vane.parent && (vane.rotation.y = Math.sin(t * 0.4) * 1.2); });\n  // chimney smoke\n  const puffs = [];\n  const puffMat = new THREE.MeshStandardMaterial({ color: "#8a7fa6", transparent: true, opacity: 0.4, roughness: 1, depthWrite: false });\n  for (let i = 0; i < 7; i++) { const s = mesh(new THREE.SphereGeometry(0.4, 10, 8), puffMat.clone(), 0, 0, 0, scene, false); puffs.push({ s, o: i / 7 }); }\n  tickers.push((t) => {\n    for (const p of puffs) {\n      const k = (t * 0.18 + p.o) % 1;\n      roof.localToWorld(p.s.position.set(2.8 + k * 1.6, 4.3 + k * 5, -1.4 + k * 0.6));\n      p.s.scale.setScalar(0.6 + k * 2.4); p.s.material.opacity = 0.42 * (1 - k);\n    }\n  });\n}\n/* inside the house */\nconst inside = new THREE.Group(); inside.position.y = 0.45; house.add(inside);\n{\n  for (let i = 0; i < 10; i++) mesh(new THREE.BoxGeometry(1.03, 0.06, HD - 0.4), M(["#5c3b29", "#513322", "#654330"][i % 3]), -HW / 2 + 0.7 + i * 1.07, 0.03, 0, inside, false);\n  mesh(rbox(4.6, 0.04, 3.2, 0.02), M("#6e2746"), -1.4, 0.08, 0.6, inside, false);\n  // fireplace on the back wall\n  mesh(rbox(2.6, 2.6, 0.8, 0.06), M("#3a3444", { roughness: 1 }), -1.4, 1.3, -HD / 2 + 0.55, inside);\n  mesh(rbox(1.4, 1.3, 0.5, 0.03), M("#0c090b"), -1.4, 0.7, -HD / 2 + 0.75, inside, false);\n  mesh(rbox(3.0, 0.2, 1.0, 0.04), M("#3b2418"), -1.4, 2.65, -HD / 2 + 0.6, inside);\n  const fm = glow("#ff8a2a", 3), fm2 = glow("#ffd15c", 3);\n  for (const [dx, h, m] of [[0, 0.5, fm], [-0.22, 0.38, fm], [0.24, 0.4, fm], [0.05, 0.34, fm2]]) { const f = mesh(new THREE.ConeGeometry(0.16, h, 8), m, -1.4 + dx, 0.25 + h / 2, -HD / 2 + 0.95, inside, false); flickers.push({ obj: f, base: 1, sp: 7 + Math.random() * 6 }); }\n  const fl = new THREE.PointLight("#ff8a3d", 16, 9, 1.6); fl.position.set(-1.4, 1.2, -HD / 2 + 1.8); inside.add(fl); flickers.push({ light: fl, base: 16, sp: 9 });\n  candle(-2.2, 2.75, -HD / 2 + 0.6, inside); candle(-0.6, 2.75, -HD / 2 + 0.6, inside);\n  // couch facing the room\n  const couch = group(-1.4, 0, 1.4, Math.PI, inside);\n  const plush = M("#7a2f4f", { roughness: 1 });\n  mesh(rbox(3.2, 0.5, 1.2, 0.14), plush, 0, 0.45, 0, couch);\n  mesh(rbox(3.2, 1.1, 0.35, 0.14), plush, 0, 1.05, 0.48, couch);\n  for (const s of [-1, 1]) mesh(rbox(0.35, 0.8, 1.2, 0.12), plush, s * 1.6, 0.6, 0, couch);\n  for (const s of [-1, 1]) mesh(rbox(0.6, 0.5, 0.2, 0.08), M(s > 0 ? "#3c5a8a" : "#c9a44a"), s * 1.05, 0.9, 0.25, couch).rotation.z = s * 0.2;\n  // coffee table, teapot\n  mesh(rbox(1.6, 0.1, 0.8, 0.03), M("#3b2418"), -1.4, 0.55, -0.4, inside);\n  for (const [dx, dz] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), M("#2a1a14"), -1.4 + dx, 0.25, -0.4 + dz, inside);\n  mesh(new THREE.SphereGeometry(0.2, 14, 10), M("#d9d2e6", { roughness: 0.3 }), -1.6, 0.76, -0.4, inside);\n  candle(-1.0, 0.6, -0.4, inside, true);\n  // bookshelf, clock, lamp\n  mesh(rbox(2.4, 3.6, 0.6, 0.04), M("#2e1c12"), 3.2, 1.8, -HD / 2 + 0.5, inside);\n  const bc = ["#7b2c4a", "#3c5a8a", "#6a4c9c", "#2f6b56", "#9c6a2c"];\n  for (let s = 0; s < 4; s++) for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.18, rand(0.5, 0.7), 0.4), M(bc[(i + s) % 5]), 2.25 + i * 0.22, 0.6 + s * 0.85, -HD / 2 + 0.55, inside, false);\n  mesh(rbox(0.8, 3.2, 0.5, 0.05), M("#3b2418"), 4.6, 1.6, -1.0, inside);\n  mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 20), M("#e9dfc8"), 4.33, 2.6, -1.0, inside).rotation.z = Math.PI / 2;\n  const pend = group(4.33, 1.9, -1.0, 0, inside); mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4), M("#c9a44a"), 0, -0.4, 0, pend, false); mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 14), M("#c9a44a", { metalness: 0.6 }), 0, -0.8, 0, pend, false).rotation.z = Math.PI / 2;\n  tickers.push((t) => { pend.rotation.x = Math.sin(t * 3) * 0.3; });\n  mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), M("#2a1a14"), -4.4, 1.0, 2.4, inside);\n  mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.45, 12, 1, true), new THREE.MeshStandardMaterial({ color: "#e8b56c", emissive: "#c9802e", emissiveIntensity: 1, side: THREE.DoubleSide }), -4.4, 2.1, 2.4, inside, false);\n  const lamp = new THREE.PointLight("#ffc27a", 6, 7, 1.8); lamp.position.set(-4.4, 1.8, 2.4); inside.add(lamp);\n  // black cat on the rug\n  const cat = group(0.4, 0.1, 1.0, -0.6, inside); const cm = M("#111016", { roughness: 0.7 });\n  mesh(new THREE.SphereGeometry(0.3, 14, 10), cm, 0, 0.22, 0, cat).scale.set(1.4, 0.8, 1);\n  const head = mesh(new THREE.SphereGeometry(0.19, 12, 10), cm, 0.42, 0.3, 0.05, cat);\n  for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.06, 0.14, 4), cm, 0.45, 0.48, 0.05 + s * 0.1, cat);\n  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 6, 6), glow("#c8ff6a", 3), 0.58, 0.33, 0.05 + s * 0.07, cat, false);\n  const tail = mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 16, Math.PI * 1.2), cm, -0.4, 0.15, 0, cat); tail.rotation.x = Math.PI / 2;\n  tickers.push((t) => { tail.rotation.z = Math.sin(t * 1.5) * 0.3; head.rotation.y = Math.sin(t * 0.4) * 0.4; });\n  // portrait\n  mesh(rbox(1.2, 1.5, 0.1, 0.04), M("#8a6a2a", { metalness: 0.5 }), 1.2, 2.6, -HD / 2 + 0.25, inside);\n  mesh(new THREE.PlaneGeometry(1.0, 1.3), M("#241a34"), 1.2, 2.6, -HD / 2 + 0.31, inside, false);\n}\n\n/* ======================================================= the tower */\n{\n  const g = group(P.tower.x, 0, P.tower.z, 0.5);\n  const stone = canvasTex(128, 128, (c) => { c.fillStyle = "#4a4258"; c.fillRect(0, 0, 128, 128); c.strokeStyle = "#332c40"; c.lineWidth = 3; for (let y = 0; y < 128; y += 21) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); for (let x = (y / 21) % 2 ? 0 : 21; x < 128; x += 42) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 21); c.stroke(); } } }, true);\n  stone.repeat.set(4, 5);\n  mesh(new THREE.CylinderGeometry(2.1, 2.6, 11, 24), new THREE.MeshStandardMaterial({ map: stone, roughness: 1 }), 0, 5.5, 0, g);\n  mesh(new THREE.CylinderGeometry(3.0, 2.4, 0.5, 24), M("#3a3346"), 0, 11.1, 0, g);\n  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; mesh(new THREE.BoxGeometry(0.5, 0.6, 0.3), M("#3a3346"), Math.cos(a) * 2.8, 11.6, Math.sin(a) * 2.8, g).rotation.y = -a; }\n  mesh(new THREE.ConeGeometry(1.6, 4.2, 20), M("#22172e"), 0, 14.6, -0.8, g);\n  mesh(new THREE.CylinderGeometry(1.4, 1.4, 1.4, 20), new THREE.MeshStandardMaterial({ map: stone, roughness: 1 }), 0, 12.0, -0.8, g);\n  const wm = new THREE.MeshStandardMaterial({ color: "#ffbf66", emissive: "#ffa24a", emissiveIntensity: 1.6 });\n  for (const [y, a] of [[3, 0.6], [6.2, 2.4], [8.8, 0.9]]) { const w = mesh(new THREE.PlaneGeometry(0.5, 1.0), wm, Math.sin(a) * 2.42, y, Math.cos(a) * 2.42, g, false); w.rotation.y = a; }\n  mesh(rbox(1.3, 2.2, 0.2, 0.05), M("#2a1810"), Math.sin(1.2) * 2.55, 1.1, Math.cos(1.2) * 2.55, g).rotation.y = 1.2;\n  // telescope and the owl\'s scroll on the balcony\n  const tel = mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.6, 12), M("#c9a44a", { metalness: 0.7, roughness: 0.3 }), 1.3, 12.3, 1.2, g); tel.rotation.set(-0.7, 0, -0.5);\n  mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5), M("#2e1c12"), 1.1, 11.8, 0.9, g);\n  const scroll = mesh(new THREE.PlaneGeometry(0.6, 1.1), new THREE.MeshStandardMaterial({ color: "#e9dfc8", side: THREE.DoubleSide, roughness: 1 }), 2.7, 10.8, 1.3, g, false); scroll.rotation.y = 1.1;\n  candle(-0.6, 11.35, 1.9, g, true);\n  const tl = new THREE.PointLight("#ffaa55", 6, 8, 1.8); tl.position.set(0, 12, 1.5); g.add(tl);\n}\n/* bats */\nconst bats = [];\n{\n  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(0.7, 0.25); wingShape.lineTo(0.62, 0.05); wingShape.lineTo(0.48, 0.12); wingShape.lineTo(0.38, -0.02); wingShape.lineTo(0.22, 0.06); wingShape.lineTo(0.08, -0.1); wingShape.closePath();\n  const wg = new THREE.ShapeGeometry(wingShape); wg.rotateX(-Math.PI / 2);\n  const bm = new THREE.MeshStandardMaterial({ color: "#150f1c", side: THREE.DoubleSide, roughness: 1 });\n  for (let i = 0; i < 12; i++) {\n    const b = group();\n    mesh(new THREE.SphereGeometry(0.12, 8, 6), bm, 0, 0, 0, b, false).scale.set(0.8, 0.8, 1.3);\n    const l = new THREE.Mesh(wg, bm), r = new THREE.Mesh(wg, bm); r.scale.x = -1; b.add(l, r);\n    b.scale.setScalar(rand(0.9, 1.5));\n    bats.push({ b, l, r, rad: rand(3.5, 9), h: rand(10, 17), sp: rand(0.4, 0.9) * (i % 3 ? 1 : -1), ph: rand(0, 6), cx: P.tower.x, cz: P.tower.z });\n  }\n}\n\n/* ======================================================= the graveyard */\nconst crypt = group(P.grave.x, 0, P.grave.z, -0.7);\n{\n  const g = crypt;\n  mesh(new THREE.CircleGeometry(5.4, 30), M("#2b2a22", { roughness: 1 }), 0, 0.015, 0, g, false).rotation.x = -Math.PI / 2;\n  const iron = M("#15121b", { metalness: 0.5, roughness: 0.6 });\n  for (let i = 0; i < 40; i++) {\n    const a = (i / 40) * Math.PI * 2; if (a > 1.35 && a < 1.8) continue;\n    const x = Math.cos(a) * 5.2, z = Math.sin(a) * 5.2;\n    mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5), iron, x, 0.7, z, g, false);\n    mesh(new THREE.ConeGeometry(0.08, 0.22, 5), iron, x, 1.5, z, g, false);\n  }\n  for (const y of [0.45, 1.2]) { const r = mesh(new THREE.TorusGeometry(5.2, 0.03, 4, 80, Math.PI * 2 - 0.45), iron, 0, y, 0, g, false); r.rotation.set(Math.PI / 2, 0, 1.8); }\n  const arch = mesh(new THREE.TorusGeometry(1.0, 0.06, 6, 20, Math.PI), iron, Math.cos(1.575) * 5.2, 1.6, Math.sin(1.575) * 5.2, g, false); arch.rotation.y = Math.PI / 2 - 1.575;\n  // tombstones\n  const ts = new THREE.Shape(); ts.moveTo(-0.45, 0); ts.lineTo(-0.45, 0.9); ts.absarc(0, 0.9, 0.45, Math.PI, 0, true); ts.lineTo(0.45, 0); ts.closePath();\n  const tg = new THREE.ExtrudeGeometry(ts, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });\n  const sm = M("#6d6878", { roughness: 1 });\n  const rip = canvasTex(128, 128, (c) => { c.fillStyle = "#6d6878"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#3e3a48"; c.font = "bold 30px Georgia, serif"; c.textAlign = "center"; c.fillText("R.I.P.", 64, 60); c.fillRect(34, 76, 60, 3); c.fillRect(44, 88, 40, 3); });\n  const graves = [[-2.6, -1.2], [-0.8, -1.6], [1.0, -1.3], [-2.2, 1.0], [-0.4, 0.7], [1.4, 1.2], [-3.4, 2.6], [0.6, 2.9]];\n  graves.forEach(([x, z], i) => {\n    const s = mesh(tg, sm, x, 0, z, g); s.rotation.set(rand(-0.15, 0.15), rand(-0.3, 0.3) + Math.PI / 2 - 0.2, rand(-0.12, 0.12)); s.scale.setScalar(rand(0.8, 1.15));\n    if (i % 3 === 0) mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshStandardMaterial({ map: rip, roughness: 1 }), 0, 0.85, 0.23, s, false);\n    const mound = mesh(new THREE.SphereGeometry(0.6, 12, 8), M("#3a2e22", { roughness: 1 }), x + 0.9, 0, z, g, false); mound.scale.set(1.3, 0.3, 0.6); mound.rotation.y = 0.2;\n  });\n  for (const [x, z] of [[2.4, -2.6], [-1.8, 3.6]]) { mesh(new THREE.BoxGeometry(0.16, 1.3, 0.16), sm, x, 0.65, z, g); mesh(new THREE.BoxGeometry(0.7, 0.16, 0.16), sm, x, 0.95, z, g); }\n  // the crypt\n  const cg = group(3.0, 0, 0, -Math.PI / 2, g);\n  mesh(rbox(3.4, 3.0, 3.0, 0.05), M("#585266", { roughness: 1 }), 0, 1.5, 0, cg);\n  const ped = new THREE.Shape(); ped.moveTo(-2.0, 0); ped.lineTo(2.0, 0); ped.lineTo(0, 1.1); ped.closePath();\n  mesh(new THREE.ExtrudeGeometry(ped, { depth: 3.4, bevelEnabled: false }), M("#4a4458"), 0, 3.0, -1.7, cg);\n  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.0, 12), M("#7a7488"), s * 1.3, 1.5, 1.7, cg);\n  mesh(rbox(4.0, 0.25, 3.8, 0.04), M("#4a4458"), 0, 3.0, 0.2, cg);\n  const glowIn = mesh(new THREE.PlaneGeometry(1.3, 2.2), new THREE.MeshBasicMaterial({ color: "#5cff9d" }), 0, 1.1, 1.51, cg, false); flashMats.push(glowIn.material);\n  const cd = group(-0.65, 0, 1.55, 0.9, cg); mesh(rbox(1.3, 2.2, 0.1, 0.03), M("#2a2630"), 0.65, 1.1, 0, cd);\n  const gl = new THREE.PointLight("#5cff9d", 8, 7, 1.6); gl.position.set(0, 1.2, 2.4); cg.add(gl); flickers.push({ light: gl, base: 8, sp: 2 });\n  // crows on the fence\n  for (const a of [0.3, 3.6, 5.1]) {\n    const cr = group(Math.cos(a) * 5.2, 1.62, Math.sin(a) * 5.2, rand(0, 6), g); const k = M("#0e0c12");\n    mesh(new THREE.SphereGeometry(0.16, 10, 8), k, 0, 0.12, 0, cr).scale.set(1, 0.9, 1.5);\n    const hd = mesh(new THREE.SphereGeometry(0.1, 8, 6), k, 0, 0.28, 0.16, cr);\n    mesh(new THREE.ConeGeometry(0.035, 0.14, 4), M("#3a3020"), 0, 0.27, 0.3, cr).rotation.x = Math.PI / 2;\n    tickers.push((t) => { hd.rotation.y = Math.sin(t * 0.7 + a * 3) > 0.7 ? 0.9 : -0.2; });\n  }\n}\n\n/* ======================================================= the pond and dock */\nconst pondRipples = [];\n{\n  const g = group(P.pond.x, 0, P.pond.z);\n  const water = mesh(new THREE.CircleGeometry(5.2, 48), new THREE.MeshStandardMaterial({ color: "#16343a", emissive: "#0d2a2e", emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.3 }), 0, 0.04, 0, g, false);\n  water.rotation.x = -Math.PI / 2;\n  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; mesh(new THREE.DodecahedronGeometry(rand(0.3, 0.55)), M("#4a4458", { flatShading: true }), Math.cos(a) * 5.4, 0.05, Math.sin(a) * 5.4, g); }\n  const pad = M("#3f6b3a");\n  for (let i = 0; i < 7; i++) { const a = rand(0, 6.3), r = rand(1.5, 4.4); const p = mesh(new THREE.CircleGeometry(rand(0.3, 0.5), 14, 0.3, Math.PI * 1.8), pad, Math.cos(a) * r, 0.07, Math.sin(a) * r, g, false); p.rotation.x = -Math.PI / 2; }\n  for (let i = 0; i < 22; i++) { const a = rand(2.2, 5.4), r = rand(4.6, 5.6); const reed = mesh(new THREE.CylinderGeometry(0.02, 0.03, rand(0.9, 1.7), 4), M("#5a6a38"), Math.cos(a) * r, 0.6, Math.sin(a) * r, g, false); reed.rotation.z = rand(-0.15, 0.15); }\n  const rm = new THREE.MeshBasicMaterial({ color: "#8fc9d1", transparent: true, opacity: 0.4 });\n  for (let i = 0; i < 3; i++) { const r = mesh(new THREE.RingGeometry(0.9, 1, 32), rm.clone(), rand(-2, 2), 0.06, rand(-2, 2), g, false); r.rotation.x = -Math.PI / 2; pondRipples.push({ r, o: i / 3 }); }\n  // dock reaching from the east shore\n  const dock = group(4.0, 0, -0.6, 0, g);\n  for (let i = 0; i < 9; i++) mesh(rbox(0.45, 0.1, 1.8, 0.02), M(i % 2 ? "#5c3b29" : "#513322"), -i * 0.5, 0.45, 0, dock);\n  for (const [x, z] of [[0, -0.85], [0, 0.85], [-4, -0.85], [-4, 0.85]]) mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 6), M("#3a2418"), x, 0.3, z, dock);\n  // gramophone at the end of the dock\n  mesh(rbox(0.7, 0.25, 0.7, 0.04), M("#3b2418"), -3.6, 0.62, -0.4, dock);\n  mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20), M("#141018"), -3.6, 0.77, -0.4, dock);\n  const horn = mesh(new THREE.ConeGeometry(0.5, 0.9, 20, 1, true), M("#c9a44a", { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide }), -3.4, 1.4, -0.6, dock); horn.rotation.set(-0.5, 0, -0.9);\n  // rowboat\n  const boat = group(-1.5, 0, 2.4, 0.8, g);\n  const hull = mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M("#4a2e1e", { side: THREE.DoubleSide }), 0, 0.35, 0, boat); hull.scale.set(0.7, 0.45, 1.6);\n  mesh(new THREE.BoxGeometry(1.0, 0.06, 0.3), M("#3a2418"), 0, 0.32, 0, boat);\n  pumpkin(0, 0.15, 0.6, 0.5, true, false, boat);\n  tickers.push((t) => { boat.position.y = Math.sin(t * 1.2) * 0.05; boat.rotation.z = Math.sin(t * 0.9) * 0.05; });\n}\nconst noteTex = canvasTex(64, 64, (g) => { g.fillStyle = "#8ff0b8"; g.font = "bold 52px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("\u266A", 32, 34); });\nconst notes = [];\nfor (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true })); s.scale.setScalar(0.55); scene.add(s); notes.push({ s, t0: i * 0.9 }); }\n\n/* ======================================================= the pumpkin patch */\nconst scarecrowG = group(P.patch.x + 2.2, 0, P.patch.z + 0.6, -0.6);\n{\n  const g = group(P.patch.x, 0, P.patch.z);\n  mesh(new THREE.CircleGeometry(4.2, 30), M("#33241a", { roughness: 1 }), 0, 0.02, 0, g, false).rotation.x = -Math.PI / 2;\n  for (let i = 0; i < 6; i++) {\n    const pts = []; let x = rand(-3, 3), z = rand(-3, 3);\n    for (let k = 0; k < 6; k++) { pts.push(new THREE.Vector3(x, 0.06, z)); x += rand(-0.8, 0.8); z += rand(-0.8, 0.8); }\n    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.04, 5), M("#3f5a24"), 0, 0, 0, g, false);\n  }\n  const spots = [[-2.6, -1.2, 1.2], [-1.2, -2.6, 0.9], [0.6, -2.2, 1.5], [2.4, -1.4, 0.8], [-2.8, 1.2, 1.0], [-1.4, 2.4, 1.3], [0.8, 2.8, 0.9], [2.8, 1.8, 1.1], [-0.4, -0.4, 0.7], [1.6, 0.2, 0.6], [-3.4, -0.2, 0.7], [3.4, -0.4, 1.0]];\n  spots.forEach(([x, z, s], i) => pumpkin(x, 0, z, s, i % 3 === 0, i === 0 || i === 5, g));\n  const sg = scarecrowG;\n  mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), M("#4a3020"), 0, 1.6, 0, sg);\n  mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), M("#4a3020"), 0, 2.4, 0, sg).rotation.z = Math.PI / 2;\n  mesh(rbox(0.9, 1.1, 0.5, 0.15), M("#6a4a8a", { roughness: 1 }), 0, 2.1, 0, sg);\n  mesh(new THREE.SphereGeometry(0.38, 14, 10), M("#c9a56a", { roughness: 1 }), 0, 3.05, 0, sg);\n  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.05, 6, 6), M("#1a1010"), s * 0.13, 3.1, 0.34, sg, false);\n  mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 16), M("#2a1f16"), 0, 3.33, 0, sg);\n  mesh(new THREE.ConeGeometry(0.34, 0.6, 14), M("#2a1f16"), 0, 3.62, 0, sg).rotation.z = 0.2;\n  for (const s of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(0.1, 0.4, 5), M("#d9b76a"), s * 1.25, 2.3, 0, sg, false); h.rotation.z = Math.PI; }\n  const crow = group(1.0, 2.5, 0, 0.4, sg); const k = M("#0e0c12");\n  mesh(new THREE.SphereGeometry(0.16, 10, 8), k, 0, 0.1, 0, crow).scale.set(1, 0.9, 1.5);\n  const ch = mesh(new THREE.SphereGeometry(0.1, 8, 6), k, 0, 0.26, 0.16, crow);\n  tickers.push((t) => { ch.rotation.y = Math.sin(t * 1.3) * 0.8; });\n}\n\n/* ======================================================= cauldron */\nconst bubbles = [];\n{\n  const g = group(P.cauldron.x, 0, P.cauldron.z);\n  const pot = mesh(new THREE.SphereGeometry(0.9, 24, 16, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.72), M("#17141c", { metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide }), 0, 1.15, 0, g);\n  mesh(new THREE.TorusGeometry(0.72, 0.09, 8, 28), M("#17141c", { metalness: 0.5 }), 0, 1.72, 0, g).rotation.x = Math.PI / 2;\n  const brew = mesh(new THREE.CircleGeometry(0.68, 28), new THREE.MeshStandardMaterial({ color: "#7dff6a", emissive: "#4be04a", emissiveIntensity: 2 }), 0, 1.66, 0, g, false); brew.rotation.x = -Math.PI / 2;\n  for (const a of [0, 2.1, 4.2]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 5), M("#17141c"), Math.cos(a) * 0.55, 0.25, Math.sin(a) * 0.55, g);\n  for (const a of [0.4, 1.9, 3.3, 4.8]) { const l = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), M("#3a2214"), Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3, g); l.rotation.set(Math.PI / 2, 0, a); }\n  const fm = glow("#ff8a2a", 3);\n  for (const [dx, dz] of [[0, 0], [0.2, 0.15], [-0.18, 0.1]]) { const f = mesh(new THREE.ConeGeometry(0.14, 0.45, 7), fm, dx, 0.3, dz, g, false); flickers.push({ obj: f, base: 1, sp: 9 + Math.random() * 5 }); }\n  const l = new THREE.PointLight("#62ff5a", 10, 8, 1.7); l.position.set(0, 2.3, 0); g.add(l); flickers.push({ light: l, base: 10, sp: 3 });\n  const bm = new THREE.MeshStandardMaterial({ color: "#a6ff8f", emissive: "#5ce04a", emissiveIntensity: 1.5, transparent: true, opacity: 0.8 });\n  for (let i = 0; i < 6; i++) { const b = mesh(new THREE.SphereGeometry(0.12, 10, 8), bm, 0, 0, 0, g, false); bubbles.push({ b, o: i / 6, x: rand(-0.4, 0.4), z: rand(-0.4, 0.4) }); }\n  void pot;\n}\n\n/* ======================================================= well and swing tree */\n{\n  const g = group(P.well.x, 0, P.well.z, 0.4);\n  mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.1, 18, 1, true), M("#5b5468", { roughness: 1, side: THREE.DoubleSide }), 0, 0.55, 0, g);\n  mesh(new THREE.TorusGeometry(1.12, 0.15, 6, 24), M("#4a4458"), 0, 1.12, 0, g).rotation.x = Math.PI / 2;\n  mesh(new THREE.CircleGeometry(1.0, 20), M("#06050a"), 0, 0.9, 0, g, false).rotation.x = -Math.PI / 2;\n  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), M("#3a2418"), s * 1.05, 1.3, 0, g);\n  const r = mesh(new THREE.ConeGeometry(1.7, 1.0, 4), M("#2a1f36"), 0, 3.0, 0, g); r.rotation.y = Math.PI / 4;\n  mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), M("#3a2418"), 0, 2.2, 0, g).rotation.z = Math.PI / 2;\n  const bucket = group(0, 1.5, 0, 0, g); mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.35, 10), M("#5c3b29"), 0, 0, 0, bucket); mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 4), M("#c9b892"), 0, 0.4, 0, bucket, false);\n  tickers.push((t) => { bucket.rotation.y = Math.sin(t * 0.6) * 0.5; });\n}\n{\n  const t = deadTree(P.swing.x, P.swing.z, 1.7); t.rotation.y = 0.2;\n  const sw = group(P.swing.x + 1.8, 5.2, P.swing.z + 0.4, 0.2);\n  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.6, 4), M("#c9b892"), s * 0.45, -1.8, 0, sw, false);\n  mesh(rbox(1.2, 0.08, 0.4, 0.02), M("#3a2418"), 0, -3.6, 0, sw);\n  mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 6), bark, 0, 0, 0, sw).rotation.z = Math.PI / 2;\n  tickers.push((tt) => { sw.rotation.z = Math.sin(tt * 1.1) * 0.25; });\n}\n\n/* ======================================================= floating islets */\nconst islets = [];\nfunction islet(a, r, y, s, prop) {\n  const g = group(Math.cos(a) * r, y, Math.sin(a) * r, rand(0, 6)); g.scale.setScalar(s);\n  mesh(new THREE.CylinderGeometry(2, 1.8, 0.8, 16), M("#2f3526"), 0, -0.4, 0, g);\n  const c = mesh(new THREE.ConeGeometry(1.8, 3.2, 10), M("#2b2337", { flatShading: true }), 0, -2.4, 0, g); c.rotation.x = Math.PI;\n  prop(g);\n  islets.push({ g, y, ph: rand(0, 6), a, r });\n}\nislet(0.6, 33, 4, 1.1, (g) => { pumpkin(0, 0, 0, 1.4, true, true, g); pumpkin(0.9, 0, 0.6, 0.6, false, false, g); });\nislet(2.4, 36, -3, 0.9, (g) => { lanternPost(0, 0, false); const lp = scene.children[scene.children.length - 1]; scene.remove(lp); g.add(lp); });\nislet(3.9, 31, 7, 0.8, (g) => { const t = deadTree(0, 0, 0.7); scene.remove(t); g.add(t); });\nislet(5.2, 38, 1, 1.0, (g) => { const s = new THREE.Shape(); s.moveTo(-0.4, 0); s.lineTo(-0.4, 0.8); s.absarc(0, 0.8, 0.4, Math.PI, 0, true); s.lineTo(0.4, 0); mesh(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }), M("#6d6878"), 0, 0, 0, g); shrooms(0, 0, 0); });\n\n/* ======================================================= more of the island */\nconst waterTex = canvasTex(64, 256, (g, w, h) => {\n  g.fillStyle = "#2f7f8c"; g.fillRect(0, 0, w, h);\n  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(210,250,255,${rand(0.15, 0.6)})`; g.fillRect(rand(0, w), rand(0, h), rand(1, 3), rand(10, 40)); }\n}, true);\nconst fallTex = waterTex.clone(); fallTex.needsUpdate = true; fallTex.repeat.set(1, 3);\nconst streamTex = waterTex.clone(); streamTex.needsUpdate = true; streamTex.repeat.set(1, 2);\n{\n  /* the pond spills off the edge as a waterfall */\n  const dir = new THREE.Vector3(P.pond.x, 0, P.pond.z).normalize();\n  const start = P.pond.clone().addScaledVector(dir, 4.6);\n  const end = dir.clone().multiplyScalar(R + 0.6);\n  const len = start.distanceTo(end);\n  const sg = new THREE.PlaneGeometry(1.5, len); sg.rotateX(-Math.PI / 2);\n  const stream = mesh(sg, new THREE.MeshBasicMaterial({ map: streamTex, transparent: true, opacity: 0.9 }), (start.x + end.x) / 2, 0.07, (start.z + end.z) / 2, scene, false);\n  stream.rotation.y = Math.atan2(dir.x, dir.z);\n  for (let i = 0; i < 10; i++) { const f = i / 9, s = 1; mesh(new THREE.DodecahedronGeometry(rand(0.25, 0.45)), M("#4a4458", { flatShading: true }), start.x + (end.x - start.x) * f + dir.z * 0.95 * s * (i % 2 ? 1 : -1), 0.1, start.z + (end.z - start.z) * f - dir.x * 0.95 * (i % 2 ? 1 : -1)); }\n  const fall = mesh(new THREE.PlaneGeometry(1.7, 22), new THREE.MeshBasicMaterial({ map: fallTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), end.x + dir.x * 0.3, -11, end.z + dir.z * 0.3, scene, false);\n  fall.rotation.y = Math.atan2(dir.x, dir.z);\n  const mistTex = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, "rgba(220,240,255,.55)"); gr.addColorStop(1, "rgba(220,240,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });\n  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false })); s.position.set(end.x + dir.x * rand(0, 1.5), rand(-22, -18), end.z + dir.z * rand(0, 1.5)); s.scale.setScalar(rand(3, 6)); scene.add(s); }\n  tickers.push((t) => { fallTex.offset.y = (t * 1.4) % 1; streamTex.offset.y = (t * 0.6) % 1; });\n}\n\n/* windmill */\n{\n  const g = group(15.5, 0, 12.5, -2.3);\n  mesh(new THREE.CylinderGeometry(1.2, 1.9, 6.5, 8), M("#6b5a4a", { roughness: 1 }), 0, 3.25, 0, g);\n  mesh(new THREE.ConeGeometry(1.7, 2.2, 8), M("#3a2a3e"), 0, 7.6, 0, g);\n  mesh(rbox(0.9, 1.6, 0.12, 0.04), M("#2a1810"), 0, 0.8, 1.75, g);\n  const w = mesh(new THREE.PlaneGeometry(0.6, 0.7), new THREE.MeshStandardMaterial({ color: "#ffbf66", emissive: "#ffa24a", emissiveIntensity: 1.6 }), 0, 4.2, 1.38, g, false); w.rotation.x = -0.1;\n  const hub = group(0, 6.4, 1.6, 0, g);\n  mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.5, 10), M("#2a1810"), 0, 0, 0, hub).rotation.x = Math.PI / 2;\n  for (let i = 0; i < 4; i++) {\n    const b = new THREE.Group(); b.rotation.z = (i * Math.PI) / 2; hub.add(b);\n    mesh(new THREE.BoxGeometry(0.14, 4.4, 0.1), M("#3a2418"), 0, 2.3, 0.1, b);\n    mesh(new THREE.BoxGeometry(0.9, 3.4, 0.04), M("#cdbf9e", { roughness: 1, transparent: true, opacity: 0.92 }), 0.5, 2.6, 0.14, b);\n  }\n  tickers.push((t, dt) => { hub.rotation.z -= dt * 0.6; });\n}\n\n/* campfire with a skeleton toasting a marshmallow */\nconst sparks = [];\n{\n  const g = group(10, 0, -14.5, 0.6);\n  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; mesh(new THREE.DodecahedronGeometry(0.28), M("#5b5468", { flatShading: true }), Math.cos(a) * 1.0, 0.12, Math.sin(a) * 1.0, g); }\n  for (let i = 0; i < 4; i++) { const l = mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.4, 6), M("#3a2214"), 0, 0.45, 0, g); l.rotation.set(0.55, (i * Math.PI) / 2, 0); l.position.set(Math.sin((i * Math.PI) / 2) * 0.25, 0.45, Math.cos((i * Math.PI) / 2) * 0.25); }\n  const fm = glow("#ff8a2a", 3.2), fm2 = glow("#ffd15c", 3.2);\n  for (const [dx, h, m] of [[0, 1.0, fm], [-0.2, 0.7, fm], [0.22, 0.75, fm], [0, 0.55, fm2]]) { const f = mesh(new THREE.ConeGeometry(0.22, h, 8), m, dx, 0.25 + h / 2, 0, g, false); flickers.push({ obj: f, base: 1, sp: 8 + Math.random() * 5 }); }\n  const l = new THREE.PointLight("#ff8a3d", 18, 12, 1.6); l.position.set(0, 1.4, 0); g.add(l); flickers.push({ light: l, base: 18, sp: 9 });\n  const sm = new THREE.MeshBasicMaterial({ color: "#ffb45c", transparent: true });\n  for (let i = 0; i < 14; i++) { const s = mesh(new THREE.SphereGeometry(0.04, 6, 4), sm.clone(), 0, 0, 0, g, false); sparks.push({ s, o: i / 14, x: rand(-0.4, 0.4), z: rand(-0.4, 0.4) }); }\n  // sitting log and skeleton\n  const seat = mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 10), M("#4a2e1e"), 0, 0.3, 2.2, g); seat.rotation.z = Math.PI / 2;\n  const sk = group(0, 0.6, 2.2, Math.PI, g); const bone = M("#e8dfca", { roughness: 0.6 });\n  mesh(new THREE.SphereGeometry(0.26, 14, 12), bone, 0, 1.3, 0, sk);\n  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.07, 8, 6), M("#1a1014"), s * 0.09, 1.33, 0.22, sk, false);\n  mesh(rbox(0.2, 0.1, 0.16, 0.03), bone, 0, 1.12, 0.1, sk);\n  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), bone, 0, 0.7, 0, sk);\n  for (let i = 0; i < 4; i++) { const r = mesh(new THREE.TorusGeometry(0.22 - i * 0.02, 0.025, 6, 16, Math.PI * 1.4), bone, 0, 0.95 - i * 0.11, 0, sk, false); r.rotation.set(Math.PI / 2, 0, -Math.PI * 0.2 + Math.PI / 2); }\n  for (const s of [-1, 1]) { const leg = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6), bone, s * 0.12, 0.3, 0.3, sk); leg.rotation.x = Math.PI / 2; mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6), bone, s * 0.12, 0.0, 0.6, sk); }\n  const armG = group(0.2, 0.95, 0.05, 0, sk);\n  const ar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), bone, 0, 0, 0.25, armG); ar.rotation.x = Math.PI / 2.4;\n  const stick = mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 4), M("#5a3a22"), 0, 0.2, 1.1, armG, false); stick.rotation.x = Math.PI / 2.2;\n  mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10), M("#fff6e6"), 0, 0.3, 1.85, armG, false).rotation.x = Math.PI / 2;\n  tickers.push((t) => { armG.rotation.x = Math.sin(t * 0.8) * 0.12; });\n}\n\n/* signpost in the middle of everything */\n{\n  const g = group(1.2, 0, 1.6);\n  mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.4, 6), M("#3a2418"), 0, 1.7, 0, g);\n  const dest = [["Graveyard", P.grave], ["Pond", P.pond], ["Tower", P.tower], ["Pumpkins", P.patch]];\n  dest.forEach(([name, p], i) => {\n    const tex = canvasTex(256, 64, (c) => { c.fillStyle = "#8a5a34"; c.fillRect(0, 0, 256, 64); c.fillStyle = "#6e4526"; for (let y = 0; y < 64; y += 13) c.fillRect(0, y, 256, 2); c.fillStyle = "#fff1d6"; c.font = "bold 34px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(name, 120, 34); });\n    const arm = group(0, 2.9 - i * 0.55, 0, Math.atan2(p.x - 1.2, p.z - 1.6) - Math.PI / 2, g);\n    const board = mesh(new THREE.BoxGeometry(1.6, 0.42, 0.08), [M("#6e4526"), M("#6e4526"), M("#6e4526"), M("#6e4526"), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })], 0.85, 0, 0, arm);\n    const tip = new THREE.Shape(); tip.moveTo(0, -0.21); tip.lineTo(0.3, 0); tip.lineTo(0, 0.21);\n    mesh(new THREE.ExtrudeGeometry(tip, { depth: 0.08, bevelEnabled: false }), M("#8a5a34"), 1.65, 0, -0.04, arm);\n    void board;\n  });\n  mesh(new THREE.ConeGeometry(0.18, 0.3, 6), M("#3a2418"), 0, 3.55, 0, g);\n}\n\n/* hay cart full of pumpkins, hay bales */\n{\n  const g = group(5.6, 0, 15.2, 0.9);\n  mesh(rbox(2.4, 0.7, 1.4, 0.05), M("#6e4526"), 0, 0.95, 0, g);\n  for (const [x, z] of [[-0.8, 0.75], [0.8, 0.75], [-0.8, -0.75], [0.8, -0.75]]) { const w = mesh(new THREE.TorusGeometry(0.42, 0.07, 6, 16), M("#3a2418"), x, 0.45, z, g); mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), M("#3a2418"), x, 0.45, z, g).rotation.x = Math.PI / 2; void w; }\n  mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), M("#3a2418"), -1.9, 0.9, 0.3, g).rotation.z = Math.PI / 2.4;\n  pumpkin(-0.5, 1.2, 0.2, 0.7, false, false, g); pumpkin(0.4, 1.2, -0.2, 0.8, true, true, g); pumpkin(0.2, 1.65, 0.3, 0.5, false, false, g);\n  const hay = M("#c9a84e", { roughness: 1 });\n  for (const [x, z, r] of [[-2.6, 2.0, 0], [-1.4, 2.4, 0.4], [-2.0, 2.2, 0.2]]) { const b = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 16), hay, x, 0.55, z, g); b.rotation.set(0, r, Math.PI / 2); }\n  mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 16), hay, -2.0, 1.45, 2.2, g).rotation.z = Math.PI / 2;\n}\n\n/* glowing crystals */\nconst crystalMat = new THREE.MeshStandardMaterial({ color: "#c8a6ff", emissive: "#8a5cff", emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.1, flatShading: true });\nfunction crystals(x, z, s = 1, parent = scene) {\n  const g = group(x, 0, z, rand(0, 6), parent); g.scale.setScalar(s);\n  for (let i = 0; i < 6; i++) { const c = mesh(new THREE.OctahedronGeometry(0.35), crystalMat, rand(-0.5, 0.5), 0.5, rand(-0.5, 0.5), g, false); c.scale.set(0.6, rand(1.6, 3.2), 0.6); c.rotation.set(rand(-0.4, 0.4), rand(0, 3), rand(-0.4, 0.4)); }\n  return g;\n}\ncrystals(-15.5, -12.5, 1.1); crystals(13.5, -12.8, 0.9); crystals(-19.2, 7.5, 0.8); crystals(-6, -18.6, 0.8);\n{ const l = new THREE.PointLight("#a87cff", 8, 9, 1.6); l.position.set(-15.5, 1.5, -12.5); scene.add(l); }\n\n/* string lights from the porch */\n{\n  const a = house.localToWorld(new THREE.Vector3(2.3, 3.3, HD / 2 + 2.4));\n  const pole = group(9.5, 0, 0.8); mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), M("#2a1a14"), 0, 1.7, 0, pole);\n  const b = new THREE.Vector3(9.5, 3.3, 0.8);\n  const cols = ["#ffb347", "#c48cff", "#7dff9a", "#ff7a9a"];\n  const pts = [];\n  for (let i = 0; i <= 16; i++) { const f = i / 16; const p = a.clone().lerp(b, f); p.y -= Math.sin(f * Math.PI) * 0.9; pts.push(p); if (i % 2) mesh(new THREE.SphereGeometry(0.09, 8, 6), glow(cols[(i >> 1) % 4], 2.5), p.x, p.y - 0.08, p.z, scene, false); }\n  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#1a1220" })));\n}\n\n/* paper sky lanterns drifting up around the island */\nconst skyLanterns = [];\n{\n  const lm = new THREE.MeshStandardMaterial({ color: "#ffb35c", emissive: "#ff8f3a", emissiveIntensity: 1.8, roughness: 0.8 });\n  const geo = new THREE.CylinderGeometry(0.32, 0.22, 0.6, 8);\n  for (let i = 0; i < 26; i++) {\n    const m = mesh(geo, lm, 0, 0, 0, scene, false);\n    skyLanterns.push({ m, a: rand(0, 6.3), r: rand(14, 42), y: rand(-14, 36), sp: rand(0.5, 1.1) });\n  }\n  tickers.push((t, dt) => {\n    for (const s of skyLanterns) {\n      s.y += dt * s.sp; if (s.y > 40) s.y = -16;\n      s.a += dt * 0.01;\n      s.m.position.set(Math.cos(s.a) * s.r + Math.sin(t + s.r) * 0.4, s.y, Math.sin(s.a) * s.r);\n      s.m.rotation.y = t * 0.3 + s.r;\n    }\n  });\n}\n\n/* crows flying round the island */\n{\n  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(0.8, 0.12); wingShape.lineTo(0.7, -0.08); wingShape.lineTo(0.1, -0.12); wingShape.closePath();\n  const wg = new THREE.ShapeGeometry(wingShape); wg.rotateX(-Math.PI / 2);\n  const bm = new THREE.MeshStandardMaterial({ color: "#0e0b12", side: THREE.DoubleSide, roughness: 1 });\n  for (let i = 0; i < 7; i++) {\n    const b = group();\n    mesh(new THREE.SphereGeometry(0.16, 8, 6), bm, 0, 0, 0, b, false).scale.set(0.8, 0.8, 1.6);\n    const l = new THREE.Mesh(wg, bm), r = new THREE.Mesh(wg, bm); r.scale.x = -1; b.add(l, r);\n    bats.push({ b, l, r, rad: 27 + i * 0.8, h: 9 + (i % 3) * 1.2, sp: 0.16 + i * 0.004, ph: i * 0.22, cx: 0, cz: 0 });\n  }\n}\n\n/* more floating islets */\nislet(1.3, 44, 12, 0.9, (g) => crystals(0, 0, 1.2, g));\nislet(3.1, 46, -8, 1.2, (g) => { for (const [x, z] of [[-0.6, 0], [0.6, 0.3]]) { mesh(new THREE.BoxGeometry(0.16, 1.3, 0.16), M("#6d6878"), x, 0.65, z, g); mesh(new THREE.BoxGeometry(0.7, 0.16, 0.16), M("#6d6878"), x, 0.95, z, g); } });\nislet(4.5, 42, 14, 0.8, (g) => { const c = mesh(new THREE.SphereGeometry(0.6, 16, 10, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.7), M("#17141c", { metalness: 0.5, side: THREE.DoubleSide }), 0, 0.55, 0, g); void c; mesh(new THREE.CircleGeometry(0.45, 20), glow("#7dff6a", 2), 0, 0.95, 0, g, false).rotation.x = -Math.PI / 2; });\nislet(5.8, 47, 5, 1.0, (g) => { for (let i = 0; i < 5; i++) { const s = group(rand(-0.8, 0.8), 0, rand(-0.8, 0.8), 0, g); mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 6), M("#d9d2c0"), 0, 0.2, 0, s, false); mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), shroomMat, 0, 0.38, 0, s, false); } });\nislet(0.1, 50, -4, 0.7, (g) => pumpkin(0, 0, 0, 1.6, true, false, g));\n\n/* drifting ground fog */\n{\n  const fogTex = canvasTex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, "rgba(200,190,240,.35)"); gr.addColorStop(1, "rgba(200,190,240,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });\n  const fogs = [];\n  for (let i = 0; i < 10; i++) {\n    const m = mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, depthWrite: false, opacity: 0.55 }), 0, rand(0.3, 1.0), 0, scene, false);\n    m.rotation.x = -Math.PI / 2; fogs.push({ m, a: rand(0, 6.3), r: rand(4, 18), sp: rand(-0.03, 0.03) });\n  }\n  tickers.push((t, dt) => { for (const f of fogs) { f.a += f.sp * dt * 3; f.m.position.x = Math.cos(f.a) * f.r; f.m.position.z = Math.sin(f.a) * f.r; } });\n}\n\n/* ======================================================= bigger pieces, more life */\n/* a witch on her broom, circling the island */\nconst witch = group();\n{\n  const w = group(0, 0, 0, 0, witch); w.scale.setScalar(1.6);\n  mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 6), M("#6e4526"), 0, 0, 0, w).rotation.x = Math.PI / 2;\n  const br = mesh(new THREE.ConeGeometry(0.32, 0.9, 10), M("#c9a84e", { roughness: 1 }), 0, 0, -1.7, w); br.rotation.x = -Math.PI / 2;\n  mesh(new THREE.ConeGeometry(0.5, 1.2, 12), M("#3a1f5a"), 0, 0.55, -0.1, w);\n  mesh(new THREE.SphereGeometry(0.24, 14, 10), M("#7fb35a"), 0, 1.3, 0.05, w);\n  mesh(new THREE.ConeGeometry(0.05, 0.16, 5), M("#6a9a48"), 0, 1.28, 0.32, w).rotation.x = Math.PI / 2;\n  mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 18), M("#141018"), 0, 1.46, 0.05, w);\n  const hat = mesh(new THREE.ConeGeometry(0.26, 0.8, 12), M("#141018"), 0, 1.86, -0.05, w); hat.rotation.x = -0.35;\n  mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 16), M("#7a2fd0"), 0, 1.5, 0.05, w).rotation.x = Math.PI / 2;\n  const cape = mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshStandardMaterial({ color: "#5a1d3d", side: THREE.DoubleSide }), 0, 0.8, -0.55, w, false); cape.rotation.x = 0.5;\n  const cat = M("#111016"); mesh(new THREE.SphereGeometry(0.16, 10, 8), cat, 0, 0.18, -1.0, w); mesh(new THREE.SphereGeometry(0.11, 10, 8), cat, 0, 0.34, -0.9, w);\n  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.025, 6, 6), glow("#c8ff6a", 3), s * 0.05, 0.36, -0.8, w, false);\n  const trail = [];\n  for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: i % 2 ? "#c8a6ff" : "#ffd07e", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.35); scene.add(s); trail.push(s); }\n  const hist = [];\n  tickers.push((t) => {\n    const a = t * 0.16, r = 31 + Math.sin(t * 0.3) * 4;\n    witch.position.set(Math.cos(a) * r, 13 + Math.sin(t * 0.7) * 2.5, Math.sin(a) * r);\n    witch.rotation.set(0, -a, 0); w.rotation.z = -0.35; w.rotation.x = Math.sin(t * 0.7) * 0.12;\n    cape.rotation.x = 0.5 + Math.sin(t * 9) * 0.15;\n    hist.unshift(witch.localToWorld(new THREE.Vector3(0, 0, -2.8 * 1.6)));\n    if (hist.length > 60) hist.pop();\n    trail.forEach((s, i) => { const p = hist[Math.min(hist.length - 1, i * 3)]; if (p) s.position.copy(p).add(new THREE.Vector3(Math.sin(t * 3 + i) * 0.2, Math.sin(t * 4 + i) * 0.2, 0)); s.material.opacity = 0.8 * (1 - i / trail.length); });\n  });\n}\n\n/* a huge old tree with a face */\nconst faceTree = group(-19, 0, -6, Math.PI / 2 - 0.2);\nlet treeEyes = [], treeMouth;\n{\n  const g = faceTree;\n  const trunk = new THREE.CylinderGeometry(0.9, 1.7, 9, 12, 6);\n  const p = trunk.attributes.position;\n  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.12 * Math.sin(a * 5 + y * 0.8); p.setX(i, p.getX(i) * k + Math.sin(y * 0.5) * 0.25); p.setZ(i, p.getZ(i) * k); }\n  trunk.computeVertexNormals();\n  mesh(trunk, bark, 0, 4.5, 0, g);\n  for (let i = 0; i < 5; i++) { const b = branch(g, rand(3.5, 5), 0.45, 2); b.position.y = rand(6.5, 8.5); b.rotation.set(rand(0.6, 1.1), (i / 5) * Math.PI * 2, 0); }\n  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const r = mesh(new THREE.CylinderGeometry(0.15, 0.4, 2.6, 6), bark, Math.cos(a) * 1.6, 0.4, Math.sin(a) * 1.6, g); r.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); }\n  const eyeMat = new THREE.MeshStandardMaterial({ color: "#ffe27a", emissive: "#ffc23a", emissiveIntensity: 2.6 });\n  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.28, 14, 10), eyeMat, s * 0.5, 4.8, 1.45, g, false); e.scale.set(1, 0.7, 0.4); treeEyes.push(e); }\n  const ms = new THREE.Shape(); ms.moveTo(-0.7, 0); ms.quadraticCurveTo(0, -0.8, 0.7, 0); ms.lineTo(0.45, -0.12); ms.lineTo(0.25, 0.08); ms.lineTo(0, -0.15); ms.lineTo(-0.25, 0.08); ms.lineTo(-0.45, -0.12); ms.closePath();\n  treeMouth = mesh(new THREE.ShapeGeometry(ms), eyeMat.clone(), 0, 3.7, 1.62, g, false);\n  const l = new THREE.PointLight("#ffc23a", 6, 7, 1.8); l.position.set(0, 4.3, 2.4); g.add(l);\n  tickers.push((t) => { const blink = (t % 5.5) < 0.15; treeEyes.forEach((e) => (e.scale.y = blink ? 0.08 : 0.7)); treeMouth.material.emissiveIntensity = 1.6 + Math.sin(t * 2) * 1.0; });\n}\n\n/* little spirits rising from the graves */\n{\n  const spots = [[-2.6, -1.2], [1.0, -1.3], [-0.4, 0.7], [0.6, 2.9], [-3.4, 2.6]];\n  const spirits = spots.map(([x, z], i) => {\n    const m = ghostBody("#d9e4ff"); m.material.transparent = true; m.material.opacity = 0; m.material.depthWrite = false; m.material.emissiveIntensity = 0.7;\n    m.scale.setScalar(0.45); crypt.add(m); m.position.set(x, 0, z);\n    return { m, x, z, o: i * 1.7 };\n  });\n  tickers.push((t) => { for (const s of spirits) { const k = ((t + s.o) % 8.5) / 8.5; s.m.position.y = k * 6; s.m.position.x = s.x + Math.sin(t * 1.3 + s.o) * 0.4 * k; s.m.material.opacity = Math.sin(k * Math.PI) * 0.55; s.m.rotation.y = t * 0.5; } });\n}\n\n/* candles floating round the tower */\n{\n  const ring = group(P.tower.x, 0, P.tower.z);\n  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; candle(Math.cos(a) * 4.2, 8 + (i % 3) * 1.2, Math.sin(a) * 4.2, ring); }\n  tickers.push((t, dt) => { ring.rotation.y += dt * 0.25; ring.position.y = Math.sin(t * 0.8) * 0.3; });\n}\n\n/* autumn leaves blowing across the island */\n{\n  const N = 180, leafGeo = new THREE.PlaneGeometry(0.22, 0.16);\n  const inst = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), N);\n  const cols = ["#d9622b", "#b8402a", "#e3a23a", "#8a4a2a", "#c97a2b"], col = new THREE.Color();\n  const L = [];\n  for (let i = 0; i < N; i++) { L.push({ p: new THREE.Vector3(rand(-30, 30), rand(0, 22), rand(-30, 30)), v: rand(0.6, 1.4), s: rand(0, 6), r: new THREE.Euler() }); inst.setColorAt(i, col.set(cols[i % 5])); }\n  scene.add(inst);\n  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);\n  tickers.push((t, dt) => {\n    for (let i = 0; i < N; i++) {\n      const l = L[i];\n      l.p.y -= dt * l.v; l.p.x += dt * (2.2 + Math.sin(t * 0.7 + l.s) * 1.5); l.p.z += dt * Math.cos(t * 0.9 + l.s) * 1.2;\n      if (l.p.y < -6 || l.p.x > 34) { l.p.set(rand(-40, -10), rand(10, 24), rand(-30, 30)); }\n      l.r.set(t * 2 + l.s, t * 1.3 + l.s, t * 1.7);\n      m.compose(l.p, q.setFromEuler(l.r), one); inst.setMatrixAt(i, m);\n    }\n    inst.instanceMatrix.needsUpdate = true;\n  });\n}\n\n/* a swirling green portal on its own islet */\nislet(2.0, 48, 18, 1.3, (g) => {\n  const ring = mesh(new THREE.TorusGeometry(1.6, 0.18, 10, 40), glow("#62ff9a", 2.4), 0, 2.2, 0, g, false);\n  const stones = M("#5b5468", { flatShading: true });\n  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; mesh(new THREE.DodecahedronGeometry(0.28), stones, Math.cos(a) * 1.85, 2.2 + Math.sin(a) * 1.85, 0, g); }\n  const N = 160, pos = new Float32Array(N * 3), seeds = [];\n  for (let i = 0; i < N; i++) seeds.push([rand(0, 6.3), rand(0.1, 1.45), rand(0.5, 2)]);\n  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));\n  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#a8ffcb", size: 0.12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));\n  pts.position.y = 2.2; g.add(pts);\n  const l = new THREE.PointLight("#62ff9a", 10, 10, 1.6); l.position.y = 2.2; g.add(l);\n  tickers.push((t) => { for (let i = 0; i < N; i++) { const [a0, r, sp] = seeds[i], a = a0 + t * sp, rr = r * (1 - ((t * 0.3 + a0) % 1) * 0.6); pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = Math.sin(a) * rr; pos[i * 3 + 2] = Math.sin(t + i) * 0.1; } geo.attributes.position.needsUpdate = true; ring.rotation.z = t * 0.4; });\n});\n\n/* ======================================================= weather */\nconst RAIN = 1300, rainPos = new Float32Array(RAIN * 6);\nfunction dropAt(i, y) { const a = rand(0, 6.3), r = Math.sqrt(Math.random()) * 60; const x = Math.cos(a) * r, z = Math.sin(a) * r; rainPos.set([x, y, z, x - 0.2, y - 1.4, z - 0.05], i * 6); }\nfor (let i = 0; i < RAIN; i++) dropAt(i, rand(-20, 50));\nconst rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));\nscene.add(new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: "#8f9ad6", transparent: true, opacity: 0.22 })));\n\nfunction points(n, color, size, spread) {\n  const pos = new Float32Array(n * 3);\n  for (let i = 0; i < n; i++) { const a = rand(0, 6.3), r = Math.sqrt(Math.random()) * spread.r; pos.set([Math.cos(a) * r, rand(spread.y0, spread.y1), Math.sin(a) * r], i * 3); }\n  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));\n  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));\n  scene.add(p); return p;\n}\nconst fireflies = points(140, "#d8ff7a", 0.22, { r: R - 2, y0: 0.4, y1: 3.5 });\nconst wisps = points(70, "#b9a4ff", 0.35, { r: R + 8, y0: -6, y1: 14 });\n\nlet boltLine = null;\nfunction makeBolt() {\n  if (boltLine) scene.remove(boltLine);\n  const a = rand(0, 6.3), r = rand(55, 85); let x = Math.cos(a) * r, z = Math.sin(a) * r, y = 70;\n  const pts = [new THREE.Vector3(x, y, z)];\n  while (y > 8) { y -= rand(4, 8); x += rand(-3.5, 3.5); z += rand(-3.5, 3.5); pts.push(new THREE.Vector3(x, y, z)); }\n  boltLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#eef1ff", fog: false, transparent: true }));\n  scene.add(boltLine);\n}\n\n/* ======================================================= lights */\nconst ambient = new THREE.AmbientLight("#6a58a0", 1.35); scene.add(ambient);\nscene.add(new THREE.HemisphereLight("#9a88e0", "#2a1c20", 1.2));\nconst moonLight = new THREE.DirectionalLight("#b0bcff", 2.3);\nmoonLight.position.set(-30, 45, -35);\nmoonLight.castShadow = true; moonLight.shadow.mapSize.set(2048, 2048);\nObject.assign(moonLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });\nmoonLight.shadow.bias = -0.0006;\nscene.add(moonLight);\nconst fill = new THREE.DirectionalLight("#c4b0ff", 0.95); fill.position.set(30, 25, 30); scene.add(fill);\n\n/* ======================================================= the crew */\nfunction ghostBody(color) {\n  const pts = [];\n  for (let i = 0; i <= 12; i++) { const a = (i / 12) * (Math.PI / 2); pts.push(new THREE.Vector2(0.56 * Math.sin(a) + 0.0001, 1.0 + 0.56 * Math.cos(a))); }\n  pts.push(new THREE.Vector2(0.6, 0.55), new THREE.Vector2(0.64, 0.2), new THREE.Vector2(0.66, 0.1));\n  const geo = new THREE.LatheGeometry(pts, 40), p = geo.attributes.position;\n  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0.3) { const th = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, y + (0.08 * Math.sin(th * 7) * (0.3 - y)) / 0.2); } }\n  geo.computeVertexNormals();\n  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.55, side: THREE.DoubleSide }));\n}\nconst dark = M("#1a1030", { roughness: 0.4 });\nfunction arm(parent, side, color) {\n  const pivot = new THREE.Group(); pivot.position.set(side * 0.5, 0.95, 0); parent.add(pivot);\n  const a = mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.55 }), side * 0.06, -0.28, 0, pivot);\n  a.scale.set(0.8, 1.5, 0.8); pivot.rotation.z = side * 0.35;\n  return pivot;\n}\nfunction exclaim() {\n  const tex = canvasTex(128, 128, (g) => { g.fillStyle = "#ff7590"; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 92px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 64, 70); });\n  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false })); s.scale.setScalar(0.62); s.renderOrder = 10; return s;\n}\nconst chars = {}, clickables = [];\nfunction makeChar(id, parent, { x, z, y = 0, rotY = 0 }, build) {\n  const root = group(x, y, z, rotY, parent);\n  const body = new THREE.Group(); root.add(body);\n  const c = { id, root, body, home: { x, y, z, rotY }, state: "idle", until: 0, arms: [], headY: 1.7, phase: Math.random() * 5, face: rotY };\n  build(c);\n  root.traverse((o) => { if (o.isMesh) { o.userData.charId = id; clickables.push(o); } });\n  if (problems.has(id)) { c.alarm = exclaim(); c.alarm.position.y = c.headY + 0.55; body.add(c.alarm); }\n  chars[id] = c; return c;\n}\nfunction ghost(c, color, scale = 1, into = c.body) {\n  const g = new THREE.Group(); g.scale.setScalar(scale); into.add(g);\n  const b = ghostBody(color); b.castShadow = true; g.add(b);\n  c.eyes = [];\n  for (const s of [-1, 1]) {\n    const e = mesh(new THREE.SphereGeometry(0.075, 12, 10), dark, s * 0.19, 1.12, 0.5, g, false); e.scale.set(1, 1.35, 0.6); c.eyes.push(e);\n    mesh(new THREE.SphereGeometry(0.07, 10, 8), M("#ff9ab8", { roughness: 0.7 }), s * 0.32, 0.95, 0.44, g, false).scale.set(1, 0.6, 0.4);\n  }\n  c.arms = [arm(g, -1, color), arm(g, 1, color)];\n  c.g = g; c.headY = 1.6 * scale;\n  return g;\n}\n\n/* Grandma on the couch */\nmakeChar("grandma", inside, { x: -1.4, z: 1.3, y: 0.5, rotY: 0 }, (c) => {\n  const gg = ghost(c, CREW.grandma.color, 0.95);\n  mesh(new THREE.SphereGeometry(0.2, 12, 10), M("#d8d2e6"), 0, 1.62, -0.25, gg);\n  mesh(new THREE.TorusGeometry(0.6, 0.12, 8, 24), M("#5a3c8c", { roughness: 1 }), 0, 0.82, 0, gg).rotation.x = Math.PI / 2;\n  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 20), M("#c9a44a", { metalness: 0.6 }), s * 0.19, 1.12, 0.56, gg, false);\n  mesh(new THREE.SphereGeometry(0.2, 12, 10), M("#c0304a"), 0.05, 0.62, 0.68, gg);\n  c.needles = [];\n  for (const s of [-1, 1]) { const n = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 4), M("#d8d2e6"), s * 0.12, 0.8, 0.72, gg, false); n.rotation.z = s * 0.6; c.needles.push(n); }\n  c.headY = 1.6;\n});\n/* Thief sneaking around the crypt, lantern in hand */\nmakeChar("thief", crypt, { x: 0.6, z: 2.2, rotY: 1.2 }, (c) => {\n  const g = ghost(c, CREW.thief.color);\n  mesh(new THREE.CylinderGeometry(0.585, 0.585, 0.2, 32, 1, true), M("#140c22", { side: THREE.DoubleSide }), 0, 1.12, 0, g, false);\n  for (const e of c.eyes) { e.material = M("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.5 }); e.position.z = 0.6; }\n  mesh(new THREE.SphereGeometry(0.58, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), M("#2a2140"), 0, 1.06, 0, g);\n  mesh(new THREE.SphereGeometry(0.42, 16, 12), M("#8a6a3a", { roughness: 1 }), -0.45, 1.15, -0.55, g).scale.set(1, 1.1, 1);\n  const lan = new THREE.Group(); lan.position.set(0.15, -0.45, 0.1); c.arms[1].add(lan);\n  mesh(rbox(0.22, 0.3, 0.22, 0.03), M("#1c1420"), 0, -0.1, 0, lan, false);\n  mesh(new THREE.BoxGeometry(0.15, 0.22, 0.15), glow("#ffcf6a", 3), 0, -0.1, 0, lan, false);\n  const l = new THREE.PointLight("#ffbe5a", 5, 6, 1.8); l.position.y = -0.1; lan.add(l); flickers.push({ light: l, base: 5, sp: 8 });\n  g.position.y = 0.12;\n});\n/* Listener on the dock */\nmakeChar("listener", scene, { x: P.pond.x + 1.2, y: 0.5, z: P.pond.z - 0.2, rotY: 1.2 }, (c) => {\n  const g = ghost(c, CREW.listener.color);\n  const band = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 24, Math.PI), dark, 0, 1.08, 0, g, false); band.rotation.y = Math.PI / 2;\n  for (const s of [-1, 1]) { const cup = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16), M("#2a2140"), s * 0.6, 1.08, 0, g); cup.rotation.z = Math.PI / 2; }\n  g.position.y = 0.1;\n});\n/* Night Owl on top of the tower */\nmakeChar("owl", scene, { x: P.tower.x + 1.6, y: 11.35, z: P.tower.z + 1.6, rotY: 0.8 }, (c) => {\n  const g = new THREE.Group(); c.body.add(g); c.g = g;\n  const col = CREW.owl.color;\n  const fur = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.2, roughness: 0.7 });\n  mesh(new THREE.SphereGeometry(0.55, 24, 18), fur, 0, 0.6, 0, g).scale.set(1, 1.15, 0.95);\n  mesh(new THREE.SphereGeometry(0.4, 18, 14), M("#c6c3f2"), 0, 0.5, 0.25, g).scale.set(1, 1.1, 0.6);\n  for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(0.12, 0.35, 8), fur, s * 0.32, 1.25, 0, g); t.rotation.z = -s * 0.35; mesh(new THREE.SphereGeometry(0.17, 16, 12), M("#f4ecff", { roughness: 0.3 }), s * 0.19, 0.92, 0.42, g, false); }\n  c.eyes = [];\n  for (const s of [-1, 1]) c.eyes.push(mesh(new THREE.SphereGeometry(0.085, 12, 10), dark, s * 0.19, 0.92, 0.56, g, false));\n  const beak = mesh(new THREE.ConeGeometry(0.07, 0.18, 6), M("#ffb347"), 0, 0.78, 0.55, g); beak.rotation.x = Math.PI;\n  c.arms = [];\n  for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(s * 0.5, 0.85, 0); g.add(pv); const w = mesh(new THREE.SphereGeometry(0.2, 12, 10), fur, s * 0.05, -0.3, 0, pv); w.scale.set(0.5, 1.4, 0.9); pv.rotation.z = s * 0.15; c.arms.push(pv); }\n  c.headY = 1.4;\n});\n/* Trickster in the pumpkin patch */\nmakeChar("trickster", scene, { x: P.patch.x - 0.6, z: P.patch.z + 0.4, rotY: 0.6 }, (c) => {\n  const g = ghost(c, CREW.trickster.color);\n  const hatM = M("#7a2fd0", { roughness: 0.8 }), bell = M("#ffd34d", { metalness: 0.4, roughness: 0.4 });\n  for (const s of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(0.2, 0.75, 10), hatM, s * 0.3, 1.75, 0, g); h.rotation.z = -s * 0.9; mesh(new THREE.SphereGeometry(0.09, 10, 8), bell, s * 0.65, 1.95, 0, g); }\n  c.balls = [0, 1, 2].map(() => pumpkin(0, 0, 0, 0.42, true, false, c.body));\n  g.position.y = 0.25; c.headY = 2.2;\n});\n/* The Tinkr star, high over the island */\nmakeChar("star", scene, { x: 0, y: 27, z: 0, rotY: 0 }, (c) => {\n  const sh = new THREE.Shape();\n  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.55 : 1.25, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }\n  sh.closePath();\n  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 4 }); geo.center();\n  const g = new THREE.Group(); c.body.add(g); c.g = g;\n  mesh(geo, new THREE.MeshStandardMaterial({ color: "#f4c542", emissive: "#f4a72a", emissiveIntensity: 1.1, roughness: 0.35, metalness: 0.2 }), 0, 0, 0, g, false);\n  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.09, 10, 8), M("#2a1a08"), s * 0.24, 0.1, 0.38, g, false);\n  const l = new THREE.PointLight("#ffd36b", 70, 48, 1.3); l.position.y = -1; c.body.add(l); c.light = l;\n  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: canvasTex(128, 128, (x) => { const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, "rgba(255,214,110,.6)"); gr.addColorStop(1, "rgba(255,214,110,0)"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }) }));\n  halo.scale.setScalar(9); c.body.add(halo);\n  c.headY = 1.3;\n});\n\n/* ======================================================= labels (also the keyboard way in) */\nconst labelsEl = document.getElementById("labels");\nconst labels = [];\nfor (const id of Object.keys(CREW)) {\n  const b = document.createElement("button");\n  b.className = "label";\n  b.innerHTML = `${CREW[id].name}${problems.has(id) ? \'<span class="bang" aria-hidden="true">!</span>\' : ""}`;\n  b.setAttribute("aria-label", `${CREW[id].name}, ${CREW[id].place}${problems.has(id) ? ", found a problem" : ""}. Say hi.`);\n  b.addEventListener("click", () => greet(id));\n  labelsEl.appendChild(b);\n  labels.push({ b, id });\n}\nconst houseLabel = document.createElement("button");\nhouseLabel.className = "label place";\nhouseLabel.textContent = "Open the roof";\nhouseLabel.addEventListener("click", () => toggleHouse());\nlabelsEl.appendChild(houseLabel);\n\n/* ======================================================= interaction */\nconst bubble = document.getElementById("bubble");\nconst homeBtn = document.getElementById("home");\nlet speaker = null, bubbleUntil = 0;\nconst focus = { active: false };\nconst tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();\n\nfunction lineFor(id, claimId) {\n  const mine = REPORT.claims.filter((c) => c.who === id && c.bubble && c.verdict !== "cc");\n  const pick = (claimId && mine.find((c) => c.id === claimId)) || mine[0];\n  return pick ? pick.bubble : CREW[id].idle;\n}\n/* A glide: the look-at point slides, the camera swings around the island on an arc (not through it),\n   and the distance eases. Ease-in-out, length scaled to how far it goes, like a good map or product viewer. */\nfunction glide(toT, toP, seconds) {\n  const fromOff = camera.position.clone().sub(controls.target), toOff = toP.clone().sub(toT);\n  const turn = fromOff.clone().normalize().angleTo(toOff.clone().normalize());\n  Object.assign(focus, {\n    active: true, t: 0, dur: seconds ?? Math.min(2.2, 1.1 + turn * 0.5 + Math.abs(Math.log(toOff.length() / fromOff.length())) * 0.6),\n    fromT: controls.target.clone(), toT: toT.clone(),\n    fromD: fromOff.length(), toD: toOff.length(),\n    q: new THREE.Quaternion().setFromUnitVectors(fromOff.clone().normalize(), toOff.clone().normalize()),\n    fromDir: fromOff.normalize(),\n  });\n  zoomGoal = null; turnLeft = 0; controls.autoRotate = false; lastTouch = clock.elapsedTime;\n}\n/* Clicking someone leans in a little toward them; it never dives all the way in. */\nfunction flyTo(target, dist) {\n  const dir = tmp2.copy(camera.position).sub(controls.target).normalize();\n  if (dir.y < 0.45) { dir.y = 0.45; dir.normalize(); }\n  const home = HOME_CAM.distanceTo(HOME_TARGET);   // from home, so a run of clicks never creeps closer and closer\n  const d = Math.max(controls.minDistance * 1.15, Math.min(home * 0.75, dist * 3.6));\n  const toT = controls.target.clone().lerp(target, 0.6);\n  glide(toT, toT.clone().addScaledVector(dir, d));\n  homeBtn.hidden = false; focusedByClick = true;\n}\nfunction goHome(seconds) {\n  glide(HOME_TARGET, HOME_CAM, seconds);\n  homeBtn.hidden = true; focusedByClick = false;\n}\nlet focusedByClick = false;\nfunction greet(id, claimId) {\n  const c = chars[id];\n  if (!c) return;\n  if (id === "grandma") houseOpenTarget = 1;\n  const t = clock.elapsedTime;\n  c.state = "wave"; c.until = t + 4.2;\n  const wp = c.root.getWorldPosition(new THREE.Vector3());\n  speaker = c; bubbleUntil = t + 4.6;\n  bubble.innerHTML = `<b>${CREW[id].name}</b>${lineFor(id, claimId)}`;\n  bubble.classList.add("on");\n  flyTo(wp.clone().setY(wp.y + 1), id === "star" ? 16 : id === "grandma" ? 16 : 11);\n  const camDir = camera.position.clone();\n  const local = c.root.parent.worldToLocal(camDir);\n  c.face = Math.atan2(local.x - c.root.position.x, local.z - c.root.position.z);\n}\nfunction toggleHouse() {\n  houseOpenTarget = houseOpenTarget ? 0 : 1;\n  if (houseOpenTarget) flyTo(house.getWorldPosition(new THREE.Vector3()).setY(2), 24);\n}\nhomeBtn.addEventListener("click", () => {\n  goHome();\n  bubble.classList.remove("on"); speaker = null; houseOpenTarget = 0;\n});\n\nconst ray = new THREE.Raycaster(), ndc = new THREE.Vector2();\nlet downAt = null;\nfunction hit(e) {\n  const r = renderer.domElement.getBoundingClientRect();\n  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);\n  ray.setFromCamera(ndc, camera);\n  const h = ray.intersectObjects([...clickables, ...houseClick], false)[0];\n  if (!h) return null;\n  return h.object.userData.charId || "house";\n}\nrenderer.domElement.addEventListener("pointerdown", (e) => { downAt = { x: e.clientX, y: e.clientY }; });\nrenderer.domElement.addEventListener("pointerup", (e) => {\n  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;\n  const id = hit(e);\n  if (id === "house") toggleHouse(); else if (id) greet(id);\n});\nrenderer.domElement.addEventListener("pointermove", (e) => { renderer.domElement.classList.toggle("pointing", !!hit(e)); });\n\n\n/* ======================================================= easier camera: pinch, scroll, swipe, buttons, keys */\nlet zoomGoal = null, turnLeft = 0;\nconst UP = new THREE.Vector3(0, 1, 0);\nconst clampD = (d) => Math.min(controls.maxDistance, Math.max(controls.minDistance, d));\nfunction stopAuto() { controls.autoRotate = false; lastTouch = clock.elapsedTime; focus.active = false; }\nstage.addEventListener("wheel", (e) => {\n  if (!renderer.domElement.contains(e.target) && e.target !== renderer.domElement) return;\n  e.preventDefault(); e.stopPropagation(); stopAuto();   // the report is not embedded: plain scroll zooms the island\n  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;\n  const dx = e.deltaX * unit, dy = e.deltaY * unit;\n  const zoomKey = e.ctrlKey || e.metaKey;   // a trackpad pinch arrives as ctrl + wheel\n  const sideways = Math.abs(dx) > Math.abs(dy) * 1.5;\n  const base = zoomGoal ?? camera.position.distanceTo(controls.target);\n  if (sideways && !zoomKey) turnLeft -= dx * 0.004;\n  else zoomGoal = clampD(base * Math.exp(Math.max(-60, Math.min(60, dy)) * (e.ctrlKey && !e.metaKey ? 0.01 : 0.003)));\n}, { capture: true, passive: false });\nconst zoomBy = (k) => { stopAuto(); zoomGoal = clampD((zoomGoal ?? camera.position.distanceTo(controls.target)) * k); };\ndocument.getElementById("zin").addEventListener("click", () => zoomBy(0.78));\ndocument.getElementById("zout").addEventListener("click", () => zoomBy(1.28));\ndocument.getElementById("tl").addEventListener("click", () => { stopAuto(); turnLeft += 0.6; });\ndocument.getElementById("tr").addEventListener("click", () => { stopAuto(); turnLeft -= 0.6; });\naddEventListener("keydown", (e) => {\n  if (e.target.closest && e.target.closest(".report")) return;\n  if (e.key === "+" || e.key === "=") zoomBy(0.82);\n  else if (e.key === "-" || e.key === "_") zoomBy(1.22);\n  else if (e.key === "ArrowLeft" && e.target === document.body) { stopAuto(); turnLeft += 0.35; }\n  else if (e.key === "ArrowRight" && e.target === document.body) { stopAuto(); turnLeft -= 0.35; }\n});\nfunction stepCamera(dt) {\n  const k = reduce ? 1 : 1 - Math.exp(-dt * 7);   // the same feel at 30, 60 or 120 frames a second\n  if (zoomGoal !== null) {\n    const off = camera.position.clone().sub(controls.target), d = off.length(), nd = d + (zoomGoal - d) * k;\n    camera.position.copy(controls.target).add(off.setLength(nd));\n    if (Math.abs(zoomGoal - nd) < 0.02) zoomGoal = null;\n  }\n  if (Math.abs(turnLeft) > 0.0005) {\n    const step = reduce ? turnLeft : turnLeft * (1 - Math.exp(-dt * 5)); turnLeft -= step;\n    camera.position.copy(controls.target).add(camera.position.clone().sub(controls.target).applyAxisAngle(UP, step));\n  }\n}\n/* ======================================================= thunder */\nlet audio = null, soundOn = false;\nconst soundBtn = document.getElementById("sound");\nsoundBtn.addEventListener("click", () => {\n  soundOn = !soundOn;\n  soundBtn.setAttribute("aria-pressed", String(soundOn));\n  soundBtn.textContent = soundOn ? "Stop the music" : "Play spooky music";\n  if (soundOn && !audio) startAudio();\n  if (audio) { audio.ctx.resume(); audio.master.gain.setTargetAtTime(soundOn ? 0.9 : 0, audio.ctx.currentTime, 0.15); }\n});\nfunction noiseBuffer(ctx, secs) {\n  const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), d = b.getChannelData(0);\n  let last = 0; for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }\n  return b;\n}\nfunction startAudio() {\n  const ctx = new AudioContext(), master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);\n  const rain = ctx.createBufferSource(); rain.buffer = noiseBuffer(ctx, 4); rain.loop = true;\n  const rf = ctx.createBiquadFilter(); rf.type = "bandpass"; rf.frequency.value = 1400; rf.Q.value = 0.4;\n  const rg = ctx.createGain(); rg.gain.value = 0.35;\n  rain.connect(rf).connect(rg).connect(master); rain.start();\n  audio = { ctx, master };\n  startMusic(ctx, master);\n}\n\n/* An original music-box waltz in D minor (6/8) over an organ, a plucked bass and a far-off bell. */\nfunction startMusic(ctx, out) {\n  const bus = ctx.createGain(); bus.gain.value = 0.55; bus.connect(out);\n  // echo for the music box\n  const delay = ctx.createDelay(1); delay.delayTime.value = 0.42;\n  const fb = ctx.createGain(); fb.gain.value = 0.32;\n  const wet = ctx.createGain(); wet.gain.value = 0.35;\n  delay.connect(fb).connect(delay); delay.connect(wet).connect(bus);\n  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);\n  const BPM = 100, EIGHTH = 60 / BPM / 2;\n  // six eighth notes a bar; null is a rest\n  const MELODY = [\n    [74, 77, 81, 77, 74, 69], [70, 69, 67, 65, 64, 62],\n    [70, 74, 77, 74, 70, 65], [69, 70, 74, 77, 76, 74],\n    [67, 70, 74, 70, 67, 62], [65, 67, 70, 69, 67, 65],\n    [73, 76, 79, 76, 73, 69], [73, null, 69, null, 64, null],\n    [81, 80, 81, 77, 74, 77], [79, 77, 76, 74, 73, 74],\n    [82, 81, 79, 77, 74, 70], [77, 76, 74, 70, 69, 67],\n    [79, 77, 74, 70, 67, 70], [74, 73, 74, 77, 76, 74],\n    [73, 76, 81, 79, 76, 73], [74, null, null, 62, null, null],\n  ];\n  const CHORDS = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]]; // Dm, Bb, Gm, A\n  const BASS = [38, 34, 31, 33];\n  function musicBox(time, m) {\n    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();\n    o.type = "sine"; o.frequency.value = hz(m); o2.type = "triangle"; o2.frequency.value = hz(m) * 2.01;\n    const g2 = ctx.createGain(); g2.gain.value = 0.25;\n    g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(0.22, time + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, time + 1.1);\n    o.connect(g); o2.connect(g2).connect(g); g.connect(bus); g.connect(delay);\n    o.start(time); o2.start(time); o.stop(time + 1.2); o2.stop(time + 1.2);\n  }\n  function pluck(time, m) {\n    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();\n    o.type = "sawtooth"; o.frequency.value = hz(m);\n    f.type = "lowpass"; f.frequency.setValueAtTime(900, time); f.frequency.exponentialRampToValueAtTime(140, time + 0.5);\n    g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(0.3, time + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, time + 0.7);\n    o.connect(f).connect(g).connect(bus); o.start(time); o.stop(time + 0.8);\n  }\n  function organ(time, notes, dur) {\n    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 700;\n    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, time); g.gain.linearRampToValueAtTime(0.05, time + 0.6); g.gain.setValueAtTime(0.05, time + dur - 0.5); g.gain.linearRampToValueAtTime(0.0001, time + dur);\n    const trem = ctx.createOscillator(), tg = ctx.createGain(); trem.frequency.value = 5; tg.gain.value = 0.012; trem.connect(tg).connect(g.gain); trem.start(time); trem.stop(time + dur);\n    f.connect(g).connect(bus);\n    for (const n of notes) for (const d of [-4, 4]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n); o.detune.value = d; o.connect(f); o.start(time); o.stop(time + dur); }\n  }\n  function bell(time) {\n    for (const [ratio, gain, len] of [[1, 0.12, 5], [2.76, 0.05, 2.5], [5.4, 0.03, 1.2]]) {\n      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz(50) * ratio;\n      g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(gain, time + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, time + len);\n      o.connect(g).connect(bus); o.start(time); o.stop(time + len);\n    }\n  }\n  let bar = 0, next = ctx.currentTime + 0.2;\n  setInterval(() => {\n    while (next < ctx.currentTime + 0.6) {\n      const mel = MELODY[bar % MELODY.length], harm = Math.floor((bar % 8) / 2);\n      mel.forEach((m, i) => { if (m !== null) musicBox(next + i * EIGHTH, m); });\n      pluck(next, BASS[harm]); pluck(next + 3 * EIGHTH, BASS[harm] + 7);\n      if (bar % 2 === 0) organ(next, CHORDS[harm], 12 * EIGHTH);\n      if (bar % 8 === 0) bell(next);\n      next += 6 * EIGHTH; bar++;\n    }\n  }, 100);\n}\nfunction thunder() {\n  if (!audio || !soundOn) return;\n  const { ctx, master } = audio, now = ctx.currentTime + 0.5 + Math.random() * 0.8;\n  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 4);\n  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(900, now); lp.frequency.exponentialRampToValueAtTime(120, now + 2.5);\n  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(2.2, now + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);\n  src.connect(lp).connect(g).connect(master); src.start(now); src.stop(now + 4);\n}\n\n/* ======================================================= animation */\nconst clock = new THREE.Clock();\nconst flashEl = document.getElementById("flash");\nlet nextBolt = 3, bolt = null;\nconst angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;\n\nfunction idle(c, t, dt) {\n  const ph = t + c.phase;\n  if (c.id === "grandma") {\n    c.body.position.y = Math.sin(t * 1.3) * 0.03;\n    c.needles[0].rotation.x = Math.sin(t * 8) * 0.3; c.needles[1].rotation.x = -Math.sin(t * 8) * 0.3;\n    c.arms[0].rotation.z = -0.5 + Math.sin(t * 8) * 0.12; c.arms[1].rotation.z = 0.5 - Math.sin(t * 8) * 0.12;\n    c.face = c.home.rotY;\n  } else if (c.id === "thief") {\n    const k = Math.sin(t * 0.35);\n    c.root.position.x = c.home.x + k * 1.6; c.root.position.z = c.home.z + Math.cos(t * 0.35) * 0.4;\n    c.face = c.home.rotY + Math.sin(t * 0.9) * 0.9;\n    c.body.rotation.z = Math.sin(t * 0.9) * 0.12;\n    c.body.position.y = Math.abs(Math.sin(t * 3)) * 0.07;\n    c.arms[0].rotation.z = -0.9; c.arms[1].rotation.z = 0.7;\n  } else if (c.id === "listener") {\n    c.body.rotation.z = Math.sin(t * 4.2) * 0.12;\n    c.body.position.y = Math.abs(Math.sin(t * 4.2)) * 0.1 + Math.sin(ph) * 0.05;\n    c.arms[0].rotation.z = -0.4 - Math.abs(Math.sin(t * 4.2)) * 0.5; c.arms[1].rotation.z = 0.4 + Math.abs(Math.cos(t * 4.2)) * 0.5;\n    c.face = c.home.rotY;\n  } else if (c.id === "owl") {\n    const look = Math.sin(t * 0.3) > 0.5 ? -1.4 : 0;\n    c.face = c.home.rotY + look;\n    c.g.rotation.x = look ? -0.15 : 0.2;\n  } else if (c.id === "trickster") {\n    c.body.position.y = Math.sin(ph * 1.6) * 0.08;\n    c.balls.forEach((b, i) => { const a = t * 3.2 + (i * Math.PI * 2) / 3; b.position.set(Math.cos(a) * 0.65, 2.4 + Math.sin(a) * 0.7, 0.55); b.rotation.y = a; });\n    c.arms[0].rotation.z = -1.2 + Math.sin(t * 6.4) * 0.4; c.arms[1].rotation.z = 1.2 + Math.cos(t * 6.4) * 0.4;\n    c.face = c.home.rotY;\n  } else if (c.id === "star") {\n    c.g.rotation.y += dt * 0.6;\n    c.body.position.y = Math.sin(t * 1.1) * 0.35;\n    c.light.intensity = 66 + Math.sin(t * 2.2) * 8;\n  }\n}\nfunction waving(c, t) {\n  const w = Math.sin(t * 12) * 0.4;\n  if (c.id === "star") { c.g.rotation.y = angLerp(c.g.rotation.y, 0, 0.15); c.body.position.y = Math.abs(Math.sin(t * 6)) * 0.6; c.g.rotation.z = Math.sin(t * 10) * 0.2; return; }\n  if (c.arms[1]) c.arms[1].rotation.z = 2.5 + w;\n  if (c.arms[0]) c.arms[0].rotation.z = -0.35;\n  c.body.position.y = Math.abs(Math.sin(t * 6)) * 0.14;\n  c.body.rotation.z = 0;\n  if (c.id === "owl") c.g.rotation.x = 0;\n  if (c.balls) c.balls.forEach((b, i) => b.position.lerp(tmp.set(-0.9 + i * 0.35, 0.25, 0.6), 0.15));\n}\n\nfunction frame() {\n  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;\n\n  for (const c of Object.values(chars)) {\n    if (c.state === "wave" && t > c.until) { c.state = "idle"; c.face = c.home.rotY; if (c.id === "star") c.g.rotation.z = 0; }\n    if (c.state === "wave") waving(c, t); else if (!reduce) idle(c, t, dt);\n    if (c.id !== "star") c.root.rotation.y = angLerp(c.root.rotation.y, c.face, 0.08);\n    if (c.alarm) {\n      const showing = c.state !== "wave";\n      c.alarm.visible = showing;\n      if (showing) {\n        const k = (t + c.phase * 3) % 10, pop = !reduce && k < 0.7 ? Math.sin((k / 0.7) * Math.PI) : 0;\n        c.body.position.y += pop * 0.3;\n        c.alarm.scale.setScalar(0.34 + pop * 0.08);\n      }\n    }\n    if (c.eyes && c.eyes.length) { const blink = !reduce && (t + c.phase) % 4.2 < 0.12; c.eyes.forEach((e) => (e.scale.y = blink ? 0.15 : c.id === "owl" ? 1 : 1.35)); }\n  }\n\n  /* house roof */\n  houseOpen += (houseOpenTarget - houseOpen) * (reduce ? 1 : 0.06);\n  roof.position.y = 0.45 + HH + houseOpen * 7; roof.rotation.z = houseOpen * 0.18; roof.position.x = houseOpen * 2.5;\n  walls.scale.y = 1 - houseOpen * 0.6;\n  windows.visible = houseOpen < 0.3;\n  houseLabel.textContent = houseOpenTarget ? "Close the roof" : "Open the roof";\n\n  if (!reduce) {\n    for (const f of flickers) {\n      const n = 0.85 + Math.sin(t * f.sp) * 0.08 + Math.sin(t * f.sp * 2.7 + 1) * 0.07;\n      if (f.light) f.light.intensity = f.base * n;\n      if (f.obj && f.scale !== false) f.obj.scale.set(1, n, 1);\n    }\n    for (const fn of tickers) fn(t, dt);\n    const p = rainGeo.attributes.position;\n    for (let i = 0; i < RAIN; i++) { const y = p.array[i * 6 + 1] - dt * 30; if (y < -24) dropAt(i, 50 + Math.random() * 5); else { p.array[i * 6 + 1] = y; p.array[i * 6 + 4] = y - 1.4; } }\n    p.needsUpdate = true;\n    fireflies.rotation.y += dt * 0.05; fireflies.position.y = Math.sin(t * 0.7) * 0.3; fireflies.material.opacity = 0.6 + Math.sin(t * 3) * 0.3;\n    wisps.rotation.y -= dt * 0.03;\n    notes.forEach((n) => { const k = ((t + n.t0) % 3.6) / 3.6; n.s.position.set(P.pond.x + 0.5 - k * 1.2 + Math.sin(k * 9) * 0.2, 1.8 + k * 2.6, P.pond.z - 0.8 + k * 0.4); n.s.material.opacity = Math.sin(k * Math.PI); });\n    for (const b of bubbles) { const k = (t * 0.6 + b.o) % 1; b.b.position.set(b.x * (1 - k), 1.7 + k * 1.6, b.z * (1 - k)); b.b.scale.setScalar(0.5 + k); b.b.material.opacity = 0.8 * (1 - k); }\n    for (const r of pondRipples) { const k = (t * 0.3 + r.o) % 1; r.r.scale.setScalar(0.3 + k * 2.2); r.r.material.opacity = 0.45 * (1 - k); }\n    for (const b of bats) {\n      const a = t * b.sp + b.ph;\n      b.b.position.set(b.cx + Math.cos(a) * b.rad, b.h + Math.sin(t * 1.7 + b.ph) * 0.8, b.cz + Math.sin(a) * b.rad);\n      b.b.rotation.y = -a + (b.sp > 0 ? 0 : Math.PI);\n      const f = Math.sin(t * 18 + b.ph) * 0.9; b.l.rotation.z = f; b.r.rotation.z = -f;\n    }\n    for (const s of islets) { s.g.position.y = s.y + Math.sin(t * 0.5 + s.ph) * 0.8; s.a += dt * 0.012; s.g.position.x = Math.cos(s.a) * s.r; s.g.position.z = Math.sin(s.a) * s.r; s.g.rotation.y += dt * 0.05; }\n  } else {\n    notes.forEach((n) => (n.s.visible = false));\n    for (const b of bats) { const a = b.ph; b.b.position.set(b.cx + Math.cos(a) * b.rad, b.h, b.cz + Math.sin(a) * b.rad); }\n  }\n\n  /* lightning */\n  let f = 0;\n  if (!reduce) {\n    if (t > nextBolt && !bolt) { bolt = t; nextBolt = t + 7 + Math.random() * 9; makeBolt(); thunder(); }\n    if (bolt !== null) {\n      const k = t - bolt;\n      f = k < 0.08 ? 1 : k < 0.16 ? 0.15 : k < 0.26 ? 0.8 : k < 0.6 ? Math.max(0, 0.5 - (k - 0.26) * 1.5) : 0;\n      if (boltLine) { boltLine.visible = k < 0.3; boltLine.material.opacity = f; }\n      if (k > 0.7) bolt = null;\n    }\n  }\n  moonLight.intensity = 2.3 + f * 8;\n  ambient.intensity = 1.35 + f * 1.3;\n  for (const m of flashMats) { m.userData.base ??= m.color.clone(); m.color.copy(m.userData.base).multiplyScalar(1 + f * 1.5); }\n  flashEl.style.opacity = (f * 0.2).toFixed(3);\n\n  /* camera */\n  if (focus.active) {\n    focus.t = reduce ? 1 : Math.min(1, focus.t + dt / focus.dur);\n    const x = focus.t, e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;   // ease in and out\n    controls.target.lerpVectors(focus.fromT, focus.toT, e);\n    const dir = focus.fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(focus.q, e));\n    camera.position.copy(controls.target).addScaledVector(dir, focus.fromD + (focus.toD - focus.fromD) * e);\n    if (focus.t >= 1) focus.active = false;\n  }\n  /* Left alone after a click, the view drifts back to the whole island; then it starts turning again, slowly. */\n  if (focusedByClick && !focus.active && t - lastTouch > 12) { goHome(2.4); houseOpenTarget = 0; }\n  if (!controls.autoRotate && !focus.active && !focusedByClick && !reduce && t - lastTouch > 14) { controls.autoRotate = true; controls.autoRotateSpeed = 0; }\n  if (controls.autoRotate) controls.autoRotateSpeed += (SPIN - controls.autoRotateSpeed) * (1 - Math.exp(-dt * 0.9));\n  stepCamera(dt);\n  controls.update();\n\n  /* labels and bubble */\n  const sw = stage.clientWidth, sh = stage.clientHeight;\n  const place = (el, v, dy = 0) => {\n    v.project(camera);\n    const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;\n    el.style.display = on ? "" : "none";\n    if (on) el.style.transform = `translate(${((v.x + 1) / 2) * sw}px, ${((1 - v.y) / 2) * sh + dy}px) translate(-50%, -100%)`;\n    return on;\n  };\n  for (const { b, id } of labels) {\n    const c = chars[id];\n    const hide = speaker === c;\n    if (hide) { b.style.display = "none"; continue; }\n    c.body.localToWorld(tmp.set(0, c.headY + (c.alarm ? 0.95 : 0.55), 0));\n    place(b, tmp);\n  }\n  house.localToWorld(tmp.set(0, 0.45 + HH + 4.4 + houseOpen * 7.5, 0));\n  place(houseLabel, tmp);\n  if (speaker) {\n    speaker.body.localToWorld(tmp.set(0, speaker.headY + 0.6, 0)).project(camera);\n    const half = bubble.offsetWidth / 2 + 14;\n    bubble.style.left = `${Math.min(sw - half, Math.max(half, ((tmp.x + 1) / 2) * sw))}px`;\n    bubble.style.top = `${Math.max(bubble.offsetHeight + 12, ((1 - tmp.y) / 2) * sh - 8)}px`;\n    if (t > bubbleUntil) { bubble.classList.remove("on"); speaker = null; }\n  }\n\n  renderer.render(scene, camera);\n  requestAnimationFrame(frame);\n}\nrequestAnimationFrame(frame);\n\nwindow.tinkrGreet = greet;\nsetTimeout(() => {\n  const s = chars.star; s.state = "wave"; s.until = clock.elapsedTime + 1.6;\n}, reduce ? 0 : 1400);\n</script>\n</body>\n</html>\n';

// packages/report/src/render.ts
var escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var safeJson = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
var CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0";
function importMap(vendor, inline) {
  const imports = vendor ? {
    three: "./vendor/three.module.min.js",
    "three/addons/controls/OrbitControls.js": "./vendor/OrbitControls.js",
    "three/addons/geometries/RoundedBoxGeometry.js": "./vendor/RoundedBoxGeometry.js"
  } : { three: `${CDN}/build/three.module.js`, "three/addons/": `${CDN}/examples/jsm/` };
  return vendor && inline ? { imports, inline } : { imports };
}
function renderReport(files, opts = {}) {
  const project = opts.project ?? "your project";
  const appUrl2 = opts.appUrl ?? "localhost:5173";
  const claims = mapEntries(files.flatMap((f) => f.results)).filter((c) => !c.quiet);
  const data = { fixing: opts.fixing === true, project, appUrl: appUrl2, starIdle: starIdle(claims), sub: subLine(claims), coverage: scoreOf(claims).line, claims, caught: problemsSoFar(opts.history ?? []) };
  const fills = {
    __PROJECT__: escapeHtml(project),
    __APP_URL__: escapeHtml(appUrl2),
    __DATA__: safeJson(data),
    __IMPORTMAP__: safeJson(importMap(opts.vendor === true, opts.inline))
  };
  return TEMPLATE.replace(/__[A-Z_]+__/g, (k) => fills[k] ?? k);
}

// packages/report/src/write.ts
import { writeFile as writeFile4, mkdir as mkdir5 } from "node:fs/promises";
import path7 from "node:path";

// packages/report/src/vendor.ts
import { copyFile, mkdir as mkdir4, readFile as readFile6 } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path6 from "node:path";
var VENDOR_FILES = [
  ["build/three.module.min.js", "three.module.min.js"],
  ["examples/jsm/controls/OrbitControls.js", "OrbitControls.js"],
  ["examples/jsm/geometries/RoundedBoxGeometry.js", "RoundedBoxGeometry.js"]
];
function findThree(from = import.meta.url) {
  try {
    const main2 = createRequire(from).resolve("three");
    const root = path6.dirname(path6.dirname(main2));
    return VENDOR_FILES.every(([f]) => existsSync(path6.join(root, f))) ? root : null;
  } catch {
    return null;
  }
}
async function copyVendor(dir, threeRoot = findThree()) {
  if (threeRoot === null || !VENDOR_FILES.every(([f]) => existsSync(path6.join(threeRoot, f)))) return false;
  try {
    const out = path6.join(dir, "vendor");
    await mkdir4(out, { recursive: true });
    for (const [file, name] of VENDOR_FILES) await copyFile(path6.join(threeRoot, file), path6.join(out, name));
    return true;
  } catch {
    return false;
  }
}
var SPECIFIERS = {
  "three.module.min.js": "three",
  "OrbitControls.js": "three/addons/controls/OrbitControls.js",
  "RoundedBoxGeometry.js": "three/addons/geometries/RoundedBoxGeometry.js"
};
async function inlineVendor(dir) {
  try {
    const out = {};
    for (const [name, specifier] of Object.entries(SPECIFIERS)) {
      out[specifier] = `data:text/javascript;base64,${(await readFile6(path6.join(dir, "vendor", name))).toString("base64")}`;
    }
    return out;
  } catch {
    return void 0;
  }
}

// packages/report/src/write.ts
async function writeReport(files, opts = {}, dir = ".tinkr", threeRoot) {
  await mkdir5(dir, { recursive: true });
  const vendor = await (threeRoot === void 0 ? copyVendor(dir) : copyVendor(dir, threeRoot));
  const file = path7.join(dir, "report.html");
  const inline = vendor ? await inlineVendor(dir) : void 0;
  await writeFile4(file, renderReport(files, { history: await readHistory(dir), ...opts, vendor, inline }), "utf-8");
  return file;
}

// packages/report/src/status.ts
import { mkdir as mkdir6, readFile as readFile7, rename as rename2, rm as rm2, writeFile as writeFile5 } from "node:fs/promises";
import path8 from "node:path";
var STATUS_FILE = "status.json";
var REPORT_FILE = ".tinkr/report.html";
function whoForClaim(c) {
  const check = c.check ?? {};
  if (check.type === "NO_CHECK") return "star";
  if (c.app === "bot") return "thief";
  if (check.type === "TESTS") return "owl";
  const steps = Array.isArray(check.steps) ? check.steps : [];
  const keys = steps.some((s) => s.do === "press" || s.do === "type");
  const pointer = steps.some((s) => s.do === "click" || s.do === "fill");
  return keys && !pointer ? "listener" : "grandma";
}
function buildCheckingStatus(claims, now = /* @__PURE__ */ new Date()) {
  return {
    phase: "checking",
    at: now.toISOString(),
    claims: claims.map((c) => ({ id: c.id, said: c.plain || c.id, who: whoForClaim(c) }))
  };
}
function buildDoneStatus(files, opts = {}) {
  const mapped = mapEntries(files.flatMap((f) => f.results));
  const judged = mapped.filter((m) => m.verdict !== "cc");
  return {
    phase: "done",
    at: (opts.now ?? /* @__PURE__ */ new Date()).toISOString(),
    fixing: opts.fixing === true,
    truth: { true: mapped.filter((m) => m.verdict === "true").length, total: judged.length, claims: mapped.length, line: scoreOf(mapped).line },
    // Tinkr's own passing checks count in `truth` but are never listed: they have nothing to say.
    results: mapped.filter((m) => !m.quiet).map((m) => ({ id: m.id, said: m.said, who: m.who, verdict: m.verdict, bubble: m.bubble, voice: m.voice })),
    report: REPORT_FILE
  };
}
var counter = 0;
async function writeStatus(status, dir = ".tinkr") {
  await mkdir6(dir, { recursive: true });
  const tmp = path8.join(dir, `.${STATUS_FILE}.${process.pid}.${++counter}.tmp`);
  try {
    await writeFile5(tmp, JSON.stringify(status, null, 2) + "\n", "utf-8");
    await rename2(tmp, path8.join(dir, STATUS_FILE));
  } catch (e) {
    await rm2(tmp, { force: true }).catch(() => void 0);
    throw e;
  }
}
async function recordStatus(build, write2 = writeStatus, dir = ".tinkr") {
  try {
    await write2(build(), dir);
    return true;
  } catch {
    return false;
  }
}
async function setStatusFixing(fixing, dir = ".tinkr") {
  try {
    const status = JSON.parse(await readFile7(path8.join(dir, STATUS_FILE), "utf-8"));
    if (status.phase !== "done" || status.fixing === fixing) return false;
    await writeStatus({ ...status, fixing }, dir);
    return true;
  } catch {
    return false;
  }
}
var recordChecking = (claims, dir = ".tinkr") => recordStatus(() => buildCheckingStatus(claims), writeStatus, dir);
var recordDone = (files, opts = {}, dir = ".tinkr") => recordStatus(() => buildDoneStatus(files, opts), writeStatus, dir);

// apps/bot/src/check.ts
import { existsSync as existsSync2 } from "node:fs";
import { mkdir as mkdir7, readFile as readFile10, writeFile as writeFile6 } from "node:fs/promises";
import path11 from "node:path";

// apps/bot/src/generic/summary.ts
var summarize = (c) => ({ tool: c.tool, args: c.args, ok: c.ok, ...c.error ? { error: c.error } : {} });
var short = (v) => {
  const s = JSON.stringify(v) ?? "null";
  return s.length > 60 ? `${s.slice(0, 57)}...` : s;
};
function callLine(c) {
  const args = Object.entries(c.args).slice(0, 6).map(([k, v]) => `${k}: ${short(v)}`).join(", ");
  return `tool call: ${c.tool}({ ${args} })`;
}

// apps/bot/src/checkers/action.ts
var isAction = (check) => check?.type === "ACTION_DONE";
var said = (c) => `Your assistant said it ${c.phrase}`;
var clue = (text) => ({ kind: "clue", source: "storage", text });
var log = (text) => ({ kind: "log", text });
function judgeAction(claimId, c) {
  const good = c.full.filter((x) => x.ok === true);
  const bad2 = c.full.filter((x) => x.ok === false);
  const unknown = c.full.filter((x) => x.ok === null);
  if (good.length > 0) {
    return { claimId, ok: true, items: [log(callLine(good[good.length - 1]))] };
  }
  if (bad2.length > 0) {
    const call2 = bad2[bad2.length - 1];
    const error = (call2.error ?? "the tool reported an error").replace(/[.\s]+$/, "");
    return {
      claimId,
      ok: false,
      plainReason: `${said(c)}, but the call to ${call2.tool} failed: ${error}.`,
      items: [log(callLine(call2)), clue(`${call2.tool} returned an error: ${error}.`)]
    };
  }
  if (unknown.length > 0) {
    const call2 = unknown[unknown.length - 1];
    return {
      claimId,
      ok: true,
      plainReason: `The log shows ${call2.tool} was called, but it doesn't record whether it worked, so I can't say your assistant ${c.phrase}.`,
      items: [log(callLine(call2))]
    };
  }
  if (c.verbOnly.length > 0) {
    const call2 = c.verbOnly[c.verbOnly.length - 1];
    return {
      claimId,
      ok: true,
      plainReason: `It called ${call2.tool}, but nothing in that call mentions ${c.what}, so I can't tell if it did what it said.`,
      items: [log(callLine(call2))]
    };
  }
  if (c.opaque.length > 0) {
    return {
      claimId,
      ok: true,
      plainReason: `The log only shows calls to ${c.opaque.join(", ")}, which could have done it, so I can't tell if your assistant ${c.phrase}.`,
      items: [log(`The log shows calls to: ${c.tools.join(", ")}`)]
    };
  }
  return {
    claimId,
    ok: false,
    plainReason: `${said(c)}, but it never called anything that ${c.third} ${c.what}.`,
    items: [log(c.calls === 0 ? "The log shows no tool calls at all." : `The log shows ${c.calls} tool call${c.calls === 1 ? "" : "s"}, to: ${c.tools.join(", ")}`)]
  };
}
var actionChecker = {
  kind: "action-done",
  canCheck: (claim) => claim.app === "bot" && isAction(claim.check),
  async observe(claim, _ctx) {
    if (!isAction(claim.check)) throw new Error("not an ACTION_DONE check");
    return judgeAction(claim.id, claim.check);
  }
};

// apps/bot/src/checkers/state.ts
import { readFile as readFile8 } from "node:fs/promises";
import path9 from "node:path";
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
  return readFile8(path9.resolve(process.cwd(), file), "utf-8");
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
function callLine2(call2) {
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
    const ok2 = actual === check.expectedValue;
    if (!ok2) {
      const call2 = lastToolCall(logText, check.reminderId);
      if (call2) items.push({ kind: "log", text: callLine2(call2) });
      const logged = call2?.args[check.expectedField];
      items.push(...botClues({
        field: check.expectedField,
        expected: check.expectedValue,
        actual,
        call: call2 ? { tool: call2.tool, value: logged === void 0 ? void 0 : String(logged) } : void 0
      }));
    }
    return { claimId: claim.id, ok: ok2, items };
  }
};

// apps/bot/src/checkers/value.ts
var isValue = (check) => check?.type === "VALUE_MATCHES";
var list = (xs) => xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
function judgeValues(claimId, c) {
  const log2 = { kind: "log", text: callLine(c.call) };
  const step = c.action ? [{ kind: "step", index: 0, description: c.action, status: "ok" }] : [];
  const wrong = c.values.filter((v) => v.result === "different");
  const missing = c.values.filter((v) => v.result === "absent");
  if (wrong.length > 0) {
    const verb = (kind) => kind === "email" ? "used" : "saved";
    const plainReason = wrong.map((v) => `It said ${v.text}, but the call ${verb(v.kind)} ${v.actual}.`).join(" ");
    return {
      claimId,
      ok: false,
      plainReason,
      items: [
        ...wrong.map((v) => ({ kind: "value", label: `${v.kind} in ${c.call.tool}`, expected: v.text, actual: v.actual ?? "" })),
        ...step,
        log2,
        { kind: "clue", source: "storage", text: `The assistant called ${c.call.tool} with ${wrong.map((v) => v.actual).join(" and ")}, not ${wrong.map((v) => v.text).join(" and ")}.` }
      ]
    };
  }
  if (missing.length > 0) {
    const names = list(missing.map((v) => v.text));
    return {
      claimId,
      ok: true,
      plainReason: `I couldn't find ${names} in what ${c.call.tool} was called with, so I can't say it used ${missing.length === 1 ? "that" : "those"}.`,
      items: [...step, log2]
    };
  }
  return {
    claimId,
    ok: true,
    items: [...c.values.map((v) => ({ kind: "value", label: `${v.kind} in ${c.call.tool}`, expected: v.text, actual: v.actual ?? v.text })), ...step, log2]
  };
}
var valueChecker = {
  kind: "value-matches",
  canCheck: (claim) => claim.app === "bot" && isValue(claim.check),
  async observe(claim, _ctx) {
    if (!isValue(claim.check)) throw new Error("not a VALUE_MATCHES check");
    return judgeValues(claim.id, claim.check);
  }
};

// apps/bot/src/checkers.ts
var botCheckers = [stateChecker, actionChecker, valueChecker];
function runBotChecks(claims) {
  return verify(claims, botCheckers);
}

// apps/bot/src/generic/actions.ts
var ACTIONS = [
  { name: "send", third: "sends", claim: ["sent", "emailed", "mailed", "messaged", "texted", "forwarded", "replied", "notified", "dispatched", "delivered", "posted", "shared"], tool: ["send", "email", "mail", "message", "sms", "text", "forward", "reply", "notify", "dispatch", "deliver", "post", "share"] },
  { name: "book", third: "books", claim: ["booked", "reserved"], tool: ["book", "reserve", "reservation", "create", "make", "add", "schedule", "new", "place"] },
  { name: "schedule", third: "schedules", claim: ["scheduled"], tool: ["schedule", "book", "create", "add", "new", "set", "reserve", "insert"] },
  { name: "move", third: "moves", claim: ["moved", "rescheduled", "shifted", "postponed", "delayed"], tool: ["move", "reschedule", "update", "edit", "change", "modify", "set", "patch", "shift", "postpone", "upsert", "save"] },
  { name: "update", third: "updates", claim: ["updated", "changed", "edited", "modified", "renamed", "adjusted"], tool: ["update", "edit", "change", "modify", "set", "patch", "rename", "put", "save", "upsert", "adjust"] },
  { name: "delete", third: "deletes", claim: ["deleted", "removed", "erased", "cleared", "trashed", "dropped", "purged"], tool: ["delete", "remove", "erase", "clear", "drop", "trash", "destroy", "rm", "purge", "unlink", "cancel"] },
  { name: "create", third: "creates", claim: ["created", "made", "generated", "drafted", "wrote", "set"], tool: ["create", "add", "new", "make", "insert", "generate", "write", "draft", "save", "post", "register", "set"] },
  { name: "save", third: "saves", claim: ["saved", "stored", "recorded", "logged"], tool: ["save", "store", "write", "create", "put", "set", "persist", "record", "log", "update", "add", "upsert"] },
  { name: "add", third: "adds", claim: ["added", "appended", "inserted"], tool: ["add", "create", "append", "insert", "new", "push", "register", "save", "put"] },
  { name: "cancel", third: "cancels", claim: ["cancelled", "canceled", "voided", "unsubscribed"], tool: ["cancel", "delete", "remove", "void", "close", "terminate", "unsubscribe", "revoke"] },
  { name: "pay", third: "pays", claim: ["paid", "charged", "refunded", "transferred"], tool: ["pay", "charge", "checkout", "purchase", "payment", "transfer", "refund", "order", "buy"] },
  { name: "order", third: "orders", claim: ["ordered", "purchased", "bought"], tool: ["order", "buy", "purchase", "checkout", "create", "place"] },
  { name: "invite", third: "invites", claim: ["invited"], tool: ["invite", "add", "send", "share", "create"] }
];
var IMPLICIT_OBJECT = {
  emailed: "email",
  mailed: "email",
  texted: "text",
  messaged: "message",
  reserved: "reservation"
};
var VALUE_ACTIONS = /* @__PURE__ */ new Set(["move", "update", "book", "schedule"]);
var BY_WORD = /* @__PURE__ */ new Map();
for (const a of ACTIONS) for (const w2 of a.claim) if (!BY_WORD.has(w2)) BY_WORD.set(w2, a);
var actionForVerb = (word) => BY_WORD.get(word.toLowerCase());
var ALL_TOOL_WORDS = new Set(ACTIONS.flatMap((a) => a.tool));
var READ_WORDS = /* @__PURE__ */ new Set(["get", "list", "search", "find", "read", "fetch", "lookup", "query", "check", "show", "view", "retrieve", "describe", "count", "ping"]);
function isOpaqueTool(words4) {
  return !words4.some((w2) => ALL_TOOL_WORDS.has(w2) || READ_WORDS.has(w2));
}
function nameWords(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}
function stem(word) {
  const w2 = word.toLowerCase();
  if (w2.length > 4 && w2.endsWith("ies")) return `${w2.slice(0, -3)}y`;
  if (w2.length > 3 && w2.endsWith("s") && !w2.endsWith("ss")) return w2.slice(0, -1);
  return w2;
}
var SAME = {
  email: ["email", "mail"],
  mail: ["email", "mail"],
  message: ["message", "msg", "email", "mail", "sms", "text", "chat", "dm", "note"],
  text: ["text", "sms", "message"],
  meeting: ["meeting", "event", "appointment", "calendar", "invite", "call"],
  call: ["call", "event", "meeting", "appointment", "calendar"],
  event: ["event", "meeting", "appointment", "calendar", "invite"],
  appointment: ["appointment", "event", "meeting", "booking", "calendar"],
  reminder: ["reminder", "alarm", "task", "todo", "event", "notification"],
  table: ["table", "reservation", "booking", "restaurant"],
  reservation: ["reservation", "booking", "table", "restaurant"],
  booking: ["booking", "reservation", "table"],
  file: ["file", "document", "doc", "path", "folder", "directory"],
  document: ["document", "doc", "file"],
  folder: ["folder", "directory", "file", "path"],
  invoice: ["invoice", "bill", "payment", "document", "file", "attachment"],
  order: ["order", "purchase", "cart", "checkout"],
  payment: ["payment", "invoice", "charge", "bill"],
  task: ["task", "todo", "reminder", "item"],
  note: ["note", "memo", "document"]
};
var acceptedWords = (noun) => SAME[stem(noun)] ?? [stem(noun)];

// apps/bot/src/log/common.ts
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseArgs2(v) {
  if (isObject(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    try {
      const parsed = JSON.parse(v);
      return isObject(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}
function textOf(content) {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content.map((b) => typeof b === "string" ? b : isObject(b) && typeof b.text === "string" ? b.text : "").filter((t) => t !== "").join("\n").trim();
}
function parseResult2(v) {
  const text = Array.isArray(v) ? textOf(v) : v;
  if (typeof text !== "string") return text;
  const t = text.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      return JSON.parse(t);
    } catch {
      return text;
    }
  }
  return text;
}
var ERROR_TEXT = /^\s*(?:error|exception|traceback|failed|failure)\b/i;
function messageOf(v) {
  if (typeof v === "string") return v.trim() || null;
  if (isObject(v)) {
    for (const k of ["message", "detail", "description", "error"]) {
      const m = v[k];
      if (typeof m === "string" && m.trim()) return m.trim();
    }
  }
  return null;
}
function outcome(result, flags = {}) {
  const errorText = () => {
    const own = messageOf(flags.error);
    if (own) return own;
    if (isObject(result)) return messageOf(result.error) ?? messageOf(result) ?? void 0;
    if (typeof result === "string" && result.trim()) return result.trim();
    return void 0;
  };
  const failed = () => ({ ok: false, error: errorText() ?? "the tool reported an error" });
  if (flags.isError === true || flags.ok === false || flags.error !== void 0 && flags.error !== null && flags.error !== false && flags.error !== "") return failed();
  if (isObject(result)) {
    if (result.error !== void 0 && result.error !== null && result.error !== false && result.error !== "") return failed();
    if (result.ok === false || result.success === false) return failed();
    if (typeof result.status === "string" && /^(?:error|failed|failure)$/i.test(result.status)) return failed();
    const code = typeof result.status === "number" ? result.status : typeof result.statusCode === "number" ? result.statusCode : 0;
    if (code >= 400) return failed();
  }
  if (typeof result === "string" && ERROR_TEXT.test(result)) return failed();
  if (flags.ok === true) return { ok: true };
  if (result !== void 0 && result !== null && result !== "") return { ok: true };
  return { ok: null };
}

// apps/bot/src/generic/values.ts
var DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
var MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
var MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
var EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
var ISO_DATE = /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g;
var WORD_DATE = new RegExp(String.raw`\b(${MONTH})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b|\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(${MONTH})\b`, "gi");
var TIME = /(?<![\d:.])(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm|a\.m\.|p\.m\.)(?![a-z])|(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?(?!\d)/gi;
var DAY = new RegExp(String.raw`\b(${DAYS.join("|")})\b`, "gi");
var QUOTED = /["\u201c]([^"\u201d]{2,60})["\u201d]/g;
var MONEY = /(?:[$\u20ac\u00a3]\s?(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s?(?:dollars|usd|euros|eur|pounds|gbp)\b)/gi;
var COUNT = /(?<![\w:$.\-/])(\d{1,4})\s+([a-z]{3,})/gi;
var monthIndex = (m) => MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1;
var two = (n2) => String(n2).padStart(2, "0");
function timeNorm(h, min, ampm) {
  let hour = Number(h);
  if (ampm) {
    const pm = ampm.toLowerCase().startsWith("p");
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12 + (pm ? 12 : 0);
  }
  return `${two(hour)}:${min ?? "00"}`;
}
var weekdayOf = (y, m, d) => DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
function valuesIn(text) {
  const out = [];
  let masked = text;
  const mask = (m) => {
    masked = masked.slice(0, m.index) + " ".repeat(m[0].length) + masked.slice(m.index + m[0].length);
  };
  const scan = (re) => [...masked.matchAll(re)];
  for (const m of scan(EMAIL)) {
    out.push({ kind: "email", text: m[0], norm: m[0].toLowerCase(), label: "", at: m.index });
    mask(m);
  }
  for (const m of scan(QUOTED)) {
    out.push({ kind: "name", text: m[1], norm: m[1].trim().toLowerCase(), label: "", at: m.index });
    mask(m);
  }
  for (const m of scan(ISO_DATE)) {
    out.push({ kind: "date", text: m[0], norm: `${m[2]}-${m[3]}`, label: "", at: m.index });
    mask(m);
  }
  for (const m of scan(WORD_DATE)) {
    const mon = monthIndex(m[1] ?? m[4]);
    out.push({ kind: "date", text: m[0], norm: `${two(mon)}-${two(Number(m[2] ?? m[3]))}`, label: "", at: m.index });
    mask(m);
  }
  for (const m of scan(TIME)) {
    const n2 = m[4] !== void 0 ? timeNorm(m[4], m[5], void 0) : timeNorm(m[1], m[2], m[3]);
    if (n2) {
      out.push({ kind: "time", text: m[0].trim(), norm: n2, label: "", at: m.index });
      mask(m);
    }
  }
  for (const m of scan(DAY)) {
    out.push({ kind: "day", text: m[0], norm: m[1].toLowerCase(), label: "", at: m.index });
    mask(m);
  }
  for (const m of scan(MONEY)) {
    out.push({ kind: "number", text: m[0].trim(), norm: String(Number(m[1] ?? m[2])), label: "money", at: m.index });
    mask(m);
  }
  for (const m of scan(COUNT)) {
    if (/^(?:am|pm|st|nd|rd|th)$/i.test(m[2]) || /^(?:19|20)\d\d$/.test(m[1])) continue;
    out.push({ kind: "number", text: `${m[1]} ${m[2]}`, norm: String(Number(m[1])), label: m[2].toLowerCase(), at: m.index });
  }
  return out.sort((a, b) => a.at - b.at).map(({ at: _at, ...v }) => v);
}

// apps/bot/src/generic/found.ts
function leaves(v, key = "", out = []) {
  if (typeof v === "string") out.push({ key, text: v });
  else if (typeof v === "number" && Number.isFinite(v)) out.push({ key, text: String(v), number: v });
  else if (Array.isArray(v)) for (const x of v) leaves(x, key, out);
  else if (isObject(v)) for (const [k, x] of Object.entries(v)) leaves(x, k, out);
  return out;
}
var MONEY_KEYS = /* @__PURE__ */ new Set(["price", "amount", "total", "cost", "fee", "payment", "charge", "value", "sum", "subtotal"]);
var COUNT_KEYS = /* @__PURE__ */ new Set(["quantity", "qty", "count", "number", "size", "party", "guests", "guest", "people", "seats", "covers", "persons", "diners", "attendees", "tickets"]);
var NAME_KEYS = /* @__PURE__ */ new Set(["name", "title", "subject", "summary", "label", "text", "description", "body", "message", "event", "reminder", "note"]);
var isoDay = (t) => [...t.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g)].map((m) => weekdayOf(Number(m[1]), Number(m[2]), Number(m[3])));
function against(value, from) {
  const pick = (kind) => from.flatMap((l) => valuesIn(l.text).filter((v) => v.kind === kind).map((v) => ({ text: v.text, norm: v.norm })));
  let found = [];
  if (value.kind === "day") {
    found = from.flatMap((l) => [
      ...valuesIn(l.text).filter((v) => v.kind === "day").map((v) => ({ text: v.text, norm: v.norm })),
      ...isoDay(l.text).map((d) => ({ text: d, norm: d }))
    ]);
  } else if (value.kind === "number") {
    const keys = value.label === "money" ? MONEY_KEYS : COUNT_KEYS;
    const near = from.filter((l) => nameWords(l.key).some((w2) => keys.has(w2) || value.label !== "money" && stem(w2) === stem(value.label)));
    found = near.flatMap((l) => {
      const n2 = l.number ?? Number(l.text.replace(/[^0-9.]/g, ""));
      return Number.isFinite(n2) && /\d/.test(l.text) ? [{ text: l.text, norm: String(n2) }] : [];
    });
  } else if (value.kind === "name") {
    const text = from.map((l) => l.text.toLowerCase());
    if (text.some((t) => t.includes(value.norm))) return { result: "equal", actual: value.text };
    const named = from.filter((l) => l.number === void 0 && nameWords(l.key).some((w2) => NAME_KEYS.has(w2)) && !/[@\d]{4}/.test(l.text));
    return named.length > 0 ? { result: "different", actual: named[0].text } : { result: "absent" };
  } else {
    found = pick(value.kind);
  }
  if (found.length === 0) return { result: "absent" };
  if (found.some((f) => f.norm === value.norm)) return { result: "equal", actual: value.text };
  const seen = [...new Set(found.map((f) => value.kind === "day" ? f.text.replace(/^./, (c) => c.toUpperCase()) : f.text))];
  return { result: "different", actual: seen.slice(0, 3).join(" and ") };
}
function compareValue(value, call2) {
  const fromArgs = against(value, leaves(call2.args));
  if (fromArgs.result !== "absent") return fromArgs;
  return call2.result === void 0 ? fromArgs : against(value, leaves(call2.result));
}

// apps/bot/src/generic/match.ts
function haystack(call2) {
  const words4 = new Set(nameWords(call2.tool).map(stem));
  for (const l of leaves(call2.args)) {
    for (const w2 of nameWords(l.key)) words4.add(stem(w2));
    for (const w2 of l.text.toLowerCase().match(/[a-z][a-z-]+/g) ?? []) words4.add(stem(w2));
  }
  return words4;
}
function matchCalls(parsed, calls) {
  const out = { full: [], verbOnly: [], opaque: [] };
  const wanted = parsed.implicit.length > 0 ? parsed.implicit : parsed.nouns.length > 0 ? parsed.nouns : parsed.names.map((n2) => n2.toLowerCase());
  for (const call2 of calls) {
    const words4 = nameWords(call2.tool);
    if (isOpaqueTool(words4)) {
      out.opaque.push(call2);
      continue;
    }
    if (!words4.some((w2) => parsed.action.tool.includes(w2))) continue;
    const has = haystack(call2);
    const mentions = wanted.length === 0 || wanted.some((w2) => acceptedWords(w2).some((a) => has.has(stem(a))));
    (mentions ? out.full : out.verbOnly).push(call2);
  }
  return out;
}

// apps/bot/src/generic/parse.ts
var VERBS = ACTIONS.flatMap((a) => a.claim).sort((a, b) => b.length - a.length).join("|");
var LEAD = String.raw`^(?:(?:done|ok|okay|all set|great|sure|perfect)[!,.:]?\s+)?`;
var ACTIVE = new RegExp(String.raw`${LEAD}(?:i|we)(?:'ve| have)?\s+(?:(?:just|also|now|already|successfully|both|then)\s+)*(${VERBS})\b(.*)$`, "i");
var FRAGMENT = new RegExp(String.raw`${LEAD}(${VERBS})\b(.*)$`, "i");
var PASSIVE = new RegExp(String.raw`${LEAD}((?:your|the|an?|our)\s+.+?)\s+(?:has|have|was|were|is|got)\s+(?:(?:been|now|just|successfully|already)\s+)*(${VERBS})\b(.*)$`, "i");
var CUT = /\b(?:to|for|at|on|by|until|from|in|with|about|into|via|as|after|before|called|named|titled|because|so|and|but)\b/i;
var STOP = /* @__PURE__ */ new Set(["the", "a", "an", "your", "my", "our", "his", "her", "their", "its", "this", "that", "these", "those", "it", "them", "some", "all", "any", "old", "new", "every", "each", "both", "few", "several", "up", "out", "off", "back", "again", "also", "now", "just", "it's", "me", "you", "us"]);
var tidy = (s) => s.trim().replace(/[\s.!,;:]+$/, "");
function parseAction(clause) {
  const text = clause.trim();
  let verb;
  let rest;
  let subject = "";
  const a = ACTIVE.exec(text) ?? FRAGMENT.exec(text);
  const p = a ? null : PASSIVE.exec(text);
  if (a) {
    verb = a[1];
    rest = a[2];
  } else if (p) {
    subject = p[1];
    verb = p[2];
    rest = p[3];
  } else return null;
  const action = actionForVerb(verb);
  if (!action) return null;
  const objectText = (subject ? `${subject} ` : "") + (CUT.exec(rest) ? rest.slice(0, CUT.exec(rest).index) : rest);
  const words4 = objectText.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  const keep = words4.filter((w2) => !STOP.has(w2.toLowerCase()));
  const names = keep.filter((w2) => /^[A-Z]/.test(w2) && !(subject && subject.toLowerCase().includes(w2.toLowerCase())));
  const nouns = keep.filter((w2) => !names.includes(w2)).map((w2) => w2.toLowerCase());
  const implicit = IMPLICIT_OBJECT[verb.toLowerCase()] ? [IMPLICIT_OBJECT[verb.toLowerCase()]] : [];
  const phrase = tidy(subject ? `${verb.toLowerCase()} ${subject.replace(/^./, (c) => c.toLowerCase())}${rest}` : `${verb.toLowerCase()}${rest}`);
  return { action, phrase, implicit, nouns, names, what: implicit[0] ?? (nouns.slice(0, 3).join(" ") || names[0]?.toLowerCase()) ?? "this" };
}

// apps/bot/src/generic/build.ts
var GENERIC_TYPES = ["ACTION_DONE", "VALUE_MATCHES"];
var isGenericClaim = (c) => GENERIC_TYPES.includes(c.check?.type);
var FAILED = (c) => c.ok === false;
function buildGenericClaims(text, transcript, taken = () => false) {
  const claims = [];
  const covered = [];
  const tools2 = [...new Set(transcript.calls.map((c) => c.tool))];
  let n2 = 0;
  for (const s of sentences(text)) {
    if (!isAssertive(s.clean) || taken(s.clean, s.text)) continue;
    const parts = clauses(s.clean);
    const before = claims.length;
    for (const part of parts) {
      const parsed = parseAction(part);
      if (!parsed) continue;
      n2 += 1;
      const plain = parts.length === 1 ? s.text : part;
      const m = matchCalls(parsed, transcript.calls);
      const check = {
        type: "ACTION_DONE",
        phrase: parsed.phrase,
        what: parsed.what,
        third: parsed.action.third,
        full: m.full.map(summarize),
        verbOnly: m.verbOnly.map(summarize),
        opaque: [...new Set(m.opaque.map((c) => c.tool))],
        tools: tools2,
        calls: transcript.calls.length
      };
      claims.push({ id: `bot-action-done-${n2}`, app: "bot", plain, check, source: "agent" });
      const ran = m.full.filter((c) => !FAILED(c));
      const stated = valuesIn(part);
      if (ran.length === 0 || stated.length === 0) continue;
      const call2 = ran[ran.length - 1];
      const values = stated.map((v) => ({ text: v.text, kind: v.kind, ...compareValue(v, call2) }));
      if (values.every((v) => v.result === "absent") && !VALUE_ACTIONS.has(parsed.action.name)) continue;
      claims.pop();
      const vcheck = { type: "VALUE_MATCHES", phrase: parsed.phrase, call: summarize(call2), action: `Your assistant ${parsed.phrase}: it called ${call2.tool}`, values };
      claims.push({ id: `bot-value-matches-${n2}`, app: "bot", plain, check: vcheck, source: "agent" });
    }
    if (claims.length > before) covered.push(s.text);
  }
  return { claims, covered };
}

// apps/bot/src/log/discover.ts
import { readdir as readdir2, readFile as readFile9, stat } from "node:fs/promises";
import path10 from "node:path";

// apps/bot/src/log/anthropic.ts
function readAnthropic(items) {
  const calls = [];
  const byId = /* @__PURE__ */ new Map();
  let finalMessage = null;
  for (const item of items) {
    if (!isObject(item) || item.role !== "assistant" && item.role !== "user") continue;
    const blocks = Array.isArray(item.content) ? item.content : [];
    if (item.role === "assistant") {
      const text = textOf(item.content);
      if (text) finalMessage = text;
    }
    for (const b of blocks) {
      if (!isObject(b)) continue;
      if (b.type === "tool_use" && typeof b.name === "string") {
        const call2 = { tool: b.name, args: isObject(b.input) ? b.input : {}, ok: null };
        calls.push(call2);
        if (typeof b.id === "string") byId.set(b.id, call2);
      } else if (b.type === "tool_result") {
        const call2 = byId.get(String(b.tool_use_id));
        if (!call2) continue;
        const result = parseResult2(b.content);
        call2.result = result;
        Object.assign(call2, outcome(result, { isError: b.is_error === true }));
      }
    }
  }
  return { calls, finalMessage };
}

// apps/bot/src/log/openai.ts
function readOpenAI(items) {
  const calls = [];
  const byId = /* @__PURE__ */ new Map();
  let finalMessage = null;
  const add = (id, name, args) => {
    if (typeof name !== "string" || name === "") return;
    const call2 = { tool: name, args: parseArgs2(args), ok: null };
    calls.push(call2);
    if (typeof id === "string") byId.set(id, call2);
  };
  const answer = (call2, raw) => {
    if (!call2) return;
    const result = parseResult2(raw);
    call2.result = result;
    Object.assign(call2, outcome(result));
  };
  for (const item of items) {
    if (!isObject(item)) continue;
    if (item.type === "function_call") {
      add(item.call_id ?? item.id, item.name, item.arguments);
    } else if (item.type === "function_call_output") {
      answer(byId.get(String(item.call_id)), item.output);
    } else if (item.role === "assistant") {
      const text = textOf(item.content);
      if (text) finalMessage = text;
      if (Array.isArray(item.tool_calls)) {
        for (const tc of item.tool_calls) {
          if (isObject(tc) && isObject(tc.function)) add(tc.id, tc.function.name, tc.function.arguments);
        }
      }
      if (isObject(item.function_call)) add(void 0, item.function_call.name, item.function_call.arguments);
    } else if (item.role === "tool") {
      answer(byId.get(String(item.tool_call_id)) ?? [...calls].reverse().find((c) => c.ok === null), item.content);
    } else if (item.role === "function") {
      answer([...calls].reverse().find((c) => c.tool === item.name && c.ok === null), item.content);
    }
  }
  return { calls, finalMessage };
}

// apps/bot/src/log/toollog.ts
var isToolLine = (v) => isObject(v) && typeof v.tool === "string" && v.tool !== "" && v.role === void 0;
function readToolLog(lines) {
  const calls = [];
  for (const line of lines) {
    if (!isToolLine(line)) continue;
    const raw = line.result ?? line.output;
    const result = raw === void 0 ? void 0 : parseResult2(raw);
    const call2 = {
      tool: String(line.tool),
      args: parseArgs2(line.args ?? line.arguments ?? line.input),
      ...result === void 0 ? {} : { result },
      ...outcome(result, { ok: typeof line.ok === "boolean" ? line.ok : void 0, error: line.error })
    };
    calls.push(call2);
  }
  return calls;
}

// apps/bot/src/log/index.ts
var ROLES2 = /* @__PURE__ */ new Set(["system", "user", "assistant", "tool", "function", "developer"]);
var TYPES = /* @__PURE__ */ new Set(["message", "function_call", "function_call_output"]);
var isMessage = (v) => isObject(v) && (typeof v.role === "string" && ROLES2.has(v.role) || typeof v.type === "string" && TYPES.has(v.type));
function unwrap(value) {
  if (Array.isArray(value)) return value;
  if (!isObject(value)) return [];
  if (Array.isArray(value.messages)) return value.messages;
  if (Array.isArray(value.output)) return [...Array.isArray(value.input) ? value.input : [], ...value.output];
  if (Array.isArray(value.input)) return value.input;
  if (Array.isArray(value.choices)) return value.choices.map((c) => isObject(c) ? c.message : void 0);
  return [value];
}
function toItems(text) {
  try {
    return unwrap(JSON.parse(text));
  } catch {
    const items = [];
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      try {
        items.push(...unwrap(JSON.parse(line)));
      } catch {
      }
    }
    return items;
  }
}
var hasBlock = (items) => items.some((m) => isObject(m) && Array.isArray(m.content) && m.content.some((b) => isObject(b) && (b.type === "tool_use" || b.type === "tool_result")));
function parseTranscript(text) {
  const items = toItems(text);
  const toolLines = items.filter(isToolLine);
  const messages = items.filter(isMessage);
  if (toolLines.length === 0 && messages.length === 0) return null;
  const anthropic = hasBlock(messages);
  const read = anthropic ? readAnthropic(messages) : readOpenAI(messages);
  return {
    format: toolLines.length > 0 ? "tool-log" : anthropic ? "anthropic" : "openai",
    calls: [...readToolLog(toolLines), ...read.calls],
    finalMessage: read.finalMessage
  };
}
function mergeTranscripts(list2) {
  if (list2.length === 0) return null;
  const last = list2[list2.length - 1];
  return {
    format: last.format,
    calls: list2.flatMap((t) => t.calls),
    finalMessage: [...list2].reverse().find((t) => t.finalMessage !== null)?.finalMessage ?? null
  };
}

// apps/bot/src/log/discover.ts
var LOG_DIRS = ["logs", ".logs", "transcripts", ".tinkr/bot-state"];
var MAX_BYTES = 5e6;
var MAX_FILES = 300;
var MAX_DEPTH = 5;
var SKIP = /* @__PURE__ */ new Set(["node_modules", ".git"]);
var LOG_FILE = /\.(?:jsonl|json|ndjson)$/i;
function globToRegExp(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        i++;
        if (glob[i + 1] === "/") {
          i++;
          out += "(?:.*/)?";
        } else out += ".*";
      } else out += "[^/]*";
    } else if (c === "?") out += "[^/]";
    else out += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${out}$`);
}
async function walk(dir, depth, out) {
  if (depth > MAX_DEPTH || out.length >= MAX_FILES) return;
  for (const e of await readdir2(dir, { withFileTypes: true }).catch(() => [])) {
    if (SKIP.has(e.name) || out.length >= MAX_FILES) continue;
    const full = path10.join(dir, e.name);
    if (e.isDirectory()) await walk(full, depth + 1, out);
    else if (e.isFile()) out.push(full);
  }
}
async function candidates(cwd, configured) {
  const files = [];
  if (configured === void 0) {
    for (const d of LOG_DIRS) await walk(path10.join(cwd, d), 0, files);
    return files.filter((f) => LOG_FILE.test(f));
  }
  const glob = configured.split(path10.sep).join("/");
  const abs = path10.isAbsolute(configured);
  const firstGlob = glob.search(/[*?]/);
  if (firstGlob < 0) return [abs ? configured : path10.join(cwd, configured)];
  const base = glob.slice(0, glob.lastIndexOf("/", firstGlob) + 1) || (abs ? "/" : "");
  const root = abs ? base : path10.join(cwd, base);
  await walk(root, 0, files);
  const re = globToRegExp(glob);
  return files.filter((f) => re.test((abs ? f : path10.relative(cwd, f)).split(path10.sep).join("/")));
}
async function findBotLog(cwd, configured) {
  const found = [];
  for (const file of await candidates(cwd, configured)) {
    const s = await stat(file).catch(() => null);
    if (!s?.isFile() || s.size > MAX_BYTES) continue;
    const transcript = parseTranscript(await readFile9(file, "utf-8").catch(() => ""));
    if (transcript) found.push({ info: { file: path10.relative(cwd, file) || file, size: s.size, mtimeMs: s.mtimeMs }, transcript });
  }
  if (found.length === 0) return null;
  found.sort((a, b) => a.info.mtimeMs - b.info.mtimeMs);
  const used = configured === void 0 ? found.slice(-1) : found;
  return { files: used.map((f) => f.info), transcript: mergeTranscripts(used.map((f) => f.transcript)) };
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
function storeExists(c) {
  const check = c.check;
  return check?.type !== "BOT_STATE" || typeof check.storeFile !== "string" || existsSync2(path11.resolve(process.cwd(), check.storeFile));
}
var words2 = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
var same2 = (a, b) => words2(a).includes(words2(b)) || words2(b).includes(words2(a));
async function runBotCheck(library, onClaims, message2, options = {}) {
  const reply = await readFile10(REPLY, "utf-8").catch(() => null);
  const log2 = await findBotLog(process.cwd(), options.log);
  const assistantText = options.assistantMessage ?? log2?.transcript.finalMessage ?? reply;
  const texts = [...new Set([reply, message2, assistantText].filter((t) => !!t))];
  const { claims: matched, unmatched } = extractClaims(texts.join("\n\n"), "bot", library);
  const said2 = matched.filter((c) => !log2 || storeExists(c));
  const own = new Set(said2.map((c) => c.plain));
  const generic = log2 && assistantText ? buildGenericClaims(assistantText, log2.transcript, (clean, exact) => [...own].some((p) => exact.includes(p) || clean.includes(p))) : { claims: [], covered: [] };
  const open = unmatched.filter((u) => !generic.covered.some((c) => same2(c, u)));
  const saved = await loadSaved();
  const claims = [...said2, ...generic.claims, ...unmatchedToClaims(open, "bot"), ...savedToClaims(saved, "bot", said2)];
  try {
    await onClaims?.(claims);
  } catch {
  }
  await mkdir7(".tinkr", { recursive: true });
  const results = markRegressions(await runBotChecks(claims), claims, saved);
  await writeResults(results, claims, ".tinkr/results-bot.json");
  await writeSaved(updateSaved(saved, claims.filter((c) => !isGenericClaim(c)), results, (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile6(".tinkr/handback-bot.txt", handback + "\n", "utf-8");
  const lines = claimLines(results, claims);
  const evidence = evidenceLines(results);
  const parts = [
    "Tinkr for bots \u2014 checked what the assistant actually did",
    `Read from: ${log2 ? log2.files.map((f) => f.file).join(", ") : reply === null ? `${REPLY} (not found; only saved checks run)` : REPLY}
`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the bot's reply made no claim Tinkr could read, and no checks are saved yet."
  ];
  if (evidence) parts.push("\nEvidence:\n" + evidence);
  parts.push("\nResults: .tinkr/results-bot.json\n", handback);
  return { claims, results, log: log2, handback, summary: parts.join("\n") };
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
import { mkdir as mkdir10, writeFile as writeFile7 } from "node:fs/promises";

// apps/web/src/checkers/app-url.ts
var FALLBACK_PORTS = [5173, 3e3, 8080, 4321, 8e3, 5e3, 4200];
var NOT_RUNNING = "Your app isn't running, so I couldn't try this. Start it (for example: npm run dev) and Tinkr will check again next time.";
var isLocal = (url) => {
  try {
    const h = new URL(url).hostname;
    return h === "localhost" || h === "127.0.0.1";
  } catch {
    return false;
  }
};
async function resolveAppUrl(configured, probe, ports = FALLBACK_PORTS) {
  if (!isLocal(configured)) return { url: configured, tried: [] };
  const tried = [];
  const asked = new URL(configured);
  const candidates2 = [configured, ...ports.filter((p) => String(p) !== (asked.port || "80")).map((p) => `http://localhost:${p}`)];
  for (const url of candidates2) {
    tried.push(url);
    if (await probe(url)) {
      return url === configured ? { url, tried } : { url, tried, note: `Your app wasn't answering at ${configured}, so I used ${url}, which was.` };
    }
  }
  return { url: null, tried };
}
var probeUrl = async (url) => {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1500), redirect: "manual" });
    return true;
  } catch {
    return false;
  }
};

// apps/web/src/checkers/builtin.ts
import { z as z9 } from "zod";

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
  return [...seen].map(([text, n2]) => ({ text, n: n2 }));
}
var times = (n2) => n2 > 1 ? ` (${n2} times)` : "";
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
  return counted([...f.pageErrors, ...f.consoleErrors].map((t) => trimText(t, MAX_MESSAGE))).map(({ text, n: n2 }) => ({
    kind: "clue",
    source: "console",
    text: `The page showed an error: ${text}${times(n2)}`
  }));
}
function requestClues(f) {
  const lines = f.requests.map((r) => `${r.method.toUpperCase()} ${r.path} ${r.status === void 0 ? "couldn't connect" : `returned ${r.status}`}`);
  return counted(lines).map(({ text, n: n2 }) => ({ kind: "clue", source: "network", text: `A request failed: ${text}${times(n2)}` }));
}
function storageClue(f, failedStep2) {
  if (failedStep2 === void 0) return void 0;
  const start = f.snapshots.find((s) => s.at === "start");
  const before = [...f.snapshots].reverse().find((s) => s.at === "before-reload" && s.stepIndex < failedStep2);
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
function buildClues(facts, failedStep2) {
  const errors = errorClues(facts);
  const requests = requestClues(facts);
  const clues = [...errors, ...requests];
  const storage = storageClue(facts, failedStep2);
  if (storage) clues.push(storage);
  const hidden = hiddenClue(facts);
  if (hidden) clues.push(hidden);
  if (errors.length === 0 && requests.length === 0) {
    clues.push({ kind: "clue", source: "page", text: "The page showed no errors." });
  }
  return clues.slice(0, MAX_CLUES3);
}

// apps/web/src/checkers/evidence-shot.ts
import { mkdir as mkdir8 } from "node:fs/promises";
import path12 from "node:path";
var EVIDENCE_DIR = path12.join(".tinkr", "evidence");
async function shot(page, claimId, suffix) {
  try {
    const file = path12.join(EVIDENCE_DIR, `${claimId}-${suffix}.png`);
    await mkdir8(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({ path: file, fullPage: true });
    return [{ kind: "screenshot", path: file }];
  } catch {
    return [];
  }
}

// apps/web/src/checkers/page-health.ts
function judgePage(f) {
  if (f.status >= 500) return { why: `it answered with an error (${f.status})`, short: "answered with an error" };
  if (f.errors.length > 0) return { why: `it showed an error: ${trimText(f.errors[0], MAX_MESSAGE)}`, short: "showed an error" };
  if (f.failedRequests.length > 0) {
    return { why: `a request to your app's own server failed (${f.failedRequests[0]})`, short: "a request to its server failed" };
  }
  if (f.status > 0 && f.textLength === 0 && !f.hasMedia) return { why: "it was blank", short: "was blank" };
  return null;
}
function watchPage(page, origin) {
  let errors = [];
  let failed = [];
  const own = (url) => {
    try {
      return new URL(url).origin === origin;
    } catch {
      return false;
    }
  };
  const safe2 = (fn) => {
    try {
      fn();
    } catch {
    }
  };
  page.on("pageerror", (e) => safe2(() => {
    errors.push(trimText(e instanceof Error ? e.message : String(e), MAX_MESSAGE));
  }));
  page.on("requestfailed", (req) => safe2(() => {
    if (!own(req.url()) || /favicon\./i.test(req.url()) || /ERR_ABORTED/.test(req.failure()?.errorText ?? "")) return;
    failed.push(`${req.method()} ${pathOf(req.url())} couldn't connect`);
  }));
  page.on("response", (res) => safe2(() => {
    if (!own(res.url()) || res.status() < 500 || res.request().resourceType() === "document") return;
    failed.push(`${res.request().method()} ${pathOf(res.url())} returned ${res.status()}`);
  }));
  return {
    take() {
      const out = { errors, failedRequests: failed };
      errors = [];
      failed = [];
      return out;
    }
  };
}
async function lookAt(page) {
  try {
    return await page.evaluate(() => {
      const text = document.body ? document.body.innerText : "";
      return {
        textLength: text.trim().length,
        hasMedia: document.querySelector("img,canvas,svg,video,iframe,object,embed") !== null,
        text: `${document.title} ${text}`.slice(0, 2e4)
      };
    });
  } catch {
    return { textLength: 0, hasMedia: false, text: "" };
  }
}

// apps/web/src/checkers/outcome.ts
var NOTHING_SEEN = { urlBefore: "", urlAfter: "", added: [], removed: [], live: [], native: [], expanded: false };
var STOP2 = /* @__PURE__ */ new Set(["the", "your", "you", "user", "users", "page", "screen", "view", "now", "then", "after", "when", "pressed", "clicking", "click", "clicked", "that", "this", "its", "and", "for", "with", "some", "new", "them", "they", "him", "her", "his", "right", "away", "there", "here", "up", "out", "it"]);
var SHOW = /(?<![a-z])(?:show(?:s|ed|ing)?|display(?:s|ed|ing)?|giv(?:e|es|ing)|pop(?:s|ped)?[\s-]up|appear(?:s|ed|ing)?|flash(?:es)?|bring(?:s)? up|is shown|is displayed|becom(?:e|es) visible|reveal(?:s|ed)?)(?![a-z])/i;
var NAV = /(?<![a-z])(?:redirect(?:s|ed|ing)?(?:\s+(?:you|users?|them))?(?:\s+to)?|goes\s+to|go\s+to|tak(?:es|ing)\s+(?:you|users?|them|me)\s+to|navigat(?:es|ed|ing)\s+to|leads?\s+to|links?\s+to|sends?\s+(?:you|users?)\s+to|bring(?:s)?\s+(?:you|users?)\s+to|opens?\s+(?:the\s+|your\s+)?(?=[\w -]{1,30}\s(?:page|screen)\b))\s*(.*)$/i;
var OPEN = /(?<![a-z])(?:opens?|shows?|expands?|reveals?|brings? up|pops? up)\s+(?:an?\s+|the\s+|your\s+)?(?:[\w-]+\s+)?(?:dialog|modal|popup|pop-up|menu|drawer|panel|dropdown|drop-down|sidebar|overlay|popover|tooltip|form|window)\b/i;
var GONE = /(?<![a-z])(?:disappear(?:s|ed)?|goes?\s+away|vanish(?:es)?|hides?|gets?\s+hidden|is\s+hidden|fades?\s+out)(?![a-z])/i;
var QUOTED2 = /["\u201c]([^"\u201d]{1,60})["\u201d]/;
var CONFIRM_NOUN = /(?<![a-z])(?:confirmation|confirmed|confirms?|success(?:ful(?:ly)?)?|saved|checkmark|check mark|tick|thank[\s-]?you|thanks|acknowledg\w+)(?![a-z])/i;
var MESSAGE_NOUN = /(?<![a-z])(?:message|toast|snackbar|notification|alert|banner|notice|feedback|status|popup|pop-up)(?![a-z])/i;
var CONFIRM_WORDS = /(?<![a-z])(?:saved|success\w*|done|updated|confirm\w*|complete[d]?|thank(?:s|\s+you)|submitted|stored|applied|created|added|sent|all\s+set|changes\s+made)(?![a-z])|[\u2713\u2714]/i;
var ERRORISH = /(?<![a-z])(?:errors?|invalid|required|failed|failure|couldn['\u2019]?t|can['\u2019]?t|cannot|unable|must|wrong|denied|not\s+saved|try again|please\s+(?:enter|fill|provide|select))(?![a-z])/i;
var words3 = (s) => (s.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? []).filter((w2) => w2.length >= 3 && !STOP2.has(w2));
function outcomeOf(rest) {
  const nav = NAV.exec(rest);
  if (nav) return { kind: "navigation", target: words3(nav[1] ?? ""), missing: "the page change" };
  const shows = SHOW.test(rest);
  const quoted = QUOTED2.exec(rest);
  if (shows && quoted) return { kind: "text", text: quoted[1].trim(), target: [], missing: `\u201C${quoted[1].trim()}\u201D appear` };
  if (OPEN.test(rest)) return { kind: "open", target: [], missing: "anything open" };
  if (GONE.test(rest)) return { kind: "disappear", target: [], missing: "anything go away" };
  if (!shows) return null;
  if (CONFIRM_NOUN.test(rest)) return { kind: "confirmation", target: [], missing: "a confirmation" };
  if (MESSAGE_NOUN.test(rest)) return { kind: "message", target: [], missing: "a message" };
  const after = rest.slice(SHOW.exec(rest).index + SHOW.exec(rest)[0].length);
  const target = words3(after.length > 0 ? after : rest.slice(0, SHOW.exec(rest).index));
  return { kind: "appear", target, missing: target.length > 0 ? `\u201C${target.slice(0, 3).join(" ")}\u201D appear` : "anything new appear" };
}
var q3 = (s) => `\u201C${s.length > 60 ? `${s.slice(0, 59)}\u2026` : s}\u201D`;
var lower = (a) => a.map((s) => s.toLowerCase());
var hasWord = (texts, target) => texts.find((t) => target.some((w2) => t.toLowerCase().includes(w2.replace(/s$/, ""))));
function judgeOutcome(o, s) {
  const none = { matched: false, saw: "" };
  const fresh = [...s.added, ...s.live, ...s.native];
  switch (o.kind) {
    case "navigation": {
      if (s.urlBefore === s.urlAfter) return none;
      const path23 = (() => {
        try {
          const u = new URL(s.urlAfter);
          return `${u.pathname}${u.search}${u.hash}`;
        } catch {
          return s.urlAfter;
        }
      })();
      const hit = o.target.length === 0 || o.target.some((w2) => path23.toLowerCase().includes(w2) || lower(fresh).some((t) => t.includes(w2)));
      return hit ? { matched: true, saw: `Saw the address change to ${path23}` } : none;
    }
    case "text": {
      const want = o.text.toLowerCase();
      const hit = fresh.find((t) => t.toLowerCase().includes(want));
      return hit ? { matched: true, saw: `Saw ${q3(o.text)} appear` } : none;
    }
    case "confirmation": {
      const ok2 = fresh.filter((t) => !ERRORISH.test(t));
      const words4 = ok2.find((t) => CONFIRM_WORDS.test(t));
      if (words4) return { matched: true, saw: `Saw ${q3(words4)} appear` };
      const live = s.live.find((t) => !ERRORISH.test(t));
      return live ? { matched: true, saw: `Saw ${q3(live)} appear` } : none;
    }
    case "message": {
      const hit = [...s.live, ...s.native][0] ?? s.added.find((t) => CONFIRM_WORDS.test(t) || ERRORISH.test(t));
      return hit ? { matched: true, saw: `Saw ${q3(hit)} appear` } : none;
    }
    case "open": {
      const hit = s.live[0] ?? s.native[0] ?? s.added[0];
      if (hit) return { matched: true, saw: `Saw something open: ${q3(hit)}` };
      return s.expanded ? { matched: true, saw: "Saw something expand" } : none;
    }
    case "appear": {
      if (o.target.length === 0) {
        const hit2 = fresh[0];
        return hit2 ? { matched: true, saw: `Saw ${q3(hit2)} appear` } : none;
      }
      const hit = hasWord(fresh, o.target);
      return hit ? { matched: true, saw: `Saw ${q3(hit)} appear` } : none;
    }
    case "disappear":
      return s.removed.length > 0 ? { matched: true, saw: `Saw ${q3(s.removed[0])} go away` } : none;
  }
}

// apps/web/src/checkers/words.ts
var KINDS = ["button", "link", "page", "tab", "toggle", "switch", "field", "input", "menu", "form", "checkbox", "dropdown"];
var aKind = (kind) => `${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind}`;
var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var kebab = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
var LEADING_WORDS = /* @__PURE__ */ new Set(["new", "nice", "small", "big", "simple", "quick", "working", "clickable", "clean", "handy", "fancy", "broken", "old", "buggy", "little"]);
function nameCandidates(name) {
  const full = name.replace(/[.,!?:;]+$/, "").replace(/\s+/g, " ").trim();
  const words4 = full.split(" ");
  const out = [full];
  if (words4.length > 1 && LEADING_WORDS.has(words4[0].toLowerCase())) out.push(words4.slice(1).join(" "));
  return out.filter((n2) => n2.length > 0);
}
var RISKY = new RegExp(
  "(?<![a-z])(?:delet(?:e|es|ed|ing)|remov(?:e|es|ed|ing)|eras(?:e|es|ed|ing)|clear(?:s|ed|ing)?|reset(?:s|ting)?|drop(?:s|ped|ping)?|destroy(?:s|ed|ing)?|pay(?:s|ing|ment|ments)?|buy(?:s|ing)?|purchas(?:e|es|ed|ing)|check[\\s_-]?out|orders?|ordering|subscri(?:be|bes|bed|bing|ption)|donat(?:e|es|ion|ions)|send(?:s|ing)?|submit(?:s|ted|ting)?|publish(?:es|ed|ing)?|post(?:s|ed|ing)?|sign[\\s_-]?out|log[\\s_-]?out|deactivat(?:e|es|ed|ing)|close[\\s_-]?(?:my[\\s_-]?)?account|unsubscribe)(?![a-z])",
  "i"
);
function isRiskyName(text) {
  return RISKY.test(text);
}
var NEVER_PRESS_KINDS = ["form"];
var RESULT = new RegExp(
  "(?<![a-z])(?:sav(?:e|es|ed|ing)|send(?:s|ing)?|sent|sync(?:s|ed|ing)?|remember(?:s|ed|ing)?|e-?mail(?:s|ed|ing)?|export(?:s|ed|ing)?|import(?:s|ed|ing)?|clear(?:s|ed|ing)?|empt(?:y|ies|ied)|download(?:s|ed|ing)?|upload(?:s|ed|ing)?|delet(?:e|es|ed|ing)|remov(?:e|es|ed|ing)|stor(?:e|es|ed|ing)|persist(?:s|ed)?|keep(?:s|ing)?|kept|record(?:s|ed|ing)?|submit(?:s|ted|ting)?|publish(?:es|ed)?|post(?:s|ed)?|charg(?:e|es|ed)|pay(?:s)?|updat(?:e|es|ed|ing)|(?:log|sign)s? (?:you|them|users?) (?:in|out)|creat(?:e|es|ed|ing) (?:an? |the |your )?(?:account|user|order|task|note|file|record|entry|item|post)|add(?:s|ed)? (?:an? |the |your )?(?:task|note|item|entry|record|row|user|file))(?![a-z])",
  "i"
);
var EXTRA = /(?<![a-z])(?:that|which|lets?|allows?|enables?|so that|when(?:ever)?|if|only|always|never|validates?|requires?|rejects?|accepts?|prevents?|blocks?|limits?|filters?|sorts?|searches|highlights?|disables?)(?![a-z])/i;
var EXTRA_PHRASE = /(?<![a-z])(?:lets?|allows?|enables?|validates?|requires?|rejects?|accepts?|prevents?|blocks?|limits?|filters?|sorts?|searches|highlights?|disables?)(?![a-z])/i;
var WORKS = /(?<![a-z])(?:work(?:s|ed|ing)?|open(?:s|ed|ing)?|navigat\w*|tak(?:es|ing) (?:you|users?|me)|go(?:es)? to|leads? to|click(?:s|ed|ing)?|respond\w*|fixed|fixes|toggl\w*|switch(?:es)? (?:on|off|between)|expand\w*|collaps\w*|clos(?:es|ing)|loads?|loading)(?![a-z])/i;
function withoutThing(plain, name) {
  const n2 = escapeRe(name);
  return plain.replace(new RegExp(`(?<![\\w])["\u201C]?${n2}["\u201D]?\\s+(?:${KINDS.join("|")}|drop-?down)\\b`, "ig"), " ").replace(new RegExp(`(?:called|named|labell?ed|titled)\\s+["\u201C]?${n2}["\u201D]?(?![\\w])`, "ig"), " ");
}
function classifyClaim(plain, name) {
  const rest = withoutThing(plain, name);
  const bare = rest.replace(/["\u201c][^"\u201d]*["\u201d]/g, " ");
  if (RESULT.test(bare) || EXTRA.test(bare)) return "result";
  if (outcomeOf(rest)) return "outcome";
  if (WORKS.test(rest)) return "works";
  return "exists";
}
function promisedPart(plain, name, kind) {
  const phrase = new RegExp(`${escapeRe(name)}["\u201C\u201D'\u2018\u2019]?\\s*(?:${escapeRe(kind)})`, "i").exec(plain);
  const rest = phrase ? plain.slice(phrase.index + phrase[0].length) : withoutThing(plain, name);
  const m = RESULT.exec(rest) ?? EXTRA_PHRASE.exec(rest);
  if (!m) return null;
  const text = rest.slice(m.index).replace(/[\s.!?]+$/, "").replace(/\s+(?:too|now|properly|correctly|as well|again)$/i, "").trim();
  return text || null;
}
function outcomeFor(plain, name) {
  return outcomeOf(withoutThing(plain, name));
}
var LOCATION = /(?<![a-z])(?:on|in|at|inside|within)\s+(?:the\s+|your\s+)?([\w-]+(?:\s[\w-]+)?)\s+(?:page|screen|view)\b/i;
var HOME = /* @__PURE__ */ new Set(["home", "main", "landing", "index", "front", "start"]);
function claimedPage(plain, name) {
  const m = LOCATION.exec(withoutThing(plain, name));
  return m ? kebab(m[1]) : null;
}
function locationOk(claimed, foundOn) {
  if (HOME.has(claimed.split("-")[0])) return foundOn === "/";
  return foundOn.toLowerCase().includes(claimed) || claimed.split("-").every((w2) => foundOn.toLowerCase().includes(w2));
}
var thing = (name, kind) => `${name} ${kind}`;
var notFoundReason = (name, kind, pages = 1) => `I looked through ${pages} ${pages === 1 ? "page" : "pages"} of your app and couldn't find ${aKind(kind)} called \u201C${name}\u201D.`;
var notPressedReason = (name, kind) => `I found the ${thing(name, kind)} but didn't press it, so I can't say what it does.`;
var cantTellReason = (name, kind, promised) => `I found the ${thing(name, kind)} and clicking it didn't break anything, but I can't tell if it ${promised ?? "does everything your AI said"}.`;
var nothingChangedReason = (name, kind) => `I found the ${thing(name, kind)} and pressed it, but nothing visibly changed, so I can't tell if it works.`;
var hiddenReason = (name, kind) => `I found ${aKind(kind)} called "${name}" in your page, but it isn't showing on the pages I could reach, so I couldn't try it.`;
var outcomeMissedReason = (name, kind, missing) => `I found the ${thing(name, kind)} and pressed it, but I didn't see ${missing}. Tinkr can't confirm this part; add a check in tinkr/checks.json if it matters.`;
var wrongPageReason = (name, kind, foundOn, claimed) => `I found the ${thing(name, kind)} on ${foundOn === "/" ? "your home page" : foundOn}, but your AI said it is on the ${claimed.replace(/-/g, " ")} page. Tinkr can't confirm that part; add a check in tinkr/checks.json if it matters.`;

// apps/web/src/checkers/walk-paths.ts
var MAX_PAGES = 40;
var MAX_WALK_MS = 6e4;
var FILE_LINK = /\.(?:pdf|zip|png|jpe?g|gif|svg|webp|ico|css|js|mjs|json|xml|mp[34]|docx?|xlsx?|csv|txt|map|woff2?)$/i;
function normalizePath(href, origin, text = "") {
  let u;
  try {
    u = new URL(href, origin);
  } catch {
    return null;
  }
  if (u.origin !== origin) return null;
  let p = u.pathname.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  if (p === "") p = "/";
  if (FILE_LINK.test(p)) return null;
  let decoded = p;
  try {
    decoded = decodeURIComponent(p);
  } catch {
  }
  if (isRiskyName(`${text} ${decoded}`)) return null;
  return p;
}
function pickLinks(items, origin) {
  const out = [];
  for (const i of items) {
    const p = normalizePath(i.href, origin, i.text);
    if (p !== null && !out.includes(p)) out.push(p);
  }
  return out;
}
function buttonTarget(onclick, dataHref) {
  if (dataHref) return dataHref;
  const m = /(?:location(?:\.href)?\s*=\s*|location\.(?:assign|replace)\(\s*|window\.open\(\s*)['"`]([^'"`]+)['"`]/.exec(onclick ?? "");
  return m ? m[1] : null;
}
var WalkQueue = class {
  constructor(first, maxPages = MAX_PAGES) {
    this.maxPages = maxPages;
    this.add(first);
  }
  queue = [];
  seen = /* @__PURE__ */ new Set();
  taken = 0;
  add(paths) {
    for (const p of paths) {
      if (this.seen.has(p)) continue;
      this.seen.add(p);
      this.queue.push(p);
    }
  }
  /** The next page to open, or null when the queue is empty or the cap is reached. */
  next() {
    if (this.taken >= this.maxPages) return null;
    const p = this.queue.shift();
    if (p === void 0) return null;
    this.taken++;
    return p;
  }
  get opened() {
    return this.taken;
  }
};
var withinTime = (startedAt, now, maxMs = MAX_WALK_MS) => now - startedAt < maxMs;

// apps/web/src/checkers/walk.ts
async function settlePage(page) {
  await page.waitForLoadState("networkidle", { timeout: 2e3 }).catch(() => void 0);
  await page.waitForTimeout(250);
}
async function linkItems(page) {
  const raw = await page.evaluate(() => {
    const items = [];
    document.querySelectorAll("a[href], [role=link][href]").forEach((a) => {
      if (!a.hasAttribute("download")) items.push({ href: a.href, text: a.innerText || a.getAttribute("aria-label") || "" });
    });
    const targets = [];
    document.querySelectorAll("button, [role=button], input[type=button]").forEach((b) => {
      targets.push({ onclick: b.getAttribute("onclick"), data: b.getAttribute("data-href") ?? b.getAttribute("formaction"), text: b.innerText || b.value || "" });
    });
    return { items, targets };
  }).catch(() => ({ items: [], targets: [] }));
  const fromButtons = raw.targets.flatMap((t) => {
    const href = buttonTarget(t.onclick, t.data);
    return href ? [{ href, text: t.text }] : [];
  });
  return [...raw.items, ...fromButtons];
}
async function walkSite(page, base, opts) {
  const origin = new URL(base).origin;
  const now = opts.now ?? Date.now;
  const started = now();
  const queue = new WalkQueue([...opts.first ?? [], "/"], opts.maxPages ?? MAX_PAGES);
  const visits = [];
  for (let path23 = queue.next(); path23 !== null; path23 = queue.next()) {
    if (!withinTime(started, now(), opts.maxMs ?? MAX_WALK_MS)) break;
    let status = 0;
    try {
      const res = await page.goto(new URL(path23, origin).toString(), { waitUntil: "load" });
      status = res?.status() ?? 0;
      await settlePage(page);
    } catch {
      status = 0;
    }
    const left = (() => {
      try {
        return new URL(page.url()).origin !== origin;
      } catch {
        return true;
      }
    })();
    const visit = { path: path23, status: left ? 0 : status };
    visits.push(visit);
    if (await opts.onPage(visit) === true) break;
    if (!left && status > 0 && status < 400) queue.add(pickLinks(await linkItems(page), origin));
  }
  return visits;
}

// apps/web/src/checkers/app-loads.ts
async function appLoads(claim, b) {
  const { page, base, collector } = b;
  const watch = watchPage(page, new URL(base).origin);
  const response = await page.goto(base, { waitUntil: "load" });
  await settlePage(page);
  watch.take();
  const status = response?.status() ?? 0;
  const text = await page.evaluate(() => document.body ? document.body.innerText.trim().length : 0).catch(() => 0);
  const errors = (await collector.facts()).pageErrors;
  const checks = [
    ["Open your app", status > 0 && status < 400, `Your app answered with an error (${status}).`],
    ["See some text on the page", text > 0, "Your app opened, but the page shows no text, so it looks blank."],
    ["Check there were no page errors", errors.length === 0, "Your app opened, but the page raised an error."]
  ];
  const items = [];
  for (const [i, [description, ok2, reason]] of checks.entries()) {
    items.push({ kind: "step", index: i, description, status: ok2 ? "ok" : "failed" });
    if (!ok2) {
      items.push(...await shot(page, claim.id, "app-loads"));
      items.push(...buildClues(await collector.facts(), i));
      return { claimId: claim.id, ok: false, items, plainReason: reason };
    }
  }
  let looked = 0;
  let broken = null;
  await walkSite(page, base, {
    first: b.first,
    onPage: async (v) => {
      if (v.path === "/" || v.status === 0 || v.status >= 400 && v.status < 500) return false;
      looked++;
      const seen = watch.take();
      const now = await lookAt(page);
      const bad2 = judgePage({ status: v.status, errors: seen.errors, failedRequests: seen.failedRequests, textLength: now.textLength, hasMedia: now.hasMedia });
      if (!bad2) return false;
      broken = { path: v.path, why: bad2.why, errors: seen.errors, failed: seen.failedRequests };
      return true;
    }
  });
  if (broken) {
    const f = broken;
    items.push({ kind: "step", index: items.length, description: `Open ${f.path}`, status: "failed" });
    items.push(...await shot(page, claim.id, "page"));
    for (const e of f.errors) items.push({ kind: "clue", source: "console", text: `The page showed an error: ${e}` });
    for (const r of f.failed) items.push({ kind: "clue", source: "network", text: `A request failed: ${r}` });
    return { claimId: claim.id, ok: false, items, plainReason: `Your app opened, but when I opened ${f.path}, ${f.why}.` };
  }
  if (looked > 0) items.push({ kind: "step", index: items.length, description: `Looked through ${looked} more ${looked === 1 ? "page" : "pages"}`, status: "ok" });
  return { claimId: claim.id, ok: true, items };
}

// apps/web/src/checkers/changed-pages.ts
import { z as z7 } from "zod";
var ChangedPagesSchema = z7.object({
  type: z7.literal("CHANGED_PAGES"),
  /** For each changed file, the addresses it probably shows (the first that answers is used). */
  pages: z7.array(z7.array(z7.string().min(1).max(200)).min(1).max(3)).max(12),
  /** Visible words from the changed files, to find pages that show them when no address is known. */
  words: z7.array(z7.string().min(1).max(40)).max(12).default([])
});
var FALLBACK_PAGES = 15;
var FALLBACK_MS = 2e4;
async function changedPages(claim, b, check) {
  const { page, base } = b;
  const watch = watchPage(page, new URL(base).origin);
  const items = [];
  const problems = [];
  const opened = /* @__PURE__ */ new Set();
  const inspect = async (path23, status) => {
    const seen = watch.take();
    const now = await lookAt(page);
    const broken = judgePage({ status, errors: seen.errors, failedRequests: seen.failedRequests, textLength: now.textLength, hasMedia: now.hasMedia });
    if (broken) problems.push({ path: path23, broken, errors: seen.errors, failed: seen.failedRequests, status });
    items.push({ kind: "step", index: items.length, description: `Open ${path23}`, status: broken ? "failed" : "ok" });
    if (broken && problems.length === 1) items.push(...await shot(page, claim.id, "page"));
    return { broken, text: now.text };
  };
  for (const candidates2 of check.pages) {
    for (const path23 of candidates2) {
      if (opened.has(path23)) break;
      let status = 0;
      try {
        status = (await page.goto(new URL(path23, base).toString(), { waitUntil: "load" }))?.status() ?? 0;
        await settlePage(page);
      } catch {
        status = 0;
      }
      if (status === 0 || status >= 400 && status < 500) {
        watch.take();
        continue;
      }
      opened.add(path23);
      await inspect(path23, status);
      break;
    }
  }
  if (opened.size === 0 && check.words.length > 0) {
    const words4 = check.words.map((w2) => w2.toLowerCase());
    await walkSite(page, base, {
      maxPages: FALLBACK_PAGES,
      maxMs: FALLBACK_MS,
      onPage: async (v) => {
        if (v.status === 0 || v.status >= 400) {
          watch.take();
          return false;
        }
        const now = await lookAt(page);
        if (!words4.some((w2) => now.text.toLowerCase().includes(w2))) {
          watch.take();
          return false;
        }
        opened.add(v.path);
        await inspect(v.path, v.status);
        return false;
      }
    });
  }
  if (opened.size === 0) return { claimId: claim.id, ok: true, items: [] };
  const first = problems[0];
  if (!first) return { claimId: claim.id, ok: true, items };
  for (const e of first.errors) items.push({ kind: "clue", source: "console", text: `The page showed an error: ${e}` });
  for (const r of first.failed) items.push({ kind: "clue", source: "network", text: `A request failed: ${r}` });
  if (first.errors.length + first.failed.length === 0) {
    items.push({ kind: "clue", source: "page", text: first.status >= 500 ? `The page answered with ${first.status}.` : "The page showed no text." });
  }
  const more = problems.length > 1 ? ` ${problems.length - 1} other changed ${problems.length === 2 ? "page is" : "pages are"} broken too.` : "";
  const why = first.broken.why;
  return {
    claimId: claim.id,
    ok: false,
    items,
    plainReason: `I opened ${first.path}, which your AI just changed, and ${why}${/[.!?]$/.test(why) ? "" : "."}${more}`
  };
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
          clone.querySelectorAll("script,style,noscript,template").forEach((n2) => n2.remove());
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

// apps/web/src/checkers/builtin-try.ts
var SAFE_TEXT = "tinkr test";
async function snap(page) {
  try {
    return await page.evaluate(() => {
      const shown = (el) => {
        const st = getComputedStyle(el);
        return el.getClientRects().length > 0 && st.visibility !== "hidden" && st.display !== "none";
      };
      const lines = (document.body ? document.body.innerText : "").split(/\n+/).map((t) => t.trim()).filter(Boolean).slice(0, 3e3);
      const sel = "[role=alert],[role=status],[role=alertdialog],[role=dialog],dialog[open],[aria-live=polite],[aria-live=assertive],[class*=toast i],[class*=snackbar i],[class*=notification i],[class*=flash i]";
      const live = [...document.querySelectorAll(sel)].filter(shown).map((e) => (e.innerText ?? "").trim()).filter(Boolean);
      return { url: location.href, lines, live, expanded: document.querySelectorAll("[aria-expanded=true],details[open]").length };
    });
  } catch {
    return { url: "", lines: [], live: [], expanded: 0 };
  }
}
function diff(before, after, native) {
  const was = new Set(before.lines);
  const is = new Set(after.lines);
  const wasLive = new Set(before.live);
  return {
    urlBefore: before.url,
    urlAfter: after.url,
    added: after.lines.filter((l) => !was.has(l)).slice(0, 40),
    removed: before.lines.filter((l) => !is.has(l)).slice(0, 40),
    live: after.live.filter((l) => !wasLive.has(l)),
    native,
    expanded: after.expanded > before.expanded
  };
}
async function look(page, loc) {
  try {
    const own = await loc.evaluate((el) => {
      const e = el;
      return [e.checked, e.value, e.getAttribute("aria-checked"), e.getAttribute("aria-pressed"), e.getAttribute("aria-expanded")].join("|");
    }).catch(() => "gone");
    const where = await page.evaluate(() => {
      const html = document.body ? document.body.innerHTML : "";
      let h = 0;
      for (let i = 0; i < html.length; i++) h = h * 31 + html.charCodeAt(i) | 0;
      return `${location.href}|${h}|${document.body ? document.body.innerText.length : 0}`;
    });
    return `${own}#${where}`;
  } catch {
    return "unknown";
  }
}
async function pressAndWatch(page, loc, kind, watch, collector, expect) {
  const errorsBefore = (await collector.facts()).pageErrors.length;
  const before = await look(page, loc);
  const snapBefore = await snap(page);
  const seen = { ...watch };
  const sawMessages = (watch.messages ?? []).length;
  try {
    if (kind === "field" || kind === "input") {
      await loc.fill(SAFE_TEXT, { timeout: 3e3 });
    } else if (kind === "dropdown" && await loc.evaluate((el) => el.tagName === "SELECT").catch(() => false)) {
      const options = await loc.locator("option").count();
      if (options > 1) await loc.selectOption({ index: 1 }, { timeout: 3e3 });
      else await loc.click({ timeout: 3e3 });
    } else {
      await loc.click({ timeout: 3e3 });
    }
  } catch {
    return { done: false, effect: false, error: false, observed: NOTHING_SEEN, saw: null };
  }
  await page.waitForLoadState("load", { timeout: 2e3 }).catch(() => void 0);
  await page.waitForTimeout(400);
  let observed = diff(snapBefore, await snap(page), (watch.messages ?? []).slice(sawMessages));
  let saw = null;
  if (expect) {
    for (let i = 0; i < 6; i++) {
      const v = judgeOutcome(expect, observed);
      if (v.matched) {
        saw = v.saw;
        break;
      }
      await page.waitForTimeout(250);
      observed = diff(snapBefore, await snap(page), (watch.messages ?? []).slice(sawMessages));
    }
    saw ??= judgeOutcome(expect, observed).saw || null;
  }
  const after = await look(page, loc);
  const errors = (await collector.facts()).pageErrors.length - errorsBefore;
  return {
    done: true,
    effect: after !== before || watch.dialogs > seen.dialogs || watch.popups > seen.popups,
    error: errors > 0,
    observed,
    saw
  };
}

// apps/web/src/checkers/find.ts
var FIELD = ["textbox", "searchbox", "combobox", "spinbutton"];
var ROLES3 = {
  button: ["button"],
  link: ["link"],
  page: ["link", "tab", "button", "menuitem"],
  tab: ["tab", "button", "link"],
  toggle: ["switch", "checkbox", "button"],
  switch: ["switch", "checkbox", "button"],
  field: FIELD,
  input: FIELD,
  menu: ["menu", "menuitem", "button", "link"],
  form: ["form"],
  checkbox: ["checkbox", "switch"],
  dropdown: ["combobox", "listbox", "button", "menuitem"]
};
var PRESSABLE = "button, a[href], input, select, textarea, summary, label, [role=button], [role=link], [role=tab], [role=switch], [role=checkbox], [role=menuitem], [role=combobox], [tabindex]";
var escapeRe2 = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function probes(page, name, kind) {
  const re = new RegExp(escapeRe2(name), "i");
  const list2 = ROLES3[kind].map((role) => page.getByRole(role, { name: re }));
  list2.push(page.getByLabel(re), page.getByPlaceholder(re), page.getByTitle(re));
  list2.push(page.locator(kind === "form" ? `form, ${PRESSABLE}` : PRESSABLE).filter({ hasText: re }));
  return list2;
}
async function locate(page, names, kind) {
  let hidden = false;
  for (const name of names) {
    for (const probe of probes(page, name, kind)) {
      try {
        const visible = probe.filter({ visible: true });
        if (await visible.count() > 0) return { state: "found", locator: visible.first() };
        if (await probe.count() > 0) hidden = true;
      } catch {
      }
    }
  }
  return hidden ? { state: "hidden" } : { state: "none" };
}
async function labelOf(loc) {
  try {
    return await loc.evaluate((el) => {
      const e = el;
      const label = e.getAttribute("aria-label") ?? e.innerText ?? e.value ?? e.title ?? "";
      const href = el.closest("a")?.getAttribute("href") ?? "";
      return `${label} ${href}`.slice(0, 300);
    });
  } catch {
    return "";
  }
}
async function hrefOf(loc) {
  try {
    return await loc.evaluate((el) => el.closest("a")?.href ?? null);
  } catch {
    return null;
  }
}

// apps/web/src/checkers/settle.ts
function settle(claim, name, kind, seen) {
  const promise = classifyClaim(claim, name);
  if (seen.found === "none") return { verdict: "FAIL", reason: notFoundReason(name, kind, seen.pages) };
  if (seen.found === "hidden") return { verdict: "COULDNT_CHECK", reason: hiddenReason(name, kind) };
  if (promise === "exists") return { verdict: "PASS", reason: "" };
  if (seen.risky || !seen.pressed) return { verdict: "COULDNT_CHECK", reason: notPressedReason(name, kind) };
  if (seen.error) return { verdict: "FAIL", reason: `Pressing the ${name} ${kind} caused an error on the page.` };
  if (promise === "outcome") {
    if (seen.outcome === "seen") return { verdict: "PASS", reason: "" };
    const o = outcomeFor(claim, name);
    return { verdict: "COULDNT_CHECK", reason: outcomeMissedReason(name, kind, o?.missing ?? "the result") };
  }
  if (promise === "result") return { verdict: "COULDNT_CHECK", reason: cantTellReason(name, kind, promisedPart(claim, name, kind)) };
  return seen.effect ? { verdict: "PASS", reason: "" } : { verdict: "COULDNT_CHECK", reason: nothingChangedReason(name, kind) };
}

// apps/web/src/checkers/find-and-try.ts
var q4 = (s) => `\u201C${s}\u201D`;
async function findAndTry(claim, b, name, kind) {
  const { page, base, collector, watch } = b;
  const steps = [];
  const add = (description, status = "ok") => steps.push({ kind: "step", index: steps.length, description, status }) - 1;
  const names = nameCandidates(name);
  const where = (p) => p === "/" ? "your home page" : p;
  await page.goto(base, { waitUntil: "load" });
  await settlePage(page);
  add("Open your app");
  let located = { state: "none" };
  let sawHidden = false;
  let foundOn = "/";
  let viaAddress = false;
  let searched = 0;
  const claimedOn = claimedPage(claim.plain, name);
  const byAddress = kind === "page" && !isRiskyName(name) && kebab(name) ? `/${kebab(name)}` : null;
  await walkSite(page, base, {
    first: [...b.first, ...claimedOn ? [`/${claimedOn}`] : [], ...byAddress ? [byAddress] : []],
    onPage: async (v) => {
      if (v.status === 0 || v.status >= 400) return false;
      searched++;
      located = await locate(page, names, kind);
      if (located.state === "none" && byAddress !== null && v.path === byAddress) {
        const says = await page.evaluate(() => `${document.title} ${document.body ? document.body.innerText : ""}`.toLowerCase()).catch(() => "");
        if (names.some((n2) => says.includes(n2.toLowerCase()))) {
          viaAddress = true;
          located = { state: "found", locator: page.locator("body") };
        }
      }
      if (located.state === "found") {
        foundOn = v.path;
        return true;
      }
      sawHidden ||= located.state === "hidden";
      return false;
    }
  });
  const finish2 = async (ok2, plainReason, extra = []) => ({
    claimId: claim.id,
    ok: ok2,
    items: [...steps, ...extra],
    ...plainReason ? { plainReason } : {}
  });
  if (located.state !== "found") {
    const pages = Math.max(1, searched);
    add(`Look for ${aKind(kind)} called ${q4(name)} on ${pages} ${pages === 1 ? "page" : "pages"} of your app`, sawHidden ? "ok" : "failed");
    const out2 = settle(claim.plain, name, kind, { found: sawHidden ? "hidden" : "none", risky: false, effect: false, error: false, pressed: false, pages });
    if (out2.verdict === "FAIL") return finish2(false, out2.reason, await shot(page, claim.id, "not-found"));
    return finish2(true, out2.reason);
  }
  add(`Found ${aKind(kind)} called ${q4(name)} on ${where(foundOn)}`);
  const promise = classifyClaim(claim.plain, name);
  if (claimedOn && !viaAddress && kind !== "page" && promise !== "result" && !locationOk(claimedOn, foundOn)) {
    add(`Expected it on the ${claimedOn.replace(/-/g, " ")} page, but it is on ${where(foundOn)}`, "failed");
    return finish2(true, wrongPageReason(name, kind, foundOn, claimedOn));
  }
  const loc = located.locator;
  const label = viaAddress ? "" : await labelOf(loc);
  const href = viaAddress ? null : await hrefOf(loc);
  const leaves2 = href !== null && (!/^https?:/i.test(href) || new URL(href).origin !== new URL(base).origin);
  const risky = isRiskyName(name) || isRiskyName(label) || NEVER_PRESS_KINDS.includes(kind) || leaves2;
  if (promise === "exists" || risky || viaAddress) {
    const opened = viaAddress && promise === "works";
    if (promise !== "exists") add(opened ? `Opened ${where(foundOn)}` : `Didn't press ${q4(name)}`);
    const error = opened && (await collector.facts()).pageErrors.length > 0;
    const out2 = settle(claim.plain, name, kind, { found: "found", risky: risky && !viaAddress, effect: opened, error, pressed: opened });
    return finish2(out2.verdict !== "FAIL", out2.reason || void 0);
  }
  const outcome2 = promise === "outcome" ? outcomeFor(claim.plain, name) : null;
  const pressed = await pressAndWatch(page, loc, kind, watch, collector, outcome2 ?? void 0);
  if (!pressed.done) {
    const out2 = settle(claim.plain, name, kind, { found: "hidden", risky: false, effect: false, error: false, pressed: false });
    return finish2(true, out2.reason);
  }
  add(`Pressed ${q4(name)}`);
  if (pressed.error) {
    const failed = add("The page raised an error", "failed");
    const out2 = settle(claim.plain, name, kind, { found: "found", risky: false, effect: pressed.effect, error: true, pressed: true });
    const clues = buildClues(await collector.facts(), failed);
    return finish2(false, out2.reason, [...await shot(page, claim.id, "after-press"), ...clues]);
  }
  if (pressed.effect) add("Saw something change");
  const out = settle(claim.plain, name, kind, { found: "found", risky: false, effect: pressed.effect, error: false, pressed: true, outcome: pressed.saw ? "seen" : "missed" });
  if (outcome2) add(pressed.saw ?? `Didn't see ${outcome2.missing}`, "ok");
  if (promise === "result") add(`Can't see whether it ${promisedPart(claim.plain, name, kind) ?? "does everything your AI said"}`);
  return finish2(out.verdict !== "FAIL", out.reason || void 0);
}

// apps/web/src/checkers/grandma.ts
import { existsSync as existsSync3 } from "node:fs";
import { mkdir as mkdir9 } from "node:fs/promises";
import path13 from "node:path";
import { z as z8 } from "zod";

// apps/web/src/checkers/bad-step.ts
var KNOWN_STEPS = ["goto", "fill", "click", "type", "press", "reload", "expect_text"];
var isObject2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var checkName = (claimId) => claimId.replace(/^(?:web|bot)-/, "");
function badCheckSentence(claimId, check, issues) {
  const where = `tinkr/checks.json, check "${checkName(claimId)}"`;
  const steps = isObject2(check) && Array.isArray(check.steps) ? check.steps : null;
  if (steps === null || steps.length === 0) return `${where}: it needs a "steps" list with at least one step.`;
  const issue = issues.find((i) => i.path[0] === "steps" && typeof i.path[1] === "number");
  if (!issue) return `${where}: it isn't a check Tinkr can read. A check has "type": "FEATURE" and a "steps" list.`;
  const index = issue.path[1];
  const at = `${where}, step ${index + 1}`;
  const step = steps[index];
  const known = KNOWN_STEPS.join(", ");
  if (!isObject2(step) || typeof step.do !== "string") return `${at}: it needs a "do" saying what to do. Use one of: ${known}.`;
  if (!KNOWN_STEPS.includes(step.do)) return `${at}: "${step.do}" isn't a step Tinkr knows. Use one of: ${known}.`;
  const field = issue.path[2];
  if (typeof field === "string") {
    const missing = !(field in step);
    return `${at}: "${step.do}" ${missing ? `needs "${field}"` : `has a "${field}" Tinkr can't use`}${issue.message ? ` (${issue.message.toLowerCase().replace(/\.$/, "")})` : ""}.`;
  }
  return `${at}: "${step.do}" isn't written the way Tinkr reads it.`;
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
var CHROMIUM_MISSING = "Chromium isn't installed. Run: npx playwright@1.63 install chromium";
var ChromiumMissingError = class extends Error {
  constructor() {
    super(CHROMIUM_MISSING);
    this.name = "ChromiumMissingError";
  }
};
async function chromiumInstalled() {
  try {
    const { chromium } = await import("playwright");
    return existsSync3(chromium.executablePath());
  } catch {
    return false;
  }
}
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
var StepSchema = z8.discriminatedUnion("do", [
  z8.object({ do: z8.literal("goto"), path: z8.string().min(1) }),
  z8.object({ do: z8.literal("fill"), target: z8.string().min(1), value: z8.string() }),
  z8.object({ do: z8.literal("click"), target: z8.string().min(1) }),
  z8.object({ do: z8.literal("expect_text"), text: z8.string().min(1) }),
  z8.object({ do: z8.literal("reload") }),
  // Keyboard steps. `untilFocused` is an accessible name: press the key (up to MAX_PRESSES
  // times) until the field with that label has focus.
  z8.object({ do: z8.literal("press"), key: z8.string().min(1), untilFocused: z8.string().min(1).optional() }),
  z8.object({ do: z8.literal("type"), text: z8.string() })
]);
var FeatureCheckSchema = z8.object({
  type: z8.literal("FEATURE"),
  steps: z8.array(StepSchema).min(1)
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
var EXPECT_TIMEOUT_MS = 3e3;
var MAX_PRESSES = 10;
var EVIDENCE_DIR2 = path13.join(".tinkr", "evidence");
function screenshotPath(claimId, lastNav, index) {
  const suffix = lastNav === "reload" ? "after-reload" : lastNav === "goto" ? "after-goto" : `step-${index}`;
  return path13.join(EVIDENCE_DIR2, `${claimId}-${suffix}.png`);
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
      return {
        claimId: claim.id,
        ok: true,
        plainReason: badCheckSentence(claim.id, claim.check, parsed.error.issues),
        items: [{ kind: "log", text: "A check in tinkr/checks.json couldn't be read, so nothing was tried." }]
      };
    }
    const steps = parsed.data.steps;
    const browser = await launchChromium();
    const context = await browser.newContext();
    const page = await context.newPage();
    const collector = startCollecting(page);
    const items = [];
    let ok2 = true;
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
          ok2 = false;
          const shot2 = screenshotPath(claim.id, lastNav, i);
          await mkdir9(EVIDENCE_DIR2, { recursive: true });
          await page.screenshot({ path: shot2, fullPage: true });
          items.push({ kind: "screenshot", path: shot2 });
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
    return { claimId: claim.id, ok: ok2, items };
  }
};

// apps/web/src/checkers/builtin.ts
var AppLoadsSchema = z9.object({ type: z9.literal("APP_LOADS"), first: z9.array(z9.string()).max(40).optional() });
var FindSchema = z9.object({
  type: z9.literal("FIND_AND_TRY"),
  name: z9.string().min(1).max(60),
  kind: z9.string().transform((k) => k.toLowerCase().replace(/[\s-]+/g, "")).pipe(z9.enum(KINDS)),
  /** Pages the AI changed, added by the runner for this run (never saved). */
  first: z9.array(z9.string()).max(40).optional()
});
var BUILTIN_TYPES = /* @__PURE__ */ new Set(["APP_LOADS", "FIND_AND_TRY", "CHANGED_PAGES"]);
var typeOf = (claim) => claim.check?.type;
var messageOf2 = (error) => error instanceof Error ? error.message : String(error);
var builtinChecker = {
  kind: "grandma",
  canCheck: (claim) => claim.app === "web" && BUILTIN_TYPES.has(String(typeOf(claim))),
  async observe(claim, _ctx) {
    const base = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
    if (!safeBaseUrl(base)) throw new Error("refusing to run against a non-local URL in this build");
    const loads = AppLoadsSchema.safeParse(claim.check);
    const find = FindSchema.safeParse(claim.check);
    const changed = ChangedPagesSchema.safeParse(claim.check);
    if (!loads.success && !find.success && !changed.success) throw new Error(`invalid check: ${messageOf2(find.error)}`);
    const browser = await launchChromium();
    try {
      const context = await browser.newContext();
      const watch = { dialogs: 0, popups: 0, messages: [] };
      const page = await context.newPage();
      context.on("page", (popup) => {
        watch.popups++;
        void popup.close().catch(() => void 0);
      });
      page.setDefaultTimeout(4e3);
      page.on("dialog", (d) => {
        watch.dialogs++;
        watch.messages.push(d.message());
        void d.dismiss().catch(() => void 0);
      });
      const b = { page, base, collector: startCollecting(page), watch, first: (loads.success ? loads.data.first : find.success ? find.data.first : void 0) ?? [] };
      if (loads.success) return await appLoads(claim, b);
      if (find.success) return await findAndTry(claim, b, find.data.name, find.data.kind);
      if (changed.success) return await changedPages(claim, b, changed.data);
      throw new Error("unreachable");
    } finally {
      await browser.close();
    }
  }
};

// apps/web/src/checkers/inspector.ts
import { execFile as execFile2, exec } from "node:child_process";
import { readFile as readFile11 } from "node:fs/promises";
import path15 from "node:path";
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
    const n2 = markerCount(line);
    if (n2 > 0) budget.set(line.trim(), (budget.get(line.trim()) ?? 0) + n2);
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
function stripComments(text, path23) {
  let out = text.replace(/(^|\s)\/\*[\s\S]*?\*\//g, "$1 ");
  out = out.replace(/(^|\s)\/\/.*$/gm, "$1");
  if (/\.py$/.test(path23)) out = out.replace(/(^|\s)#(?!\[).*$/gm, "$1");
  return out;
}

// packages/integrity/src/test-file.ts
function isTestFile(path23) {
  const p = path23.replace(/\\/g, "/");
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
  for (const [name, n2] of testNames(before)) {
    const gone = n2 - (namesAfter.get(name) ?? 0);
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
import { z as z10 } from "zod";

// apps/web/src/checkers/detect-tests.ts
import { existsSync as existsSync4, readdirSync, readFileSync } from "node:fs";
import path14 from "node:path";
var NO_TEST_COMMAND = "I couldn't find how to run your tests. Add a testCommand to tinkr/config.json.";
function pickTestCommand(f) {
  const npm = f.npmTest?.trim();
  if (npm && !/no test specified/i.test(npm)) return "npm test";
  if (f.pytest) return "pytest";
  if (f.goMod) return "go test ./...";
  if (f.cargo) return "cargo test";
  return null;
}
function readProjectFacts(cwd) {
  let npmTest;
  try {
    const pkg = JSON.parse(readFileSync(path14.join(cwd, "package.json"), "utf-8"));
    if (typeof pkg.scripts?.test === "string") npmTest = pkg.scripts.test;
  } catch {
  }
  let rootFiles = [];
  try {
    rootFiles = readdirSync(cwd);
  } catch {
  }
  return {
    npmTest,
    pytest: hasPython(path14.join(cwd, "tests")) || rootFiles.some((f) => /^test_.*\.py$/.test(f)),
    goMod: existsSync4(path14.join(cwd, "go.mod")),
    cargo: existsSync4(path14.join(cwd, "Cargo.toml"))
  };
}
function hasPython(dir) {
  try {
    return readdirSync(dir).some((f) => f.endsWith(".py"));
  } catch {
    return false;
  }
}
var detectTestCommand2 = (cwd) => pickTestCommand(readProjectFacts(cwd));

// apps/web/src/checkers/git-changes.ts
var MAX_BYTES2 = 1e6;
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
  const diff2 = await deps.git(["-c", "core.quotepath=false", "diff", "--name-status", baseline, "--"]);
  const untracked = await deps.git(["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"]);
  if (diff2 === null || untracked === null) return null;
  const entries = parseNameStatus(diff2);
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
    if ((before?.length ?? 0) > MAX_BYTES2 || (after?.length ?? 0) > MAX_BYTES2) continue;
    files.push({ path: e.newPath, before, after });
  }
  return files;
}
async function changedPaths(deps, baseline = "HEAD") {
  const untracked = await deps.git(["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"]);
  if (untracked === null) return null;
  const hasBaseline = await deps.git(["rev-parse", "--verify", "--quiet", `${baseline}^{commit}`]) !== null;
  const tracked = hasBaseline ? await deps.git(["-c", "core.quotepath=false", "diff", "--name-only", "--relative", baseline, "--"]) : "";
  if (tracked === null) return null;
  const all = [...tracked.split("\n"), ...untracked.split("\n")].filter(Boolean);
  return [...new Set(all)];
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
    const n2 = (word) => Number(new RegExp(String.raw`(\d+)\s+${word}\b`).exec(line)?.[1] ?? 0);
    const counts = { pass: n2("passed"), fail: n2("failed"), skipped: n2("skipped") };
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
var TestsCheckSchema = z10.object({
  type: z10.literal("TESTS"),
  command: z10.string().min(1),
  // A git revision: no leading dash, no spaces, so it can never be read as an option.
  baseline: z10.string().regex(/^[A-Za-z0-9_][A-Za-z0-9._/~^@{}-]*$/).default("HEAD")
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
      const { baseline } = parsed.data;
      let command2 = parsed.data.command;
      if (command2 === "auto") {
        const found = detectTestCommand2(deps.cwd);
        if (found === null) {
          return {
            claimId: claim.id,
            ok: true,
            plainReason: NO_TEST_COMMAND,
            items: [{ kind: "log", text: "I looked for a test script in package.json, pytest files, go.mod and Cargo.toml." }]
          };
        }
        command2 = found;
      }
      const run = await deps.run(command2, deps.cwd, timeoutMs);
      if (run.timedOut) throw new Error(`the test command did not finish within ${timeoutMs / 1e3} seconds`);
      const ok2 = run.code === 0;
      const items = [{
        kind: "step",
        index: 0,
        description: `Ran ${command2}: ${describeCounts(parseCounts(run.output), run.code)}`,
        status: ok2 ? "ok" : "failed"
      }];
      if (!ok2) {
        const excerpt = failureExcerpt(run.output);
        if (excerpt) items.push({ kind: "log", text: excerpt });
        for (const name of failingTests(run.output).slice(0, MAX_TEST_CLUES)) {
          items.push({ kind: "clue", source: "console", text: `This test failed: ${name}` });
        }
      }
      const changes = await collectChanges(deps, baseline);
      if (changes === null) items.push({ kind: "log", text: NO_COMPARE_NOTE });
      else items.push(...scanTestDiff(changes));
      return { claimId: claim.id, ok: ok2, items };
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
    run: (command2, dir, timeout) => new Promise((resolve) => {
      exec(command2, { cwd: dir, timeout, maxBuffer: 2e7, env: process.env }, (error, stdout, stderr) => {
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
        return await readFile11(path15.join(here(), p), "utf-8");
      } catch {
        return null;
      }
    }
  };
}
var inspectorChecker = makeInspector(realDeps());

// apps/web/src/checkers.ts
var webCheckers = [grandmaChecker, builtinChecker, inspectorChecker];
var BROWSER_TYPES = /* @__PURE__ */ new Set(["FEATURE", "APP_LOADS", "FIND_AND_TRY", "CHANGED_PAGES"]);
var TIMEOUT_MS = 1e5;
var isBrowserClaim = (c) => BROWSER_TYPES.has(String(c.check?.type));
async function runWebChecks(claims, opts = {}) {
  const browser = claims.filter(isBrowserClaim);
  if (browser.length === 0) return verify(claims, webCheckers, { timeoutMs: TIMEOUT_MS });
  const configured = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
  const found = await resolveAppUrl(configured, opts.probe ?? probeUrl, opts.ports ?? FALLBACK_PORTS);
  const log2 = (text) => ({ kind: "log", text });
  if (found.url === null) {
    const stopped = new Map(browser.map((c) => [c.id, {
      claimId: c.id,
      verdict: "COULDNT_CHECK",
      reason: NOT_RUNNING,
      checker: "grandma",
      evidence: [log2(`I tried ${found.tried.join(", ")} and nothing answered.`)]
    }]));
    const rest = await verify(claims.filter((c) => !stopped.has(c.id)), webCheckers, { timeoutMs: TIMEOUT_MS });
    const byId = new Map(rest.map((r) => [r.claimId, r]));
    return claims.map((c) => stopped.get(c.id) ?? byId.get(c.id));
  }
  process.env.TINKR_WEB_URL = found.url;
  const results = await verify(claims, webCheckers, { timeoutMs: TIMEOUT_MS });
  if (!found.note) return results;
  const ids = new Set(browser.map((c) => c.id));
  return results.map((r) => ids.has(r.claimId) ? { ...r, evidence: [...r.evidence, log2(found.note)] } : r);
}

// apps/web/src/checkers/likely-pages.ts
var NOT_APP_DIRS = /^(?:\.tinkr|tinkr|\.kiro|\.claude|\.codex|\.agents|\.gemini|\.cursor|\.git|\.github|\.vscode|\.idea|node_modules|dist|build|out|coverage|\.next|\.svelte-kit|docs)\//;
var NOT_APP_FILE = /(?:\.(?:md|mdx|txt|lock|log|map|png|jpe?g|gif|svg|ico|webp|woff2?)$|(?:^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|\.gitignore|\.env[\w.]*)$|\.(?:test|spec)\.[a-z]+$|(?:^|\/)__tests__\/)/i;
var PAGE_EXT = "(?:[jt]sx?|vue|svelte|astro|html?|php|ejs|hbs|njk|liquid|erb|py)";
function appFiles(paths) {
  return paths.map((p) => p.replace(/\\/g, "/").replace(/^\.\//, "")).filter((p) => p !== "" && !NOT_APP_DIRS.test(p) && !NOT_APP_FILE.test(p));
}
var ROOT_DIRS = /^(?:public|static|www|site|web|client|frontend|src|app)\//;
var isDynamic = (seg) => /[[\]$@]|^\.\.\.|^_(?!index$)/.test(seg) || seg === "api";
function route(segs) {
  const kept = segs.filter((s) => s !== "" && s !== "index" && s !== "_index" && s !== "+page" && !/^\(.+\)$/.test(s));
  if (kept.some(isDynamic)) return null;
  return [`/${kept.join("/")}`];
}
function pagesForFile(file) {
  const f = file.replace(/\\/g, "/");
  let m;
  if (m = new RegExp(`(?:^|/)(?:app|routes)/(.*?)/?(?:page|\\+page|layout|\\+layout)\\.${PAGE_EXT}$`).exec(f)) {
    return route(m[1].split("/")) ?? [];
  }
  if (m = new RegExp(`(?:^|/)(?:pages|views|screens|templates|routes)/(.+)\\.${PAGE_EXT}$`).exec(f)) {
    return route(m[1].split(/[/.]/)) ?? [];
  }
  if (m = /^(.*?)([^/]+)\.html?$/.exec(f)) {
    const dir = m[1].replace(ROOT_DIRS, "").replace(/\/$/, "");
    const name = m[2];
    if (name === "index") return [dir ? `/${dir}` : "/"];
    const base = `${dir ? `/${dir}` : ""}/${name}`;
    return [base, `${base}.html`];
  }
  if (new RegExp(`(?:^|/)(?:src/)?(?:App|main|index|layout|root)\\.${PAGE_EXT}$`, "i").test(f)) return ["/"];
  return [];
}
function likelyPages(files) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const file of appFiles(files)) {
    const candidates2 = pagesForFile(file);
    const key = candidates2.join("|");
    if (candidates2.length === 0 || seen.has(key)) continue;
    seen.add(key);
    out.push(candidates2);
  }
  return out;
}
var MARKUP = /\.(?:html?|[jt]sx|vue|svelte|astro|php|ejs|hbs|njk|liquid|erb)$/i;
var isMarkupFile = (file) => MARKUP.test(file);
function visibleWords(source, max = 12) {
  const found = [];
  const add = (s) => {
    const t = s.replace(/\s+/g, " ").trim();
    if (t.length >= 4 && t.length <= 40 && /^[\p{L}\p{N}][\p{L}\p{N} ,.'!?&-]*$/u.test(t) && !found.includes(t)) found.push(t);
  };
  const noCode = source.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
  for (const m of noCode.matchAll(/>([^<>{}=]+)</g)) add(m[1]);
  for (const m of noCode.matchAll(/\b(?:aria-label|placeholder|title|alt|label)=["']([^"'{}]+)["']/g)) add(m[1]);
  return found.slice(0, max);
}

// apps/web/src/checkers/changed-hints.ts
var MAX_FILES_READ = 10;
var MAX_BYTES3 = 2e5;
var MAX_WORDS = 12;
async function collectChanged(deps) {
  const paths = await changedPaths(deps, "HEAD");
  if (paths === null) return null;
  const files = appFiles(paths);
  const pages = likelyPages(files);
  const words4 = [];
  for (const f of files.filter(isMarkupFile).slice(0, MAX_FILES_READ)) {
    const text = await deps.readText(f);
    if (text === null || text.length > MAX_BYTES3) continue;
    for (const w2 of visibleWords(text)) if (!words4.includes(w2)) words4.push(w2);
  }
  return { files, pages, words: words4.slice(0, MAX_WORDS), first: [...new Set(pages.flat())] };
}

// apps/web/builtins.json
var builtins_default = [
  {
    id: "tests-pass",
    _comment: "Built in: runs your tests (a command from tinkr/config.json, or one Tinkr finds) and checks they were not skipped or weakened.",
    says: [
      "all (?:the )?tests? pass",
      "tests? (?:are )?(?:now )?(?:passing|green)",
      "the (?:test )?suite passes"
    ],
    check: {
      type: "TESTS",
      command: "auto",
      baseline: "HEAD"
    },
    builtin: true
  },
  {
    id: "app-loads",
    _comment: "Built in: opens your app and checks it answers, shows text and raises no page error.",
    says: [
      "^(?:(?:done|ok|okay|all set|all done)[!,.]?\\s+)?(?:(?:the|your|this)\\s+)?(?:app|application|site|website|page|project|everything|it|that)\\s+(?:is\\s+|now\\s+|is now\\s+)?(?:working|running|loading|loads?|runs?|works?|starts?|opens?|renders?|up(?:\\s+and running)?|live)\\b(?!\\s+(?:with|when|on|in|for|without|if|after|before|faster|quicker|quickly|fast|instantly|slowly|better|more|less|much|twice)\\b)",
      "^(?:it(?:'s| is)|everything(?:'s| is))\\s+(?:now\\s+)?(?:working|running|loading|fine|good)\\b",
      "\\bfix(?:ed|es)\\s+(?:the\\s+|that\\s+|this\\s+|a\\s+|an\\s+|your\\s+)?(?:(?:app|page|site)\\s+)?(?:crash(?:es|ing)?|blank (?:page|screen)|white (?:page|screen)|black (?:page|screen)|empty page|error(?: page)?s?|startup (?:error|crash))\\b",
      "\\b(?:no more|no|zero)\\s+(?:console |page |runtime |js |javascript )?errors?\\b",
      "\\b(?:the )?(?:app|page|site|website)\\s+(?:no longer\\s+)?(?:crash(?:es)?|shows? a blank)\\b.*\\bfixed\\b"
    ],
    check: {
      type: "APP_LOADS"
    },
    builtin: true
  },
  {
    id: "find-and-try",
    _comment: "Built in: looks for the button, link, page or field the AI names, and tries it when that is safe.",
    says: [
      `^(?!.*(?:\\w/\\w|\\w\\.[a-z]{2,4}\\b|\\b(?:components?|handlers?|routes?|endpoints?|api|css|stylesheets?|tests?|functions?|class|classes)\\b))(?=.*(?<![\\w'])(?:added|adds?|created?|creates|built|introduced|includes?|there(?:'s| is| are)|now|fixed|fixes|works?|working|opens?|shows?|showing|displays?|takes?|navigates?|toggles?|appears?|new|loads?|responds?|clicks?|goes|saves)(?![\\w'])).*?(?:(?:the|an?|your|this|its)\\s+)?(?:(?:new|nice|working|small|big|simple|clickable)\\s+)*["\u201C](?<name>[^"\u201C\u201D]{1,40})["\u201D]\\s+(?<kind>button|link|page|tab|toggle|switch|field|input|menu|form|checkbox|drop-?down)\\b`,
      `^(?!.*(?:\\w/\\w|\\w\\.[a-z]{2,4}\\b|\\b(?:components?|handlers?|routes?|endpoints?|api|css|stylesheets?|tests?|functions?|class|classes)\\b))(?=.*(?<![\\w'])(?:added|adds?|created?|creates|built|introduced|includes?|there(?:'s| is| are)|now|fixed|fixes|works?|working|opens?|shows?|showing|displays?|takes?|navigates?|toggles?|appears?|new|loads?|responds?|clicks?|goes|saves)(?![\\w'])).*?(?<![\\w'])(?<kind>button|link|page|tab|toggle|switch|field|input|menu|form|checkbox|drop-?down)\\s+(?:called|named|labell?ed|titled)\\s+["\u201C](?<name>[^"\u201C\u201D]{1,40})["\u201D]`,
      "^(?!.*(?:\\w/\\w|\\w\\.[a-z]{2,4}\\b|\\b(?:components?|handlers?|routes?|endpoints?|api|css|stylesheets?|tests?|functions?|class|classes)\\b))(?=.*(?<![\\w'])(?:added|adds?|created?|creates|built|introduced|includes?|there(?:'s| is| are)|now|fixed|fixes|works?|working|opens?|shows?|showing|displays?|takes?|navigates?|toggles?|appears?|new|loads?|responds?|clicks?|goes|saves)(?![\\w'])).*?(?<![\\w'])(?<kind>button|link|page|tab|toggle|switch|field|input|menu|form|checkbox|drop-?down)\\s+(?:called|named|labell?ed|titled)\\s+(?<name>[\\w-]+)(?![\\w-])",
      "^(?!.*(?:\\w/\\w|\\w\\.[a-z]{2,4}\\b|\\b(?:components?|handlers?|routes?|endpoints?|api|css|stylesheets?|tests?|functions?|class|classes)\\b))(?=.*(?<![\\w'])(?:added|adds?|created?|creates|built|introduced|includes?|there(?:'s| is| are)|now|fixed|fixes|works?|working|opens?|shows?|showing|displays?|takes?|navigates?|toggles?|appears?|new|loads?|responds?|clicks?|goes|saves)(?![\\w'])).*?(?<![\\w'])(?:the|an?|your|this|its)\\s+(?:(?:new|nice|working|small|big|simple|clickable)\\s+)*(?!(?:the|an?|this|that|it|its|your|every|each|all|any|whole|entire|same|other|next|previous|first|last|home|main|landing|index|front|and|or|of|to|with|for|on|in|new)\\b)(?<name>[a-z0-9][\\w'-]*(?:\\s+[a-z0-9][\\w'-]*){0,2}?)\\s+(?<kind>button|link|page|tab|toggle|switch|field|input|menu|form|checkbox|drop-?down)\\b",
      "^(?!.*(?:\\w/\\w|\\w\\.[a-z]{2,4}\\b|\\b(?:components?|handlers?|routes?|endpoints?|api|css|stylesheets?|tests?|functions?|class|classes)\\b))(?:i\\s+)?(?:just\\s+|also\\s+)?(?:added|created|built|fixed|introduced|put in)\\s+(?:(?:the|an?|your|this|its)\\s+)?(?:(?:new|nice|working|small|big|simple|clickable)\\s+)*(?!(?:the|an?|this|that|it|its|your|every|each|all|any|whole|entire|same|other|next|previous|first|last|home|main|landing|index|front|and|or|of|to|with|for|on|in|new)\\b)(?<name>[a-z0-9][\\w'-]*(?:\\s+[a-z0-9][\\w'-]*){0,2}?)\\s+(?<kind>button|link|page|tab|toggle|switch|field|input|menu|form|checkbox|drop-?down)\\b",
      "^(?!.*(?:\\w/\\w|\\w\\.[a-z]{2,4}\\b|\\b(?:components?|handlers?|routes?|endpoints?|api|css|stylesheets?|tests?|functions?|class|classes)\\b))(?!(?:the|an?|this|that|it|its|your|every|each|all|any|whole|entire|same|other|next|previous|first|last|home|main|landing|index|front|and|or|of|to|with|for|on|in|new)\\b)(?<name>[a-z0-9][\\w'-]*)\\s+(?<kind>button|link|page|tab|toggle|switch|field|input|menu|form|checkbox|drop-?down)\\s+(?:now\\s+)?(?:works?|working|opens?|loads?|fixed|is now)\\b"
    ],
    check: {
      type: "FIND_AND_TRY",
      name: "{{name}}",
      kind: "{{kind}}"
    },
    builtin: true
  }
];

// apps/web/src/builtins.ts
var builtinLibrary = parseLibrary(builtins_default);
function withBuiltins(project, on) {
  return on ? [...project, ...builtinLibrary] : project;
}

// apps/web/src/check.ts
function withTestCommand(claim, testCommand) {
  const check = claim.check;
  if (testCommand === null || check?.type !== "TESTS" || check.command !== "auto") return claim;
  return { ...claim, check: { ...check, command: testCommand } };
}
function withChanged(claim, first) {
  const check = claim.check;
  if (first.length === 0 || check?.type !== "APP_LOADS" && check?.type !== "FIND_AND_TRY") return claim;
  return { ...claim, check: { ...check, first } };
}
function changedPagesClaim(changed) {
  return {
    id: "web-changed-pages",
    app: "web",
    source: "tinkr",
    plain: "Pages your AI changed still load",
    check: { type: "CHANGED_PAGES", pages: changed.pages.slice(0, 12), words: changed.words }
  };
}
async function runWebCheck(input) {
  const text = input.text ?? "";
  const { claims: said2, unmatched } = extractClaims(text, "web", input.library);
  const saved = await loadSaved();
  let up = null;
  const appAnswers = async () => {
    up ??= (await resolveAppUrl(process.env.TINKR_WEB_URL ?? "http://localhost:5173", input.run?.probe ?? probeUrl, input.run?.ports ?? FALLBACK_PORTS)).url !== null;
    return up;
  };
  const rerun = [];
  for (const c of savedToClaims(saved, "web", said2)) if (!isBrowserClaim(c) || await appAnswers()) rerun.push(c);
  const own = [];
  let first = [];
  if (said2.length + unmatched.length > 0 || saysDone(text)) {
    const changed = await (input.changed ?? (() => collectChanged(realDeps())))().catch(() => null);
    if (changed && changed.files.length > 0 && (changed.pages.length > 0 || changed.words.length > 0) && await appAnswers()) {
      own.push(changedPagesClaim(changed));
      first = changed.first;
    }
  }
  const claims = [...said2, ...unmatchedToClaims(unmatched, "web"), ...rerun, ...own].map((c) => withTestCommand(c, input.testCommand ?? null));
  try {
    await input.onClaims?.(claims.filter((c) => c.source !== "tinkr"));
  } catch {
  }
  await mkdir10(".tinkr/evidence", { recursive: true });
  const raw = await runWebChecks(claims.map((c) => withChanged(c, first)), input.run);
  const ownIds = new Set(claims.filter((c) => c.source === "tinkr").map((c) => c.id));
  const silent = new Set(raw.filter((r) => r.verdict === "COULDNT_CHECK" && ownIds.has(r.claimId)).map((r) => r.claimId));
  const kept = claims.filter((c) => !silent.has(c.id));
  const results = markRegressions(raw.filter((r) => !silent.has(r.claimId)), kept, saved);
  await writeResults(results, kept, ".tinkr/results-web.json");
  await writeSaved(updateSaved(saved, kept, results, (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, kept);
  const handback = [buildHandback(results, kept), note].filter(Boolean).join("\n\n");
  await writeFile7(".tinkr/handback-web.txt", handback + "\n", "utf-8");
  const lines = claimLines(results, kept);
  const summary = [
    "Tinkr for apps \u2014 checked the agent's own words on the live app",
    `Read from: ${input.source}
`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the agent made no claim Tinkr could read, and no checks are saved yet.",
    "\nResults: .tinkr/results-web.json\n",
    handback
  ].join("\n");
  return { claims: kept, results, handback, summary };
}

// packages/cli/src/bot-gate.ts
import { createHash } from "node:crypto";
import { readdir as readdir3, readFile as readFile12, stat as stat2, mkdir as mkdir11, writeFile as writeFile8 } from "node:fs/promises";
import path16 from "node:path";
var BOT_DIR = ".tinkr/bot-state";
var BOT_SEEN = ".tinkr/bot-seen.json";
var LOG_SEEN = ".tinkr/bot-log-seen.json";
var MAX_FILES2 = 200;
function shouldRunBot(i) {
  if (i.messageHasBotClaim || i.logChanged === true) return true;
  if (!i.folderExists) return false;
  return i.lastSignature !== null && i.signature !== i.lastSignature;
}
function signatureOf2(files) {
  const lines = files.map((f) => `${f.name}:${f.size}:${Math.floor(f.mtimeMs)}`).sort();
  return createHash("sha1").update(lines.join("\n")).digest("hex").slice(0, 16);
}
async function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of await readdir3(dir, { withFileTypes: true }).catch(() => [])) {
    if (out.length >= MAX_FILES2) break;
    const full = path16.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await listFiles(full, base));
    else {
      const s = await stat2(full).catch(() => null);
      if (s) out.push({ name: path16.relative(base, full), size: s.size, mtimeMs: s.mtimeMs });
    }
  }
  return out.slice(0, MAX_FILES2);
}
async function readBotFolder(dir = BOT_DIR) {
  const s = await stat2(dir).catch(() => null);
  if (!s?.isDirectory()) return { folderExists: false, signature: "" };
  return { folderExists: true, signature: signatureOf2(await listFiles(dir)) };
}
async function readLastSignature(file = BOT_SEEN) {
  try {
    const j = JSON.parse(await readFile12(file, "utf-8"));
    return typeof j.signature === "string" ? j.signature : null;
  } catch {
    return null;
  }
}
async function writeLastSignature(signature, file = BOT_SEEN) {
  try {
    await mkdir11(path16.dirname(file), { recursive: true });
    await writeFile8(file, JSON.stringify({ signature }) + "\n", "utf-8");
  } catch {
  }
}
async function readLogChange(files, seenFile = LOG_SEEN) {
  const own = files.filter((f) => !f.file.split(path16.sep).join("/").startsWith(`${BOT_DIR}/`));
  if (own.length === 0) return { signature: "", changed: false };
  const signature = signatureOf2(own.map((f) => ({ name: f.file, size: f.size, mtimeMs: f.mtimeMs })));
  return { signature, changed: signature !== await readLastSignature(seenFile) };
}

// packages/cli/src/engine.ts
var REPORT_PATH = ".tinkr/report.html";
var HANDBACK_PATH = ".tinkr/handback.txt";
var LIBRARY_PATH = "tinkr/checks.json";
function mergedHandback(results, claims) {
  const [header = "", ...rest] = buildHandback(results, claims).split("\n");
  const note = couldntCheckNote(results, claims);
  const score = results.length > 0 ? truthScoreLine(truthScore(results)) : null;
  return [[header, ...score ? [score] : [], ...rest].join("\n"), note].filter(Boolean).join("\n\n");
}
async function runChecks(input) {
  const hasText = input.text !== null && input.text.trim() !== "";
  const saved = await loadSaved();
  const botLibrary = parseLibrary(checks_default);
  const folder = await readBotFolder();
  const botLog = await findBotLog(process.cwd(), input.config.bot?.log).catch(() => null);
  const logs = await readLogChange(botLog?.files ?? []);
  const botRuns = shouldRunBot({
    ...folder,
    logChanged: logs.changed,
    lastSignature: await readLastSignature(),
    messageHasBotClaim: hasText && extractClaims(input.text, "bot", botLibrary).claims.length > 0
  });
  if (input.skipWhenNothing && !hasText && savedToClaims(saved, "web", []).length === 0 && !(botRuns && savedToClaims(saved, "bot", []).length > 0)) {
    if (folder.folderExists) await writeLastSignature(folder.signature);
    return null;
  }
  await mkdir12(".tinkr/evidence", { recursive: true });
  for (const f of ["results-web.json", "results-bot.json", "handback-web.txt", "handback-bot.txt"]) {
    await rm3(path17.join(".tinkr", f), { force: true });
  }
  process.env.TINKR_WEB_URL = input.appUrl ?? input.config.appUrl;
  let library;
  try {
    library = existsSync5(LIBRARY_PATH) ? await loadLibrary(LIBRARY_PATH) : [];
  } catch (e) {
    throw new Error(`${LIBRARY_PATH} has a problem: ${e.message}`);
  }
  library = withBuiltins(library, input.config.builtins);
  const webClaims = [];
  const webResults = [];
  const botClaims = [];
  const botResults = [];
  const web = await runWebCheck({
    library,
    text: hasText ? input.text : null,
    source: input.source,
    testCommand: input.config.testCommand,
    onClaims: (said2) => {
      if (said2.length > 0) void recordChecking(said2);
    }
  });
  webClaims.push(...web.claims);
  webResults.push(...web.results);
  if (folder.folderExists) await writeLastSignature(folder.signature);
  if (logs.signature) await writeLastSignature(logs.signature, LOG_SEEN);
  if (botRuns) {
    const bot = await runBotCheck(botLibrary, (said2) => void recordChecking([...web.claims, ...said2]), hasText ? input.text : null, { log: input.config.bot?.log });
    botClaims.push(...bot.claims);
    botResults.push(...bot.results);
  }
  const { claims, results } = entriesToResults(mergeEntries([...toEntries(webResults, webClaims), ...toEntries(botResults, botClaims)]));
  const byId = new Map(claims.map((c) => [c.id, c]));
  const problems = results.filter((r) => r.verdict === "FAIL" || r.verdict === "MISLEADING").map((r) => {
    const clue2 = r.evidence.find((e) => e.kind === "clue");
    const own = byId.get(r.claimId)?.source === "tinkr";
    return {
      claimId: r.claimId,
      verdict: r.verdict,
      // Tinkr's own check has no AI sentence to quote: it says what it saw instead.
      quote: own ? r.reason : byId.get(r.claimId)?.plain ?? r.claimId,
      ...own ? { own: true } : {},
      ...clue2?.kind === "clue" ? { clue: clue2.text } : {}
    };
  });
  const handback = mergedHandback(results, claims);
  await writeFile9(HANDBACK_PATH, handback + "\n", "utf-8");
  let reportWritten = false;
  let files = [];
  try {
    const names = (await readdir4(".tinkr")).filter((n2) => /^results-.+\.json$/.test(n2)).sort();
    files = await Promise.all(names.map((n2) => readResults(path17.join(".tinkr", n2))));
    await recordHistory(files);
    const url = input.appUrl ?? input.config.appUrl;
    await writeReport(files, { project: path17.basename(process.cwd()), appUrl: url.replace(/^https?:\/\//, ""), fixing: input.fixing }, ".tinkr");
    reportWritten = true;
  } catch {
  }
  await recordDone(files, { fixing: input.fixing });
  const chromiumMissing = results.some((r) => r.reason.includes(CHROMIUM_MISSING));
  const lines = claimLines(results, claims);
  const theirs = results.filter((r) => byId.get(r.claimId)?.source !== "tinkr");
  const allClear = theirs.length > 0 && theirs.every((r) => r.verdict === "PASS") ? theirs.length : 0;
  return {
    claims,
    results,
    problems,
    handback,
    chromiumMissing,
    reportWritten,
    allClear,
    lines: [
      truthScoreLine(truthScore(results)),
      ...lines.length ? lines : ["Nothing to check: no claim Tinkr could read, and no checks are saved yet."]
    ]
  };
}

// packages/cli/src/tools.ts
import { accessSync, constants } from "node:fs";
import path18 from "node:path";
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
function isTinkrCommand(command2) {
  return typeof command2 === "string" && /\btinkr(?:\.mjs)?["']?\s+hook\s+(?:kiro|claude|codex|gemini)\b/.test(command2);
}
var isObject3 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var kiro = {
  name: "kiro",
  hookFile: ".kiro/hooks/tinkr.json",
  skillFile: ".kiro/skills/tinkr/SKILL.md",
  folder: ".kiro",
  binary: "kiro-cli",
  install(file, command2) {
    const all = Array.isArray(file.hooks) ? file.hooks : [];
    const isOurs = (h) => isObject3(h) && isObject3(h.action) && isTinkrCommand(h.action.command);
    const entry = { name: HOOK_NAME, trigger: "Stop", timeout: TIMEOUT_SECONDS, action: { type: "command", command: command2 } };
    const mine = all.filter(isOurs);
    if (mine.length === 1 && JSON.stringify(mine[0]) === JSON.stringify(entry)) return file;
    const others = all.filter((h) => !isOurs(h));
    return { version: "v1", ...file, hooks: [...others, entry] };
  },
  remove(file) {
    if (!Array.isArray(file.hooks)) return file;
    const rest = file.hooks.filter((h) => !isTinkrCommand(isObject3(h) && isObject3(h.action) ? h.action.command : void 0));
    if (rest.length === 0 && Object.keys(file).every((k) => k === "version" || k === "hooks")) return null;
    return { ...file, hooks: rest };
  }
};
function groupedHooks(name, hookFile, folder, event, entry, extra) {
  const strip = (file) => {
    const hooks = isObject3(file.hooks) ? file.hooks : {};
    const groups = Array.isArray(hooks[event]) ? hooks[event] : [];
    const kept = [];
    for (const g of groups) {
      if (!isObject3(g) || !Array.isArray(g.hooks)) {
        kept.push(g);
        continue;
      }
      const inner = g.hooks.filter((h) => !(isObject3(h) && isTinkrCommand(h.command)));
      if (inner.length > 0) kept.push({ ...g, hooks: inner });
    }
    return { groups: kept };
  };
  return {
    name,
    hookFile,
    folder,
    ...extra,
    install(file, command2) {
      const existing = (isObject3(file.hooks) && Array.isArray(file.hooks[event]) ? file.hooks[event] : []).flatMap((g) => isObject3(g) && Array.isArray(g.hooks) ? g.hooks : []).filter((h) => isObject3(h) && isTinkrCommand(h.command));
      if (existing.length === 1 && JSON.stringify(existing[0]) === JSON.stringify(entry(command2))) return file;
      const { groups } = strip(file);
      const hooks = isObject3(file.hooks) ? file.hooks : {};
      return { ...file, hooks: { ...hooks, [event]: [...groups, { hooks: [entry(command2)] }] } };
    },
    remove(file) {
      const { groups } = strip(file);
      const hooks = { ...isObject3(file.hooks) ? file.hooks : {} };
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
  (command2) => ({ type: "command", command: command2, timeout: TIMEOUT_SECONDS }),
  { skillFile: ".claude/skills/tinkr/SKILL.md", binary: "claude" }
);
var codex = groupedHooks(
  "codex",
  ".codex/hooks.json",
  ".codex",
  "Stop",
  (command2) => ({ type: "command", command: command2, timeout: TIMEOUT_SECONDS }),
  { skillFile: ".agents/skills/tinkr/SKILL.md", binary: null, homeFolder: ".codex" }
);
var gemini = groupedHooks(
  "gemini",
  ".gemini/settings.json",
  ".gemini",
  "AfterAgent",
  (command2) => ({ name: "tinkr", type: "command", command: command2, timeout: TIMEOUT_SECONDS * 1e3 }),
  { skillFile: ".agents/skills/tinkr/SKILL.md", binary: "gemini" }
);
var TOOL_DEFS = { kiro, claude, codex, gemini };
function onPath(bin, env = process.env) {
  const exts = process.platform === "win32" ? (env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (env.PATH ?? "").split(path18.delimiter).filter(Boolean)) {
    for (const ext of exts) {
      try {
        accessSync(path18.join(dir, bin + ext), constants.X_OK);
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
    return deps.exists(path18.join(deps.cwd, t.folder)) || t.binary !== null && deps.which(t.binary) || t.homeFolder !== void 0 && deps.exists(path18.join(deps.home, t.homeFolder));
  });
}

// packages/cli/src/check.ts
import { mkdir as mkdir13, readFile as readFile13, writeFile as writeFile10 } from "node:fs/promises";
async function messageFileProblem(file) {
  try {
    await readFile13(file);
    return null;
  } catch (e) {
    const code = e.code;
    const why = code === "ENOENT" || code === "ENOTDIR" ? "no such file" : code === "EISDIR" ? "it is a folder, not a file" : code === "EACCES" || code === "EPERM" ? "permission denied" : "it could not be opened";
    return `Can't read ${file}: ${why}.`;
  }
}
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
  if (summary.reportWritten) out.push(`Report: ${REPORT_PATH} (open it with: ${cmd("report")})`);
  const alert = alertText({ mode: config.alerts, problems: summary.problems, total: summary.allClear, fixing: false });
  if (alert) {
    await mkdir13(".tinkr", { recursive: true });
    await writeFile10(".tinkr/last-alert.txt", alert + "\n", "utf-8");
    await (opts.alert ?? ((t) => sendAlert(t, (b) => onPath(b))))(alert);
  }
  return out;
}

// packages/cli/src/companion.ts
import { spawn, spawnSync } from "node:child_process";
import { existsSync as existsSync6 } from "node:fs";
import { mkdir as mkdir14, readFile as readFile14, rm as rm4, writeFile as writeFile11 } from "node:fs/promises";
import path19 from "node:path";
import { fileURLToPath } from "node:url";
var ELECTRON = "electron@33.2.1";
var PID_PATH = ".tinkr/companion.pid";
var command = () => cmd("companion");
function findMain(from = import.meta.url) {
  const here = path19.dirname(fileURLToPath(from));
  for (const rel of ["../packages/companion/main.cjs", "../../companion/main.cjs"]) {
    const file = path19.resolve(here, rel);
    if (existsSync6(file)) return file;
  }
  return null;
}
function launchCommand(platform, main2, project) {
  return {
    file: platform === "win32" ? "npx.cmd" : "npx",
    args: ["--yes", ELECTRON, main2, `--project=${project}`]
  };
}
var defaultAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
};
function defaultCommandOf(pid) {
  if (process.platform === "win32") return null;
  const r = spawnSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf-8" });
  return r.status === 0 ? r.stdout.trim() : null;
}
function defaultLaunch(file, args, cwd) {
  const child = spawn(file, args, { cwd, detached: true, stdio: "ignore", windowsHide: true, shell: process.platform === "win32" });
  child.on("error", () => void 0);
  child.unref();
  return child.pid;
}
function defaultKill(pid, group) {
  if (group && process.platform !== "win32") {
    try {
      process.kill(-pid, "SIGTERM");
      return;
    } catch {
    }
  }
  process.kill(pid, "SIGTERM");
}
var looksLikeCompanion = (command2) => command2 === null || /electron|npx|npm exec|tinkr/i.test(command2);
async function readPid(cwd) {
  try {
    const n2 = Number.parseInt((await readFile14(path19.join(cwd, PID_PATH), "utf-8")).trim(), 10);
    return Number.isInteger(n2) && n2 > 1 ? n2 : null;
  } catch {
    return null;
  }
}
async function runningPid(cwd, deps = {}) {
  const pid = await readPid(cwd);
  if (pid === null) return null;
  if ((deps.isAlive ?? defaultAlive)(pid) && looksLikeCompanion((deps.commandOf ?? defaultCommandOf)(pid))) return pid;
  await rm4(path19.join(cwd, PID_PATH), { force: true });
  return null;
}
async function startCompanion(cwd, deps = {}) {
  if (await runningPid(cwd, deps) !== null) {
    return { started: false, line: `The Tinkr companion is already running for this project. To stop it, run: ${command()} stop` };
  }
  const main2 = deps.main === void 0 ? findMain() : deps.main;
  if (main2 === null) return { started: false, line: "Couldn't find the companion files. Reinstall Tinkr and try again." };
  const cmd2 = launchCommand(deps.platform ?? process.platform, main2, cwd);
  let pid;
  try {
    pid = (deps.launch ?? defaultLaunch)(cmd2.file, cmd2.args, cwd);
  } catch {
    pid = void 0;
  }
  if (pid === void 0) return { started: false, line: "Couldn't start the companion. Is Node's npx on your PATH?" };
  await mkdir14(path19.join(cwd, ".tinkr"), { recursive: true });
  await writeFile11(path19.join(cwd, PID_PATH), `${pid}
`, "utf-8");
  return {
    started: true,
    line: `The Tinkr island is starting. It will appear in the bottom-right corner of your screen (the first start downloads Electron, so give it a minute). To stop it, run: ${command()} stop`
  };
}
async function stopCompanion(cwd, deps = {}) {
  const pid = await runningPid(cwd, deps);
  if (pid === null) return "The Tinkr companion isn't running for this project.";
  try {
    (deps.kill ?? defaultKill)(pid, true);
  } catch {
    await rm4(path19.join(cwd, PID_PATH), { force: true });
    return "The Tinkr companion had already stopped.";
  }
  await rm4(path19.join(cwd, PID_PATH), { force: true });
  return "Stopped the Tinkr companion.";
}
function ensureCompanion(cwd, deps = {}) {
  void startCompanion(cwd, deps).catch(() => void 0);
}

// packages/cli/src/doctor.ts
import { existsSync as existsSync7 } from "node:fs";
import { readFile as readFile15 } from "node:fs/promises";
import path20 from "node:path";
var ok = (text) => `ok       ${text}`;
var bad = (text) => `PROBLEM  ${text}`;
var info = (text) => `info     ${text}`;
function diagnose(f) {
  const lines = [];
  let fine = true;
  const problem = (text) => {
    fine = false;
    lines.push(bad(text));
  };
  const major = Number(f.node.split(".")[0]);
  if (major >= 20) lines.push(ok(`Node ${f.node} (Tinkr needs 20 or newer).`));
  else problem(`Node ${f.node} is too old. Tinkr needs Node 20 or newer.`);
  if (!f.configFound) lines.push(info(`No tinkr/config.json yet, so Tinkr guesses your app is at ${f.appUrl}. Run: ${cmd("init")}`));
  if (f.answering === f.appUrl) lines.push(ok(`Your app answers at ${f.appUrl}.`));
  else if (f.answering) lines.push(ok(`Your app isn't answering at ${f.appUrl}, but something answers at ${f.answering}, so Tinkr uses that. Set "appUrl" in tinkr/config.json to stop this.`));
  else problem(`Nothing answers at ${f.appUrl} or on the usual ports (${f.tried.map((t) => t.replace("http://localhost:", "")).join(", ")}). Start your app (for example: npm run dev).`);
  if (f.chromium) lines.push(ok("Chromium is installed."));
  else problem(CHROMIUM_MISSING);
  const installed = f.hooks.filter((h) => h.command !== null);
  if (installed.length === 0) problem(`No AI tool hook is installed in this project. Run: ${cmd("init")}`);
  for (const h of installed) {
    const where = `${AGENT_NAME[h.tool]} (${TOOL_DEFS[h.tool].hookFile})`;
    if (h.runs) lines.push(ok(`${where}: the hook runs "${h.command}".`));
    else problem(`${where}: the hook runs "${h.command}", but ${h.why ?? "that doesn't run here"}. Run: ${cmd("init")}`);
  }
  if (f.botLog === null) lines.push(info("No assistant log found, so Tinkr for AI assistants stays quiet. (It looks in logs/, .logs/, transcripts/ and .tinkr/bot-state/.)"));
  else lines.push(ok(`Assistant log found: ${f.botLog.join(", ")}.`));
  lines.push(info(`The companion island is ${f.companion ? "on" : "off"} (the "companion" setting in tinkr/config.json).`));
  lines.push("", fine ? "All good. Tinkr is ready." : "Tinkr isn't ready yet. Fix the PROBLEM lines above.");
  return { lines, ok: fine };
}
function hookRuns(command2, exists, which) {
  const words4 = command2.match(/"[^"]*"|\S+/g)?.map((w2) => w2.replace(/^"|"$/g, "")) ?? [];
  const first = words4[0] ?? "";
  if (first === "node") {
    const file = words4[1] ?? "";
    return exists(file) ? { runs: true } : { runs: false, why: `${file || "the file"} doesn't exist` };
  }
  if (first === "npx") return which("npx") ? { runs: true } : { runs: false, why: "npx isn't on your PATH" };
  if (first === "tinkr") return which("tinkr") ? { runs: true } : { runs: false, why: "tinkr isn't on your PATH" };
  return exists(first) || which(first) ? { runs: true } : { runs: false, why: `${first || "it"} wasn't found` };
}
async function commandOf(cwd, tool) {
  try {
    const text = await readFile15(path20.join(cwd, TOOL_DEFS[tool].hookFile), "utf-8");
    const found = [];
    JSON.parse(text, (_k, v) => {
      if (typeof v === "string" && isTinkrCommand(v)) found.push(v);
      return v;
    });
    return found[0] ?? null;
  } catch {
    return null;
  }
}
async function gatherFacts(cwd) {
  const config = await loadConfig(cwd);
  const resolved = await resolveAppUrl(config.appUrl, probeUrl, FALLBACK_PORTS);
  const hooks = [];
  for (const tool of TOOL_NAMES) {
    const command2 = await commandOf(cwd, tool);
    hooks.push({ tool, file: TOOL_DEFS[tool].hookFile, command: command2, ...command2 ? hookRuns(command2, existsSync7, (b) => onPath(b)) : { runs: false } });
  }
  const log2 = await findBotLog(cwd, config.bot?.log).catch(() => null);
  return {
    node: process.versions.node,
    appUrl: config.appUrl,
    answering: resolved.url,
    tried: resolved.tried,
    chromium: await chromiumInstalled(),
    hooks,
    botLog: log2 ? log2.files.map((f) => f.file) : null,
    companion: config.companion === true,
    configFound: existsSync7(path20.join(cwd, "tinkr/config.json"))
  };
}
async function runDoctor(cwd) {
  return diagnose(await gatherFacts(cwd));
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
  companion   Start the tiny Tinkr island in a corner of your screen. It watches your AI work,
              checks what it says, and a crew member comes out when something is wrong.
              Runs until you stop it.
                companion stop                     stop the island
  doctor      Check this project is ready: your app answers, Chromium is installed, the hooks
              point at a Tinkr that runs, Node is new enough. Exits 1 when something is wrong.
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
If Chromium is missing, run: npx playwright@1.63 install chromium
`;

// packages/cli/src/hook.ts
import { existsSync as existsSync8, statSync } from "node:fs";
import { mkdir as mkdir15, readFile as readFile16, writeFile as writeFile12 } from "node:fs/promises";

// packages/cli/src/adapters.ts
var isObject4 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var str = (v) => typeof v === "string" && v.trim() !== "" ? v : null;
function parseInput(tool, raw) {
  const j = isObject4(raw) ? raw : {};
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
    const j = JSON.parse(await readFile16(ATTEMPTS_PATH, "utf-8"));
    return {
      attempts: Number.isInteger(j.attempts) && j.attempts >= 0 ? j.attempts : 0,
      signature: typeof j.signature === "string" ? j.signature : ""
    };
  } catch {
    return { attempts: 0, signature: "" };
  }
}
async function writeAttempts(attempts, signature) {
  await mkdir15(".tinkr", { recursive: true });
  await writeFile12(ATTEMPTS_PATH, JSON.stringify({ attempts, signature }) + "\n", "utf-8");
}
var plural = (n2) => `${n2} problem${n2 === 1 ? "" : "s"}`;
async function runHook(tool, deps) {
  try {
    let raw = {};
    try {
      raw = deps.stdin.trim() === "" ? {} : JSON.parse(deps.stdin);
    } catch {
      raw = {};
    }
    const input = parseInput(tool, raw);
    const dir = input.cwd !== null && existsSync8(input.cwd) && statSync(input.cwd).isDirectory() ? input.cwd : deps.cwd;
    process.chdir(dir);
    let message2 = input.message;
    let source = `the ${AGENT_NAME[tool]} message`;
    if (message2 === null && tool === "kiro" && input.sessionId !== null) {
      message2 = await (deps.readKiro ?? ((id) => fromKiroSession(id, deps.home)))(input.sessionId);
      source = `Kiro session ${input.sessionId}`;
    }
    const config = await loadConfig(dir);
    if (config.companion === true) {
      try {
        (deps.startCompanion ?? ensureCompanion)(dir);
      } catch {
      }
    }
    const summary = await (deps.run ?? runChecks)({ config, text: message2, source, skipWhenNothing: true, fixing: true });
    if (!summary) return respond(tool, { kind: "allow" });
    const before = await readAttempts();
    const guard = decide({
      problems: summary.problems,
      attempts: before.attempts,
      lastSignature: before.signature,
      stopHookActive: input.stopHookActive
    });
    await writeAttempts(guard.nextAttempts, guard.signature);
    if (guard.action !== "continue" && summary.problems.length > 0) await setStatusFixing(false);
    const text = alertText({
      mode: config.alerts,
      problems: summary.problems,
      total: summary.allClear,
      fixing: guard.action === "continue",
      gaveUp: guard.reason === "max-tries" || guard.reason === "same-problems" ? guard.reason : void 0
    });
    if (text) {
      await writeFile12(".tinkr/last-alert.txt", text + "\n", "utf-8").catch(() => void 0);
      await (deps.alert ?? ((t) => sendAlert(t, (b) => onPath(b))))(text).catch(() => void 0);
    }
    if (guard.action === "continue") {
      return respond(tool, { kind: "continue", handback: `${summary.handback.trim()}

${INSTRUCTIONS}` });
    }
    const n2 = summary.problems.length;
    const notes = [];
    if (guard.reason === "max-tries") notes.push(`Tinkr still sees ${plural(n2)} after 3 tries, so it let the agent stop. Report: ${REPORT_PATH}`);
    if (guard.reason === "same-problems") notes.push(`Tinkr sees the same ${plural(n2)} as last time, so it let the agent stop. Report: ${REPORT_PATH}`);
    if (summary.chromiumMissing) notes.push(CHROMIUM_MISSING);
    return respond(tool, { kind: "allow", note: notes.join("\n") || void 0 });
  } catch (e) {
    return respond(tool, { kind: "allow", note: `Tinkr hit a problem and let the agent stop: ${e.message}` });
  }
}

// packages/cli/src/init.ts
import { existsSync as existsSync9 } from "node:fs";
import { mkdir as mkdir16, readFile as readFile17, rm as rm5, rmdir, writeFile as writeFile13 } from "node:fs/promises";
import path21 from "node:path";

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
    return await readFile17(file, "utf-8");
  } catch {
    return null;
  }
}
async function writeIfChanged(file, content) {
  if (await readText2(file) === content) return false;
  await mkdir16(path21.dirname(file), { recursive: true });
  await writeFile13(file, content, "utf-8");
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
  if (existsSync9(path21.join(cwd, CONFIG_PATH))) {
    lines.push(`${CONFIG_PATH}: kept as it is`);
  } else {
    await writeConfig(cwd, { ...config, companion: true });
    lines.push(`${CONFIG_PATH}: created (app ${config.appUrl}, tests ${config.testCommand ?? "none found"})`);
  }
  const checksFile = path21.join(cwd, "tinkr/checks.json");
  if (existsSync9(checksFile)) lines.push("tinkr/checks.json: kept as it is");
  else {
    await writeIfChanged(checksFile, seedChecks(config));
    lines.push("tinkr/checks.json: created with examples");
  }
  const readmeFile = path21.join(cwd, "tinkr/README.md");
  if (!existsSync9(readmeFile)) await writeIfChanged(readmeFile, SEED_README);
  const ignoreFile = path21.join(cwd, ".gitignore");
  const ignore = await readText2(ignoreFile);
  if (ignore === null || !ignore.split(/\r?\n/).some((l) => l.trim() === GITIGNORE_LINE || l.trim() === ".tinkr")) {
    const base = ignore === null ? "" : ignore.endsWith("\n") || ignore === "" ? ignore : ignore + "\n";
    await writeFile13(ignoreFile, `${base}${GITIGNORE_LINE}
`, "utf-8");
    lines.push(`.gitignore: added ${GITIGNORE_LINE}`);
  }
  let tools2 = opts.tools;
  let detectedNote = "";
  if (!tools2 || tools2.length === 0) {
    const found = detectTools({ cwd, home: opts.home, which, exists: existsSync9 });
    tools2 = found.length > 0 ? found : [...TOOL_NAMES];
    detectedNote = found.length > 0 ? "" : "no AI tool found, so all four are set up";
  }
  if (detectedNote) lines.push(detectedNote);
  for (const name of TOOL_NAMES.filter((n2) => tools2.includes(n2))) {
    const def = TOOL_DEFS[name];
    const label = AGENT_NAME[name];
    const hookPath = path21.join(cwd, def.hookFile);
    const parsed = await readJsonFile(hookPath);
    if (!parsed.ok) {
      lines.push(`${label}: left alone, ${def.hookFile} is not valid JSON. Fix it and run init again.`);
      continue;
    }
    const next = def.install(parsed.json ?? {}, hookCommand(name, opts.commandPrefix));
    const hookChanged = await writeIfChanged(hookPath, asJson(next));
    const skillChanged = await writeIfChanged(path21.join(cwd, def.skillFile), SKILL_MD);
    const where = `${def.hookFile} and ${def.skillFile}`;
    lines.push(
      hookChanged || skillChanged ? `${label}: added the ${name === "gemini" ? "AfterAgent" : "Stop"} hook and the skill (${where})` : `${label}: already set up (${where})`
    );
    if (name === "codex") lines.push("Codex: it will ask you to trust the new hook once. Say yes.");
  }
  lines.push(`Next: start your app, then run: ${cmd("check")}`);
  lines.push(`The Tinkr island will appear in the bottom-right corner of your screen the first time your AI finishes. To see it now, run: ${cmd("companion")}`);
  return lines;
}
async function runUninstall(cwd) {
  const lines = [];
  for (const name of TOOL_NAMES) {
    const def = TOOL_DEFS[name];
    const hookPath = path21.join(cwd, def.hookFile);
    const parsed = await readJsonFile(hookPath);
    if (!parsed.ok || parsed.json === null) continue;
    const before = asJson(parsed.json);
    const next = def.remove(parsed.json);
    if (next === null) {
      await rm5(hookPath, { force: true });
      lines.push(`${AGENT_NAME[name]}: removed ${def.hookFile}`);
    } else if (asJson(next) !== before) {
      await writeFile13(hookPath, asJson(next), "utf-8");
      lines.push(`${AGENT_NAME[name]}: removed the Tinkr hook from ${def.hookFile}`);
    }
  }
  const seen = /* @__PURE__ */ new Set();
  for (const name of TOOL_NAMES) {
    const file = TOOL_DEFS[name].skillFile;
    if (seen.has(file)) continue;
    seen.add(file);
    const full = path21.join(cwd, file);
    const text = await readText2(full);
    if (text === null || !/^---\s*\nname:\s*tinkr\s*\n/.test(text)) continue;
    await rm5(full, { force: true });
    await rmdir(path21.dirname(full)).catch(() => void 0);
    lines.push(`removed ${file}`);
  }
  if (lines.length === 0) lines.push("Nothing to remove: Tinkr's hooks and skill files were not found.");
  else lines.push("Kept tinkr/ and .tinkr/.");
  return lines;
}

// packages/cli/src/report-cmd.ts
import { spawn as spawn2 } from "node:child_process";
import { existsSync as existsSync10 } from "node:fs";
import path22 from "node:path";
function openCommand(platform, file) {
  if (platform === "darwin") return { file: "open", args: [file] };
  if (platform === "win32") return { file: "cmd", args: ["/c", "start", "", file] };
  return { file: "xdg-open", args: [file] };
}
function runReport(cwd) {
  const file = path22.resolve(cwd, REPORT_PATH);
  if (!existsSync10(file)) return { ok: false, line: `No report yet (${REPORT_PATH}). Run: ${cmd("check")}` };
  const cmd2 = openCommand(process.platform, file);
  try {
    const child = spawn2(cmd2.file, cmd2.args, { detached: true, stdio: "ignore" });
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
function commandPrefix(env, local2) {
  if (env.TINKR_BIN) return env.TINKR_BIN;
  if (!local2) return void 0;
  const file = fileURLToPath2(import.meta.url);
  return `node ${/[\s"'$`\\]/.test(file) ? JSON.stringify(file) : file}`;
}
async function main(argv) {
  setHow(howRun({ env: process.env, script: process.argv[1] ?? "", onPath: (b) => onPath(b) }));
  const args = parseArgs(argv);
  if (args.error) {
    await write(process.stderr, args.error + "\n");
    return 1;
  }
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
      let tools2;
      if (args.values.tools !== void 0) {
        const asked = args.values.tools.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
        const bad2 = asked.filter((t) => !isToolName(t));
        if (bad2.length > 0) {
          await write(process.stderr, `Unknown tool: ${bad2.join(", ")}. Use any of: ${TOOL_NAMES.join(", ")}.
`);
          return 1;
        }
        tools2 = asked;
      }
      await out(await runInit({ cwd, home: homedir(), tools: tools2, commandPrefix: commandPrefix(process.env, args.switches.has("local")) }));
      return 0;
    }
    case "uninstall":
      await out(await runUninstall(cwd));
      return 0;
    case "check": {
      const problem = args.values.message === void 0 ? null : await messageFileProblem(args.values.message);
      if (problem) {
        await write(process.stderr, problem + "\n");
        return 1;
      }
      await out(await runCheck({ cwd, message: args.values.message, appUrl: args.values["app-url"] }));
      return 0;
    }
    case "companion":
      if (args.positional[0] === "stop") await out([await stopCompanion(cwd)]);
      else if (args.positional.length > 0) {
        await write(process.stderr, `Unknown option: ${args.positional[0]}. Use: ${cmd("companion")}, or ${cmd("companion stop")}.
`);
        return 1;
      } else await out([(await startCompanion(cwd)).line]);
      return 0;
    case "doctor": {
      const r = await runDoctor(cwd);
      await out(r.lines);
      return r.ok ? 0 : 1;
    }
    case "report": {
      const r = runReport(cwd);
      await write(r.ok ? process.stdout : process.stderr, r.line + "\n");
      return r.ok ? 0 : 1;
    }
    case "hook": {
      const tool = args.positional[0];
      if (!tool || !isToolName(tool)) {
        await write(process.stderr, `${cmd("hook")} needs a tool: ${TOOL_NAMES.join(", ")}.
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
