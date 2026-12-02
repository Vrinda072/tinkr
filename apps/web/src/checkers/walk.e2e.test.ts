// End-to-end: the site walk, FIND_AND_TRY across pages, and the changed-pages check, against a small
// multi-page site on a free port. Skipped unless TINKR_RUN_E2E=true.

import { createServer } from "node:http";
import type { Server } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Claim } from "@tinkr/verifier";
import { runWebChecks } from "../checkers.js";

const run = process.env.TINKR_RUN_E2E === "true";

const PAGES: Record<string, string> = {
  "/": `<h1>Home</h1><a href="/settings">Settings</a> <a href="/about?x=1#team">About</a> <a href="/team/">Team</a> <a href="https://example.com/">Elsewhere</a>
        <a href="/delete-account">Delete my account</a> <button onclick="location.href='/pricing'">Pricing</button>`,
  "/settings": `<h1>Settings</h1><label><input type="checkbox" role="switch" onclick="document.title='x'"> Dark mode</label><a href="/">Back</a>`,
  "/about": `<h1>About</h1><button>Contact</button><script>throw new Error("about exploded on load")</script>`,
  "/team": `<h1>Team</h1><a href="/team/deep">Deep</a>`,
  "/team/deep": `<h1>Deep page</h1><button>Deep button</button>`,
  "/pricing": `<h1>Pricing</h1><p>Free.</p>`,
  "/delete-account": `<h1>Delete</h1>`,
  "/blank": ``,
};

describe.skipIf(!run)("site walk e2e", () => {
  let dir: string;
  let server: Server;
  let url: string;
  const visited: string[] = [];
  const here = process.cwd();
  const savedUrl = process.env.TINKR_WEB_URL;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-walk-"));
    process.chdir(dir);
    server = createServer((req, res) => {
      const route = (req.url ?? "/").split("?")[0]!.replace(/(.)\/$/, "$1");
      if (!route.startsWith("/favicon")) visited.push(route);
      const body = PAGES[route];
      if (body === undefined) { res.writeHead(404).end("Not found"); return; }
      res.writeHead(200, { "content-type": "text/html" }).end(`<!doctype html><title>${route}</title><body>${body}</body>`);
    });
    await new Promise<void>((r) => server.listen(0, r));
    url = `http://localhost:${(server.address() as { port: number }).port}`;
    process.env.TINKR_WEB_URL = url;
  });
  afterAll(async () => {
    process.chdir(here);
    if (savedUrl === undefined) delete process.env.TINKR_WEB_URL; else process.env.TINKR_WEB_URL = savedUrl;
    await new Promise<void>((r) => { server.close(() => r()); server.closeAllConnections(); });
    await rm(dir, { recursive: true, force: true });
  });

  const claim = (id: string, check: unknown, plain = "x"): Claim => ({ id, app: "web", plain, check });
  const one = async (c: Claim) => (await runWebChecks([c], { ports: [] }))[0]!;

  it("finds a toggle that is only on /settings by walking from home", async () => {
    const r = await one(claim("t", { type: "FIND_AND_TRY", name: "Dark mode", kind: "toggle" }, "I added a Dark mode toggle."));
    expect(r.verdict).toBe("PASS");
    expect(r.evidence.some((e) => e.kind === "step" && e.description.includes("/settings"))).toBe(true);
  }, 90000);

  it("looks at the pages the AI changed first", async () => {
    visited.length = 0;
    await one(claim("t2", { type: "FIND_AND_TRY", name: "Dark mode", kind: "toggle", first: ["/settings"] }, "I added a Dark mode toggle."));
    // Home is opened for "Open your app"; the first other page is the changed one, and the walk stops when it finds the toggle.
    expect(visited.filter((p) => p !== "/")).toEqual(["/settings"]);
  }, 90000);

  it("says how many pages it searched before it says something isn't there", async () => {
    const r = await one(claim("t3", { type: "FIND_AND_TRY", name: "Export", kind: "button" }, "I added an Export button."));
    expect(r.verdict).toBe("FAIL");
    // /, /settings, /about, /team, /pricing, /team/deep: not the other site, not the delete page, no duplicates.
    expect(r.reason).toBe("I looked through 6 pages of your app and couldn't find a button called \u201cExport\u201d.");
  }, 90000);

  it("never opens another site or a risky page, and ignores fragments and query-only variants", async () => {
    visited.length = 0;
    await one(claim("t4", { type: "FIND_AND_TRY", name: "Export", kind: "button" }, "I added an Export button."));
    expect(visited).not.toContain("/delete-account");
    expect(new Set(visited.filter((p) => p === "/about")).size).toBe(1);
    expect(visited.filter((p) => p === "/about")).toHaveLength(1);
  }, 90000);

  it("finds a button on a page reached through a navigating button and a nested link", async () => {
    expect((await one(claim("t5", { type: "FIND_AND_TRY", name: "Deep button", kind: "button" }, "I added a Deep button."))).verdict).toBe("PASS");
  }, 90000);

  it("the app-loads check reports a broken page elsewhere on the site, with where and why", async () => {
    const r = await one(claim("t6", { type: "APP_LOADS" }, "The app loads now."));
    expect(r.verdict).toBe("FAIL");
    expect(r.reason).toBe("Your app opened, but when I opened /about, it showed an error: about exploded on load.");
  }, 90000);

  it("the app-loads check names a changed page first", async () => {
    visited.length = 0;
    await one(claim("t7", { type: "APP_LOADS", first: ["/pricing"] }, "The app loads now."));
    expect(visited.indexOf("/pricing")).toBeLessThan(visited.indexOf("/about"));
  }, 90000);

  it("changed pages: a broken one is a FAIL with the page and the clue", async () => {
    const r = await one(claim("c1", { type: "CHANGED_PAGES", pages: [["/about", "/about.html"]], words: [] }, "Pages your AI changed still load"));
    expect(r.verdict).toBe("FAIL");
    expect(r.reason).toBe("I opened /about, which your AI just changed, and it showed an error: about exploded on load.");
    expect(r.evidence.some((e) => e.kind === "clue" && /about exploded on load/.test(e.text))).toBe(true);
    expect(r.evidence.some((e) => e.kind === "screenshot")).toBe(true);
  }, 90000);

  it("changed pages: working pages are a PASS, and a page that doesn't exist is skipped", async () => {
    const ok = await one(claim("c2", { type: "CHANGED_PAGES", pages: [["/settings"], ["/pricing"], ["/nope", "/nope.html"]], words: [] }));
    expect(ok.verdict).toBe("PASS");
    expect(ok.evidence.filter((e) => e.kind === "step").map((e) => e.kind === "step" && e.description)).toEqual(["Open /settings", "Open /pricing"]);
  }, 90000);

  it("changed pages: a blank page is a FAIL", async () => {
    const r = await one(claim("c3", { type: "CHANGED_PAGES", pages: [["/blank"]], words: [] }));
    expect(r.verdict).toBe("FAIL");
    expect(r.reason).toMatch(/^I opened \/blank, which your AI just changed, and it was blank\.$/);
  }, 90000);

  it("changed pages: only unknown pages means nothing was checked", async () => {
    expect((await one(claim("c4", { type: "CHANGED_PAGES", pages: [["/nope"]], words: [] }))).verdict).toBe("COULDNT_CHECK");
  }, 90000);

  it("changed pages: finds the pages that show the changed words when no address is known", async () => {
    const r = await one(claim("c5", { type: "CHANGED_PAGES", pages: [], words: ["Dark mode"] }));
    expect(r.verdict).toBe("PASS");
    const bad = await one(claim("c6", { type: "CHANGED_PAGES", pages: [], words: ["About"] }));
    expect(bad.verdict).toBe("FAIL");
    expect(bad.reason).toContain("/about");
  }, 90000);
});
