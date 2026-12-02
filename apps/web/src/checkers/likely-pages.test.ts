import { describe, expect, it } from "vitest";
import { appFiles, likelyPages, pagesForFile, visibleWords } from "./likely-pages.js";

describe("pagesForFile", () => {
  it.each([
    ["pages/settings.tsx", ["/settings"]],
    ["src/pages/settings.tsx", ["/settings"]],
    ["pages/index.tsx", ["/"]],
    ["pages/admin/users.jsx", ["/admin/users"]],
    ["pages/[id].tsx", []],
    ["pages/api/tasks.ts", []],
    ["pages/_app.tsx", []],
    ["app/settings/page.tsx", ["/settings"]],
    ["src/app/settings/page.tsx", ["/settings"]],
    ["app/page.tsx", ["/"]],
    ["app/layout.tsx", ["/"]],
    ["app/(shop)/cart/page.tsx", ["/cart"]],
    ["app/blog/[slug]/page.tsx", []],
    ["src/routes/settings.tsx", ["/settings"]],
    ["src/routes/settings/+page.svelte", ["/settings"]],
    ["src/routes/index.tsx", ["/"]],
    ["settings.html", ["/settings", "/settings.html"]],
    ["about.html", ["/about", "/about.html"]],
    ["public/about.html", ["/about", "/about.html"]],
    ["index.html", ["/"]],
    ["docs-site/faq/index.html", ["/docs-site/faq"]],
    ["views/settings.ejs", ["/settings"]],
    ["views/settings.html", ["/settings"]],
    ["src/App.tsx", ["/"]],
    ["src/main.jsx", ["/"]],
    ["src/components/Button.tsx", []],
    ["src/utils/format.ts", []],
  ] as [string, string[]][])("%s -> %j", (file, expected) => {
    expect(pagesForFile(file)).toEqual(expected);
  });
});

describe("appFiles", () => {
  it("drops Tinkr's own files, docs, tests, locks and images", () => {
    expect(appFiles([
      "tinkr/config.json", ".tinkr/status.json", ".kiro/hooks/tinkr.json", "README.md", "package-lock.json",
      "src/app.test.ts", "logo.png", "node_modules/x/index.js", "about.html", "src/App.tsx",
    ])).toEqual(["about.html", "src/App.tsx"]);
  });
});

describe("likelyPages", () => {
  it("lists each page once", () => {
    expect(likelyPages(["pages/settings.tsx", "settings.html", "src/App.tsx", "src/main.tsx", "src/util.ts", "README.md"]))
      .toEqual([["/settings"], ["/settings", "/settings.html"], ["/"]]);
  });
  it("is empty when nothing shows a page", () => {
    expect(likelyPages(["src/util.ts", "tinkr/config.json"])).toEqual([]);
  });
});

describe("visibleWords", () => {
  it("reads text between tags and text attributes, never script or style", () => {
    const html = `<h1>Settings</h1><button aria-label="Toggle theme">x</button><label>Dark mode <input placeholder="Your name"></label>
      <script>const secret = "Not visible words";</script><style>.a { color: red }</style><p>{count} items</p><p>ab</p>`;
    expect(visibleWords(html)).toEqual(["Settings", "Dark mode", "Toggle theme", "Your name"]);
  });
  it("reads JSX text", () => {
    expect(visibleWords(`return <div><h2>Export your notes</h2><Button onClick={go}>Export</Button></div>;`)).toEqual(["Export your notes", "Export"].filter((w) => w.length >= 4));
  });
  it("keeps at most 12", () => {
    const many = Array.from({ length: 30 }, (_, i) => `<p>Word number ${"x".repeat(i % 5)}${i}</p>`).join("");
    expect(visibleWords(many).length).toBeLessThanOrEqual(12);
  });
});
