// Demo fixture: Tally, a small monthly budget app, served on http://localhost:5175.
// No dependencies. Run: node demo/budget/server.mjs  (PORT overrides the port)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.env.PORT ?? 5175);
const files = { "/": ["index.html", "text/html"], "/index.html": ["index.html", "text/html"], "/budget.mjs": ["budget.mjs", "text/javascript"] };

createServer(async (req, res) => {
  const f = files[req.url];
  if (!f) return void res.writeHead(404).end("Not found");
  const body = await readFile(new URL(f[0], import.meta.url));
  res.writeHead(200, { "content-type": `${f[1]}; charset=utf-8`, "cache-control": "no-store" });
  res.end(body);
}).listen(port, "127.0.0.1", () => console.log(`Tally running at http://localhost:${port}`));
