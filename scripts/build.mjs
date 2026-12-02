// npm run build: bundle the Tinkr CLI into dist/tinkr.mjs (one file, node shebang).
// playwright, zod and three stay external (they are root dependencies; the report copies three next to itself). Two files are inlined as strings:
// the report page template and the skill text, so the bundle reads nothing from the repo at runtime.
import { build } from "esbuild";
import { chmod, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const at = (p) => path.join(root, p);

/** Replace a whole module with `export const <name> = "<file text>"`. */
const inline = (modulePath, exportName, sourceFile) => ({
  name: `inline-${exportName}`,
  setup(b) {
    b.onLoad({ filter: new RegExp(modulePath.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&") + "$") }, async () => ({
      contents: `export const ${exportName} = ${JSON.stringify(await readFile(at(sourceFile), "utf-8"))};`,
      loader: "js",
    }));
  },
});

const pkg = JSON.parse(await readFile(at("packages/cli/package.json"), "utf-8"));
const outfile = at("dist/tinkr.mjs");

await build({
  entryPoints: [at("packages/cli/src/bin.ts")],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  external: ["playwright", "zod", "three"],
  banner: { js: "#!/usr/bin/env node" },
  plugins: [
    inline("packages/report/src/template.ts", "TEMPLATE", "packages/report/src/template.html"),
    inline("packages/cli/src/embedded.ts", "SKILL_MD", "skills/tinkr/SKILL.md"),
  ],
  legalComments: "none",
  logLevel: "warning",
});

const code = await readFile(outfile, "utf-8");
if (/new URL\("[^"]*(?:template\.html|SKILL\.md)", import\.meta\.url\)/.test(code)) {
  throw new Error("the bundle still reads the report template or the skill file at runtime");
}
await writeFile(outfile, code, "utf-8");
await chmod(outfile, 0o755);
console.log(`dist/tinkr.mjs built (cli ${pkg.version}, ${(code.length / 1024).toFixed(0)} KB)`);
