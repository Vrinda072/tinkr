// The only bridge between the page and the main process. The page cannot reach Node or Electron itself.
"use strict";

const { contextBridge, ipcRenderer } = require("electron");

const on = (channel) => (callback) => {
  ipcRenderer.on(channel, (_event, payload) => callback(payload));
};

contextBridge.exposeInMainWorld("tinkr", {
  /** { imports: { three: file URL, ... } } or null when three.js is not installed. */
  paths: ipcRenderer.sendSync("tinkr:paths"),
  onStatus: on("tinkr:status"),
  onFiles: on("tinkr:files"),
  onSound: on("tinkr:sound"),
  setInteractive: (value) => ipcRenderer.send("tinkr:interactive", value === true),
  /** "tiny", "alert" or "open": main resizes the window, keeping its bottom-right corner. */
  setSize: (size) => ipcRenderer.send("tinkr:size", String(size)),
  /** Dragging the island: how far the pointer moved since the last call, in screen pixels. */
  drag: (dx, dy) => ipcRenderer.send("tinkr:drag", { dx: Number(dx) || 0, dy: Number(dy) || 0 }),
  dragEnd: () => ipcRenderer.send("tinkr:drag-end"),
  /** The page is listening: main may now send the current status. */
  ready: () => ipcRenderer.send("tinkr:ready"),
  openReport: () => ipcRenderer.send("tinkr:open-report"),
});
