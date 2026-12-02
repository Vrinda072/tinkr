// The report page template. In development it is read from template.html next to this file;
// scripts/build.mjs replaces this whole module with the HTML as a string, so the bundled CLI
// reads nothing from disk.

import { readFileSync } from "node:fs";

export const TEMPLATE: string = readFileSync(new URL("./template.html", import.meta.url), "utf-8");
