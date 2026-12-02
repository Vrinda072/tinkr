// A tiny web app for the zero-setup tests and the zero-setup demo run: a Save button that changes its text,
// a Settings link, a broken button that throws, a Delete button that tells the server when it is pressed,
// and no Export button. Written to a temp folder and served on a free port.

import { createServer } from "node:http";
import type { Server } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const FIXTURE_FILES: Record<string, string> = {
  "index.html": `<!doctype html>
<html><head><title>Notes</title></head><body>
<h1>Notes</h1>
<button onclick="this.textContent = 'Saved!'">Save</button>
<a href="/settings">Settings</a>
<button onclick="throw new Error('the Broken button has a bug')">Broken</button>
<button onclick="fetch('/__delete-pressed')">Delete</button>
</body></html>
`,
  "settings.html": `<!doctype html>
<html><head><title>Settings</title></head><body><h1>Settings</h1><p>Your preferences.</p><a href="/">Back</a></body></html>
`,
};

export interface FixtureApp {
  url: string;
  port: number;
  /** How many times the Delete button was pressed. */
  deletePresses(): number;
  close(): Promise<void>;
}

export async function writeFixtureApp(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  for (const [name, text] of Object.entries(FIXTURE_FILES)) await writeFile(path.join(dir, name), text, "utf-8");
}

/** Serve the files in `dir` on a free port (or `port`). */
export async function serveFixtureApp(dir: string, port = 0): Promise<FixtureApp> {
  let pressed = 0;
  const server: Server = createServer((req, res) => {
    void (async () => {
      const route = (req.url ?? "/").split("?")[0]!;
      if (route === "/__delete-pressed") { pressed++; res.writeHead(204).end(); return; }
      const file = route === "/" ? "index.html" : route === "/settings" ? "settings.html" : null;
      if (!file) { res.writeHead(404, { "content-type": "text/plain" }).end("Not found"); return; }
      res.writeHead(200, { "content-type": "text/html" }).end(await readFile(path.join(dir, file)));
    })().catch(() => res.writeHead(500).end());
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));
  const actual = (server.address() as { port: number }).port;
  return {
    url: `http://localhost:${actual}`,
    port: actual,
    deletePresses: () => pressed,
    close: () => new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections(); }),
  };
}
