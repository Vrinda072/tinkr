// Electron entry point: `electron packages/companion/main.cjs --project=<folder>`.
// Plain CommonJS so any Electron version can start it; the real work is in src/app.js (an ES module).
"use strict";

const electron = require("electron");

import("./src/app.js")
  .then((app) => app.start(electron, process.argv))
  .catch((error) => {
    console.error("Tinkr companion could not start:", error);
    electron.app.exit(1);
  });
