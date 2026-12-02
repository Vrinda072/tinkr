// What the AI changed this turn, as hints for the site walk: the pages those files probably show, and the
// words a visitor would read in them. Reads git through the injected deps, so it is testable without a repo.

import { changedPaths } from "./git-changes.js";
import type { GitDeps } from "./git-changes.js";
import { appFiles, isMarkupFile, likelyPages, visibleWords } from "./likely-pages.js";

export interface Changed {
  /** Files under the app that changed (Tinkr's own files, docs, tests and images left out). */
  files: string[];
  /** For each changed file that shows a page, the addresses to try. */
  pages: string[][];
  /** Visible words from changed markup files. */
  words: string[];
  /** `pages` flattened: what the walk opens first. */
  first: string[];
}

const MAX_FILES_READ = 10;
const MAX_BYTES = 200_000;
const MAX_WORDS = 12;

/** Null when git can't say (not a repo, git missing): the caller then skips everything about changes. */
export async function collectChanged(deps: GitDeps): Promise<Changed | null> {
  const paths = await changedPaths(deps, "HEAD");
  if (paths === null) return null;
  const files = appFiles(paths);
  const pages = likelyPages(files);
  const words: string[] = [];
  for (const f of files.filter(isMarkupFile).slice(0, MAX_FILES_READ)) {
    const text = await deps.readText(f);
    if (text === null || text.length > MAX_BYTES) continue;
    for (const w of visibleWords(text)) if (!words.includes(w)) words.push(w);
  }
  return { files, pages, words: words.slice(0, MAX_WORDS), first: [...new Set(pages.flat())] };
}
