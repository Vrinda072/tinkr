// State checker: compares what a bot claimed against the state it actually
// left behind (a JSON store plus its tool-call log). Read-only, no browser
// (spec Phase 3, R7.2). File paths are relative to the repo root (the
// process cwd); absolute paths also work, which the tests use.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { botClues } from "./clues.js";
import type {
  CheckContext,
  Checker,
  Claim,
  EvidenceItem,
  Observation,
} from "@tinkr/verifier";

const BotStateCheckSchema = z.object({
  type: z.literal("BOT_STATE"),
  reminderId: z.string().min(1),
  expectedField: z.string().min(1),
  expectedValue: z.string(),
  storeFile: z.string().min(1),
  logFile: z.string().min(1),
});

const StoreSchema = z.array(z.record(z.unknown()));

const LogLineSchema = z.object({
  tool: z.string(),
  args: z.record(z.unknown()).default({}),
  turn: z.number().optional(),
});

function zodMessage(error: z.ZodError): string {
  return error.issues
    .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
    .join("; ");
}

async function readText(file: string): Promise<string> {
  return readFile(path.resolve(process.cwd(), file), "utf-8");
}

interface ToolCall {
  tool: string;
  args: Record<string, unknown>;
}

// Last tool call in the log that touched this reminder. Undefined when the log has no matching call.
function lastToolCall(logText: string, reminderId: string): ToolCall | undefined {
  let found: ToolCall | undefined;
  for (const line of logText.split("\n")) {
    if (!line.trim()) continue;
    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      continue; // skip a malformed line; never crash on log noise
    }
    const parsed = LogLineSchema.safeParse(json);
    if (!parsed.success) continue;
    if (parsed.data.args.id !== reminderId) continue;
    found = { tool: parsed.data.tool, args: parsed.data.args };
  }
  return found;
}

function callLine(call: ToolCall): string {
  const { id: _id, ...rest } = call.args;
  const args = Object.entries(rest)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(", ");
  return `tool call: ${call.tool}({ ${args} })`;
}

export const stateChecker: Checker = {
  kind: "bot-state",

  canCheck(claim: Claim): boolean {
    return (
      claim.app === "bot" &&
      typeof claim.check === "object" &&
      claim.check !== null &&
      (claim.check as { type?: unknown }).type === "BOT_STATE"
    );
  },

  async observe(claim: Claim, _ctx: CheckContext): Promise<Observation> {
    const parsed = BotStateCheckSchema.safeParse(claim.check);
    if (!parsed.success) {
      throw new Error(`invalid BOT_STATE check: ${zodMessage(parsed.error)}`);
    }
    const check = parsed.data;

    // A missing or unreadable store is outside the claim: throw so the
    // verifier records COULDNT_CHECK instead of a made-up FAIL.
    const store = StoreSchema.parse(JSON.parse(await readText(check.storeFile)));
    const logText = await readText(check.logFile).catch(() => "");

    const entry = store.find((r) => r.id === check.reminderId);
    if (!entry) {
      return {
        claimId: claim.id,
        ok: false,
        items: [{ kind: "log", text: "reminder id not found in store" }],
      };
    }

    const actual = String(entry[check.expectedField] ?? "(missing)");
    const items: EvidenceItem[] = [
      {
        kind: "value",
        label: `reminder ${check.expectedField}`,
        expected: check.expectedValue,
        actual,
      },
    ];
    const ok = actual === check.expectedValue;

    if (!ok) {
      const call = lastToolCall(logText, check.reminderId);
      if (call) items.push({ kind: "log", text: callLine(call) });
      const logged = call?.args[check.expectedField];
      items.push(...botClues({
        field: check.expectedField,
        expected: check.expectedValue,
        actual,
        call: call ? { tool: call.tool, value: logged === undefined ? undefined : String(logged) } : undefined,
      }));
    }

    return { claimId: claim.id, ok, items };
  },
};
