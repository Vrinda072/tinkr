// Classic script: sets the import map (local three.js files, never the network), then starts the scene.
(() => {
  const paths = window.tinkr && window.tinkr.paths;
  if (!paths) { document.body.dataset.error = "three.js is not installed, so the island cannot be drawn."; return; }
  const map = document.createElement("script");
  map.type = "importmap";
  map.textContent = JSON.stringify({ imports: paths.imports });
  document.head.appendChild(map);
  import("./main.js").catch((e) => { document.body.dataset.error = String(e && e.message ? e.message : e); console.error(e); });
})();
