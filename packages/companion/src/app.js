// The Electron side: one transparent strip along the bottom of the screen, a tray icon, and the two watchers.
// `electron` is handed in by main.cjs, so this file imports nothing from Electron.

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { starPng } from "./icon.js";
import { projectFromArgv, stripBounds } from "./paths.js";
import { watchProject, watchStatus } from "./watch.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

/** file: URLs of the three.js files, found the way the report finds them (node_modules, never the network). */
export function threeImports() {
  try {
    const main = createRequire(import.meta.url).resolve("three"); // .../three/build/three.cjs
    const base = path.dirname(path.dirname(main));
    const files = {
      three: "build/three.module.min.js",
      "three/addons/geometries/RoundedBoxGeometry.js": "examples/jsm/geometries/RoundedBoxGeometry.js",
    };
    const imports = {};
    for (const [name, rel] of Object.entries(files)) {
      const file = path.join(base, rel);
      if (!fs.existsSync(file)) return null;
      imports[name] = pathToFileURL(file).href;
    }
    return { imports };
  } catch {
    return null;
  }
}

export function start(electron, argv) {
  const { app, BrowserWindow, Tray, Menu, nativeImage, screen, ipcMain, shell } = electron;
  const project = path.resolve(projectFromArgv(argv) ?? process.cwd());
  const pidFile = path.join(project, ".tinkr", "companion.pid");
  const reportFile = path.join(project, ".tinkr", "report.html");
  let win = null, tray = null, crewShown = true, soundOn = false;
  let stopFiles = () => undefined, stopStatus = () => undefined;

  const send = (channel, payload) => { if (win && !win.isDestroyed()) win.webContents.send(channel, payload); };
  const openReport = () => { if (fs.existsSync(reportFile)) shell.openExternal(pathToFileURL(reportFile).href).catch(() => undefined); };

  ipcMain.on("tinkr:paths", (event) => { event.returnValue = threeImports(); });
  ipcMain.on("tinkr:interactive", (_e, on) => {
    if (win && !win.isDestroyed() && crewShown) win.setIgnoreMouseEvents(on !== true, { forward: true });
  });
  ipcMain.on("tinkr:open-report", openReport);

  function place() {
    if (win && !win.isDestroyed()) win.setBounds(stripBounds(screen.getPrimaryDisplay().workArea));
  }

  function createWindow() {
    win = new BrowserWindow({
      ...stripBounds(screen.getPrimaryDisplay().workArea),
      frame: false, transparent: true, hasShadow: false, resizable: false, movable: false, skipTaskbar: true,
      focusable: false, alwaysOnTop: true, show: false, backgroundColor: "#00000000",
      webPreferences: {
        preload: path.join(root, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false,
        autoplayPolicy: "no-user-gesture-required",
      },
    });
    win.setAlwaysOnTop(true, "screen-saver");
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    win.setIgnoreMouseEvents(true, { forward: true });
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.loadFile(path.join(root, "renderer", "index.html"));
    win.webContents.on("did-finish-load", () => win.showInactive());
  }

  /** The page's script is running and listening (it loads after did-finish-load): now send what is already known. */
  let started = false;
  ipcMain.on("tinkr:ready", () => {
    if (started) return;
    started = true;
    send("tinkr:sound", soundOn);
    try { send("tinkr:status", { raw: JSON.parse(fs.readFileSync(path.join(project, ".tinkr", "status.json"), "utf-8")), initial: true }); } catch { /* none yet */ }
    stopStatus = watchStatus(project, (raw) => send("tinkr:status", { raw, initial: false })).stop;
    stopFiles = watchProject(project, () => send("tinkr:files", Date.now()));
    if (process.env.TINKR_COMPANION_SHOT) screenshotLater(process.env.TINKR_COMPANION_SHOT);
  });

  /** Developer check: save a PNG of the strip after a few seconds, then quit. Set TINKR_COMPANION_SHOT=<file>. */
  function screenshotLater(file) {
    const wait = Number(process.env.TINKR_COMPANION_SHOT_MS) || 4000;
    setTimeout(async () => {
      try { fs.writeFileSync(file, (await win.webContents.capturePage()).toPNG()); } catch { /* nothing to save */ }
      app.quit();
    }, wait);
  }

  function menu() {
    return Menu.buildFromTemplate([
      { label: "Show the report", click: openReport },
      {
        label: crewShown ? "Hide the crew" : "Show the crew",
        click: () => {
          crewShown = !crewShown;
          if (crewShown) win.showInactive(); else win.hide();
          tray.setContextMenu(menu());
        },
      },
      { label: soundOn ? "Sound off" : "Sound on", click: () => { soundOn = !soundOn; send("tinkr:sound", soundOn); tray.setContextMenu(menu()); } },
      { type: "separator" },
      { label: "Quit Tinkr companion", click: () => app.quit() },
    ]);
  }

  function createTray() {
    const size = process.platform === "darwin" ? 18 : 22;
    const image = nativeImage.createFromBuffer(starPng(size * 2), { scaleFactor: 2 });
    tray = new Tray(image);
    tray.setToolTip("Tinkr companion");
    tray.setContextMenu(menu());
  }

  function writePid() {
    try {
      fs.mkdirSync(path.dirname(pidFile), { recursive: true });
      fs.writeFileSync(pidFile, `${process.pid}\n`, "utf-8");
    } catch { /* the companion works without it; `tinkr companion stop` just cannot find it */ }
  }
  function removePid() {
    try { if (fs.readFileSync(pidFile, "utf-8").trim() === String(process.pid)) fs.rmSync(pidFile, { force: true }); } catch { /* already gone */ }
  }

  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => { stopFiles(); stopStatus(); removePid(); });
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(signal, () => app.quit());

  app.whenReady().then(() => {
    if (process.platform === "darwin") app.dock?.hide();
    writePid();
    createWindow();
    createTray();
    screen.on("display-metrics-changed", place);
    screen.on("display-added", place);
    screen.on("display-removed", place);
  });
}
