// saysDone(): does the agent say it is finished? Used to decide whether Tinkr checks the pages the AI changed.

import { isAssertive } from "./assertive.js";
import { sentences } from "./sentences.js";

const DONE = /(?<![\w'])(?:done|finished|complete[d]?|all set|ready|implemented|added|fixed|built|created|updated|works?|working|loads?|runs?|running|passes|pass|now)(?![\w'])/i;

export function saysDone(text: string): boolean {
  return sentences(text).some((s) => isAssertive(s.clean) && DONE.test(s.clean));
}
