// Files the CLI carries inside itself. In development they are read from the repo;
// scripts/build.mjs replaces this whole module with string literals, so the bundle reads nothing.

import { readFileSync } from "node:fs";

export const SKILL_MD: string = readFileSync(new URL("../../../skills/tinkr/SKILL.md", import.meta.url), "utf-8");
