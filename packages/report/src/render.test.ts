import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ResultEntry, ResultsFile } from "@tinkr/verifier";
import { renderReport } from "./render.js";
import { findThree } from "./vendor.js";
import { writeReport } from "./write.js";

const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "web-1", plain: "New tasks survive a refresh.", app: "web", source: "agent", verdict: "PASS", reason: "ok", evidence: [], ...o,
});
const file = (...results: ResultEntry[]): ResultsFile => ({ schema: "tinkr-results/1", generatedAt: "2026-12-02T08:41:13.804Z", results });
const data = (html: string) => JSON.parse(/<script type="application\/json" id="tinkr-data">(.*?)<\/script>/s.exec(html)![1]!);

// Sentences and words that only exist in the mockup's demo data.
const DEMO = ["my-taskboard", "Buy milk", "Call mum", "refresh-after-reload", "I moved your reminder to Friday", "All tests pass.",
  "4 things checked. Only 1 is true", "I ran your tests: 2 passed, 1 was skipped", "I also added a little empty state"];

describe("renderReport", () => {
  it("injects the real data, project and app URL", () => {
    const html = renderReport([file(entry({ plain: "Sign-up works." }), entry({ claimId: "b", plain: "Search works.", verdict: "FAIL" }))],
      { project: "shop", appUrl: "localhost:3000", fixing: true });
    const d = data(html);
    expect(d).not.toHaveProperty("agent");
    expect(d.fixing).toBe(true);
    expect(d.project).toBe("shop");
    expect(d.claims.map((c: { said: string }) => c.said)).toEqual(["Sign-up works.", "Search works."]);
    expect(d.claims[1].verdict).toBe("false");
    expect(d.starIdle).toBe("2 things checked. Only 1 is true. The crew has the details.");
    expect(html).toContain("The crew checked shop on localhost:3000");
  });

  it("shows the coverage line and never prints undefined", () => {
    const html = renderReport([file(entry({}), entry({ claimId: "b", verdict: "FAIL" }))]);
    const d = data(html);
    expect(d.coverage).toBeTruthy();
    expect(html).toContain("const REPORT = {");
    expect(/const REPORT = \{[^\n]*coverage: DATA\.coverage/.test(html)).toBe(true);
    expect(html).toContain("if (REPORT.coverage) html +=");
    expect(html).not.toContain("undefined.");
    expect(html).not.toMatch(/>undefined</);
  });

  it("does not claim it is fixing by default", () => {
    const d = data(renderReport([file(entry({}))]));
    expect(d.fixing).toBe(false);
  });

  it("has none of the mockup's demo data when rendering other data", () => {
    const html = renderReport([file(entry({ plain: "Search works.", verdict: "FAIL" }))], { project: "shop", fixing: true });
    for (const s of DEMO) expect(html, s).not.toContain(s);
    for (const name of ["Kiro", "Claude", "Codex", "Gemini"]) expect(html, name).not.toContain(name);
    expect(html).toContain("One candle for each thing it said.");
    expect(html).toContain("${AI} got all of this and is fixing it.");
    expect(html).toContain("${AI} has the evidence for");
    expect(html).toContain('const AI = "Your AI"');
    expect(html).toContain("Drag or swipe sideways to turn. Pinch or scroll to zoom. Click anyone to say hi.");
  });

  it("escapes names in the page text", () => {
    const html = renderReport([file(entry({}))], { project: "<i>p</i>", appUrl: "a&b" });
    expect(html).not.toContain("<i>p</i>");
    expect(html).toContain("&lt;i&gt;p&lt;/i&gt; on a&amp;b");
  });

  it("cannot be broken out of by a claim with </script> and quotes", () => {
    const evil = `</script><script>alert("x")</script> 'q' "d" & <b>`;
    const html = renderReport([file(entry({ plain: evil, evidence: [{ kind: "clue", source: "page", text: evil }] }))], { project: evil });
    expect(html).not.toContain("<script>alert");
    // the template's own scripts: data, imports, import-map picker, classic, module
    expect(html.match(/<script/g)!.length).toBe(5);
    expect(html.match(/<\/script>/g)!.length).toBe(5);
    const d = data(html);
    expect(d.claims[0].said).toBe(evil);
    expect(d.claims[0].noticed[0]).toBe(evil);
    expect(html).not.toContain("</script><script>alert");
  });

  it("draws text through an escaper, never raw", () => {
    const html = renderReport([file(entry({}))]);
    expect(html).toContain("${esc(c.said)}");
    expect(html).toContain("${esc(c.voice)}");
    expect(html).not.toMatch(/\$\{c\.(said|voice)\}/);
  });

  it("renders with no claims", () => {
    const d = data(renderReport([file()]));
    expect(d.claims).toEqual([]);
    expect(d.starIdle).toBe("Nothing to check this turn.");
    expect(renderReport([])).toContain("Nothing to check this turn.");
  });

  const imports = (html: string) => JSON.parse(/id="tinkr-imports">(.*?)<\/script>/s.exec(html)![1]!);

  it("points the import map at the CDN or at ./vendor", () => {
    const cdn = imports(renderReport([file(entry({}))]));
    expect(cdn.imports.three).toBe("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
    expect(cdn.imports["three/addons/"]).toBe("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/");
    expect(cdn.inline).toBeUndefined();
    const local = imports(renderReport([file(entry({}))], { vendor: true }));
    expect(local.imports).toEqual({
      three: "./vendor/three.module.min.js",
      "three/addons/controls/OrbitControls.js": "./vendor/OrbitControls.js",
      "three/addons/geometries/RoundedBoxGeometry.js": "./vendor/RoundedBoxGeometry.js",
    });
    expect(JSON.stringify(local)).not.toContain("cdn.jsdelivr.net");
  });

  it("adds the inlined map for file:// only when the vendor files exist", () => {
    const inline = { three: "data:text/javascript;base64,AA==" };
    expect(imports(renderReport([file(entry({}))], { vendor: true, inline })).inline).toEqual(inline);
    expect(imports(renderReport([file(entry({}))], { vendor: false, inline })).inline).toBeUndefined();
  });

  it("keeps the Google Fonts link", () => {
    expect(renderReport([file(entry({}))])).toContain("fonts.googleapis.com/css2?family=Atkinson+Hyperlegible");
  });
});

describe("writeReport", () => {
  it("copies the three files into vendor and points the import map at them", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-report-"));
    try {
      expect(findThree()).not.toBeNull();
      const out = await writeReport([file(entry({}))], { project: "p" }, dir);
      expect((await readdir(path.join(dir, "vendor"))).sort()).toEqual(["OrbitControls.js", "RoundedBoxGeometry.js", "three.module.min.js"]);
      const html = await readFile(out, "utf-8");
      expect(html).toContain("./vendor/three.module.min.js");
      expect(html).toContain("data:text/javascript;base64,");
      expect(await readFile(path.join(dir, "vendor/OrbitControls.js"), "utf-8")).toContain("from 'three'");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("falls back to jsDelivr and still writes the report when three can't be found", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-report-"));
    try {
      for (const missing of [null, path.join(dir, "no-three")]) {
        const out = await writeReport([file(entry({}))], {}, dir, missing);
        const html = await readFile(out, "utf-8");
        expect(html).toContain("cdn.jsdelivr.net/npm/three@0.160.0");
        expect(html).not.toContain("./vendor/");
        expect(html).not.toContain("data:text/javascript");
      }
      await expect(readdir(path.join(dir, "vendor"))).rejects.toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
