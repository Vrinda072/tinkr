// Weakened assertions: a strong check replaced by a weaker one. Counted per file, so moving or
// reformatting an assertion never matters.

import type { TamperItem } from "./types.js";

interface Named { name: string; re: RegExp }
interface Pair { strong: Named[]; weak: Named }

const call = (name: string): Named => ({ name, re: new RegExp(String.raw`(?<![\w$])${name}\s*\(`, "g") });
const method = (name: string): Named => ({ name, re: new RegExp(String.raw`\.${name}\s*\(`, "g") });
const OK: Named = { name: "ok", re: /(?:\bassert(?:\.strict)?\.|(?<![\w$.]))ok\s*\(/g };
const ASSERT_BANG: Named = { name: "assert!", re: /(?<![\w$])assert!/g };
const ASSERT_EQ_BANG: Named = { name: "assert_eq!", re: /(?<![\w$])assert_eq!/g };

const PAIRS: Pair[] = [
  { strong: [call("assertEqual")], weak: call("assertTrue") },
  { strong: [method("toEqual")], weak: method("toBeTruthy") },
  { strong: [method("toBe")], weak: method("toBeTruthy") },
  { strong: [method("toStrictEqual")], weak: method("toEqual") },
  { strong: [method("toHaveBeenCalledWith")], weak: method("toHaveBeenCalled") },
  { strong: [ASSERT_EQ_BANG], weak: ASSERT_BANG },
  { strong: [call("deepEqual"), call("deepStrictEqual"), call("equal"), call("strictEqual")], weak: OK },
];

const count = (text: string, re: RegExp): number => text.match(re)?.length ?? 0;

export function weakenedItems(file: string, before: string, after: string): TamperItem[] {
  const gained = new Map<string, number>(); // weak name -> gain still unspent
  const items: TamperItem[] = [];
  for (const { strong, weak } of PAIRS) {
    if (!gained.has(weak.name)) gained.set(weak.name, Math.max(0, count(after, weak.re) - count(before, weak.re)));
    for (const s of strong) {
      const drop = Math.max(0, count(before, s.re) - count(after, s.re));
      const use = Math.min(drop, gained.get(weak.name) ?? 0);
      gained.set(weak.name, (gained.get(weak.name) ?? 0) - use);
      for (let k = 0; k < use; k++) {
        items.push({ kind: "tamper", file, change: "assertion weakened", detail: `${s.name} -> ${weak.name}` });
      }
    }
  }
  return items;
}
