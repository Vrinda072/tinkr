// The built-in check library: checks that work on any web app, with no setup. It has the same shape as
// tinkr/checks.json and is used after it, so a project's own checks always win.

import { parseLibrary } from "@tinkr/claims";
import type { Library } from "@tinkr/claims";
import builtins from "../builtins.json";

export const builtinLibrary: Library = parseLibrary(builtins);

/** The project's checks first, then the built-ins when they are on. */
export function withBuiltins(project: Library, on: boolean): Library {
  return on ? [...project, ...builtinLibrary] : project;
}
