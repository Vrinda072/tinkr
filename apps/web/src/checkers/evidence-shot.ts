// A screenshot of the page as evidence, saved under .tinkr/evidence. Never throws.

import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import type { EvidenceItem } from "@tinkr/verifier";

export const EVIDENCE_DIR = path.join(".tinkr", "evidence");

export async function shot(page: Page, claimId: string, suffix: string): Promise<EvidenceItem[]> {
  try {
    const file = path.join(EVIDENCE_DIR, `${claimId}-${suffix}.png`);
    await mkdir(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({ path: file, fullPage: true });
    return [{ kind: "screenshot", path: file }];
  } catch {
    return [];
  }
}
