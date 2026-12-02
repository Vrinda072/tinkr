// From the files the AI changed to the pages they probably show. Pure. See .kiro/specs/real-only/design.md.
//   pages/settings.tsx, app/settings/page.tsx, src/routes/settings.*, settings.html, views/settings.* -> /settings
//   index.* and App/main/layout files -> /      (several candidates per file: the first that answers is used)

const NOT_APP_DIRS = /^(?:\.tinkr|tinkr|\.kiro|\.claude|\.codex|\.agents|\.gemini|\.cursor|\.git|\.github|\.vscode|\.idea|node_modules|dist|build|out|coverage|\.next|\.svelte-kit|docs)\//;
const NOT_APP_FILE = /(?:\.(?:md|mdx|txt|lock|log|map|png|jpe?g|gif|svg|ico|webp|woff2?)$|(?:^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|\.gitignore|\.env[\w.]*)$|\.(?:test|spec)\.[a-z]+$|(?:^|\/)__tests__\/)/i;
const PAGE_EXT = "(?:[jt]sx?|vue|svelte|astro|html?|php|ejs|hbs|njk|liquid|erb|py)";

/** Files under the app: not Tinkr's own files, not docs, images, locks or tests. */
export function appFiles(paths: readonly string[]): string[] {
  return paths.map((p) => p.replace(/\\/g, "/").replace(/^\.\//, "")).filter((p) => p !== "" && !NOT_APP_DIRS.test(p) && !NOT_APP_FILE.test(p));
}

const ROOT_DIRS = /^(?:public|static|www|site|web|client|frontend|src|app)\//;
const isDynamic = (seg: string): boolean => /[[\]$@]|^\.\.\.|^_(?!index$)/.test(seg) || seg === "api";

function route(segs: string[]): string[] | null {
  const kept = segs.filter((s) => s !== "" && s !== "index" && s !== "_index" && s !== "+page" && !/^\(.+\)$/.test(s));
  if (kept.some(isDynamic)) return null;
  return [`/${kept.join("/")}`];
}

/** The addresses one changed file probably shows, best first, or [] when it shows no page by itself. */
export function pagesForFile(file: string): string[] {
  const f = file.replace(/\\/g, "/");
  let m: RegExpExecArray | null;

  // Next app router and SvelteKit: app/settings/page.tsx, src/routes/settings/+page.svelte (layouts affect "/").
  if ((m = new RegExp(`(?:^|/)(?:app|routes)/(.*?)/?(?:page|\\+page|layout|\\+layout)\\.${PAGE_EXT}$`).exec(f))) {
    return route(m[1]!.split("/")) ?? [];
  }
  // Pages router and the like: pages/settings.tsx, views/settings.html, src/routes/settings.tsx.
  if ((m = new RegExp(`(?:^|/)(?:pages|views|screens|templates|routes)/(.+)\\.${PAGE_EXT}$`).exec(f))) {
    return route(m[1]!.split(/[/.]/)) ?? [];
  }
  // A plain html file: settings.html -> /settings and /settings.html; index.html -> its folder.
  if ((m = /^(.*?)([^/]+)\.html?$/.exec(f))) {
    const dir = m[1]!.replace(ROOT_DIRS, "").replace(/\/$/, "");
    const name = m[2]!;
    if (name === "index") return [dir ? `/${dir}` : "/"];
    const base = `${dir ? `/${dir}` : ""}/${name}`;
    return [base, `${base}.html`];
  }
  // The app's root component, entry or layout.
  if (new RegExp(`(?:^|/)(?:src/)?(?:App|main|index|layout|root)\\.${PAGE_EXT}$`, "i").test(f)) return ["/"];
  return [];
}

/** One list of candidate addresses per changed file that shows a page, without repeats. */
export function likelyPages(files: readonly string[]): string[][] {
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const file of appFiles(files)) {
    const candidates = pagesForFile(file);
    const key = candidates.join("|");
    if (candidates.length === 0 || seen.has(key)) continue;
    seen.add(key);
    out.push(candidates);
  }
  return out;
}

const MARKUP = /\.(?:html?|[jt]sx|vue|svelte|astro|php|ejs|hbs|njk|liquid|erb)$/i;
export const isMarkupFile = (file: string): boolean => MARKUP.test(file);

/** Words a visitor would read in a markup file: text between tags and the text attributes (label, placeholder...). */
export function visibleWords(source: string, max = 12): string[] {
  const found: string[] = [];
  const add = (s: string): void => {
    const t = s.replace(/\s+/g, " ").trim();
    if (t.length >= 4 && t.length <= 40 && /^[\p{L}\p{N}][\p{L}\p{N} ,.'!?&-]*$/u.test(t) && !found.includes(t)) found.push(t);
  };
  const noCode = source.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
  for (const m of noCode.matchAll(/>([^<>{}=]+)</g)) add(m[1]!);
  for (const m of noCode.matchAll(/\b(?:aria-label|placeholder|title|alt|label)=["']([^"'{}]+)["']/g)) add(m[1]!);
  return found.slice(0, max);
}
