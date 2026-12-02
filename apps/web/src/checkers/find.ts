// Finding a named thing on a live page, the way a first-time user would: by what it's called.
// Accessible role and name first, then a label, placeholder or title, then visible text on something you can press.

import type { Locator, Page } from "playwright";
import { KINDS } from "./words.js";
import type { Kind } from "./words.js";

type Role = Parameters<Page["getByRole"]>[0];

const FIELD: Role[] = ["textbox", "searchbox", "combobox", "spinbutton"];
const ROLES: Record<Kind, Role[]> = {
  button: ["button"],
  link: ["link"],
  page: ["link", "tab", "button", "menuitem"],
  tab: ["tab", "button", "link"],
  toggle: ["switch", "checkbox", "button"],
  switch: ["switch", "checkbox", "button"],
  field: FIELD,
  input: FIELD,
  menu: ["menu", "menuitem", "button", "link"],
  form: ["form"],
  checkbox: ["checkbox", "switch"],
  dropdown: ["combobox", "listbox", "button", "menuitem"],
};

const PRESSABLE =
  "button, a[href], input, select, textarea, summary, label, [role=button], [role=link], [role=tab], [role=switch], [role=checkbox], [role=menuitem], [role=combobox], [tabindex]";

export type Located = { state: "found"; locator: Locator } | { state: "hidden" } | { state: "none" };

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every way to reach the thing by name, most exact first. Names are matched without regard to case. */
function probes(page: Page, name: string, kind: Kind): Locator[] {
  const re = new RegExp(escapeRe(name), "i");
  const list = ROLES[kind].map((role) => page.getByRole(role, { name: re }));
  list.push(page.getByLabel(re), page.getByPlaceholder(re), page.getByTitle(re));
  list.push(page.locator(kind === "form" ? `form, ${PRESSABLE}` : PRESSABLE).filter({ hasText: re }));
  return list;
}

export async function locate(page: Page, names: string[], kind: Kind): Promise<Located> {
  let hidden = false;
  for (const name of names) {
    for (const probe of probes(page, name, kind)) {
      try {
        const visible = probe.filter({ visible: true });
        if ((await visible.count()) > 0) return { state: "found", locator: visible.first() };
        if ((await probe.count()) > 0) hidden = true;
      } catch {
        // A probe that can't run just finds nothing.
      }
    }
  }
  return hidden ? { state: "hidden" } : { state: "none" };
}

/** What the found element is called, for the safety check: its own words, not the claim's. */
export async function labelOf(loc: Locator): Promise<string> {
  try {
    return await loc.evaluate((el) => {
      const e = el as HTMLInputElement;
      const label = e.getAttribute("aria-label") ?? e.innerText ?? e.value ?? e.title ?? "";
      const href = (el.closest("a") as HTMLAnchorElement | null)?.getAttribute("href") ?? "";
      return `${label} ${href}`.slice(0, 300);
    });
  } catch {
    return "";
  }
}

/** The address a link goes to, or null when the element is not a link. */
export async function hrefOf(loc: Locator): Promise<string | null> {
  try {
    return await loc.evaluate((el) => (el.closest("a") as HTMLAnchorElement | null)?.href ?? null);
  } catch {
    return null;
  }
}

export const isKind = (s: string): s is Kind => (KINDS as readonly string[]).includes(s);
