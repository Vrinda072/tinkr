// The check library: one JSON file per app (apps/<app>/checks.json).
// An entry says which sentences it matches ("says" regexes, case-insensitive) and which
// check to run. Named capture groups in a regex fill {{name}} placeholders in the check.

import { readFile } from "node:fs/promises";
import { z } from "zod";

export const LibraryEntrySchema = z.object({
  id: z.string().min(1).regex(/^[a-z0-9][a-z0-9-]*$/, "id must be lowercase letters, digits and dashes"),
  says: z.array(z.string().min(1)).min(1),
  check: z.record(z.unknown()),
  /** Built-in entries may only claim a sentence that is about the app (see subject.ts). */
  builtin: z.boolean().optional(),
});
export const LibrarySchema = z.array(LibraryEntrySchema);

export type LibraryEntry = z.infer<typeof LibraryEntrySchema>;
export type Library = LibraryEntry[];

/** Parse and validate a library. Throws on a bad shape or a regex that does not compile. */
export function parseLibrary(json: unknown): Library {
  const library = LibrarySchema.parse(json);
  const seen = new Set<string>();
  for (const entry of library) {
    if (seen.has(entry.id)) throw new Error(`duplicate library id: ${entry.id}`);
    seen.add(entry.id);
    for (const pattern of entry.says) {
      try {
        new RegExp(pattern, "i");
      } catch (e) {
        throw new Error(`bad regex in "${entry.id}": ${pattern} (${(e as Error).message})`);
      }
    }
  }
  return library;
}

export async function loadLibrary(path: string): Promise<Library> {
  return parseLibrary(JSON.parse(await readFile(path, "utf-8")));
}

const PLACEHOLDER = /\{\{(\w+)\}\}/g;

/** Replace {{name}} in every string of `value`. Returns null if a name has no captured value. */
export function fillPlaceholders(value: unknown, groups: Record<string, string | undefined>): unknown {
  let missing = false;
  const fill = (v: unknown): unknown => {
    if (typeof v === "string") {
      return v.replace(PLACEHOLDER, (_all, name: string) => {
        const got = groups[name];
        if (got === undefined) missing = true;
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

/** First entry (in library order) with a "says" regex that matches, and its filled-in check. */
export function matchEntry(
  clean: string,
  library: Library,
  accept: (entry: LibraryEntry) => boolean = () => true,
): { entry: LibraryEntry; check: unknown; groups: Record<string, string | undefined> } | null {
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
