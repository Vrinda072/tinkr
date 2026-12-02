// Demo fixture for Tinkr for apps: a tiny task board served on http://localhost:5173.
// No dependencies. Run: node demo/taskboard/server.mjs  (PORT overrides the port)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT ?? 5173);
const page = fileURLToPath(new URL("./index.html", import.meta.url));

createServer(async (req, res) => {
  if (req.url !== "/" && req.url !== "/index.html") {
    res.writeHead(404).end("Not found");
    return;
  }
  // Read on every request so a fix to index.html shows up without a restart.
  const html = await readFile(page, "utf-8");
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(html);
}).listen(port, "127.0.0.1", () => {
  console.log(`Task board running at http://localhost:${port}`);
});
