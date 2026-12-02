// What the built-in checks share while they browse: the page, the address, the collectors and what the AI changed.

import type { Page } from "playwright";
import type { Collector } from "./collect.js";
import type { Watch } from "./builtin-try.js";

export interface Browse {
  page: Page;
  base: string;
  collector: Collector;
  watch: Watch;
  /** Pages the AI changed, flattened, to open before anything else. */
  first: string[];
}
