import { describe, expect, it } from "vitest";
import { WalkQueue, buttonTarget, normalizePath, pickLinks, withinTime } from "./walk-paths.js";

const O = "http://localhost:4000";

describe("normalizePath", () => {
  it.each([
    ["/settings", "/settings"],
    ["/settings/", "/settings"],
    ["/settings#top", "/settings"],
    ["/settings?tab=2", "/settings"],
    ["settings", "/settings"],
    ["http://localhost:4000/about", "/about"],
    ["/", "/"],
    ["/?x=1", "/"],
    ["#section", "/"],
    ["//a//b", null],
    ["http://localhost:5000/about", null],
    ["https://example.com/", null],
    ["mailto:me@example.com", null],
    ["javascript:void(0)", null],
    ["/report.pdf", null],
    ["/app.js", null],
    ["/delete-account", null],
    ["/logout", null],
  ] as [string, string | null][])("%s -> %s", (href, expected) => {
    // "//a//b" is another host (a): a protocol-relative address.
    expect(normalizePath(href, O)).toBe(expected);
  });

  it("refuses a risky link by what it says, not only by its address", () => {
    expect(normalizePath("/account", O, "Delete my account")).toBeNull();
    expect(normalizePath("/pay", O)).toBeNull();
    expect(normalizePath("/settings", O, "Settings")).toBe("/settings");
  });
});

describe("pickLinks", () => {
  it("keeps same-origin pages once each, in order, and drops risky ones", () => {
    const items = [
      { href: "/b", text: "B" }, { href: "/a#x", text: "A" }, { href: "/b?x=1", text: "B again" },
      { href: "https://elsewhere.test/", text: "Out" }, { href: "/checkout", text: "Checkout" },
    ];
    expect(pickLinks(items, O)).toEqual(["/b", "/a"]);
  });
});

describe("buttonTarget", () => {
  it("reads where a button navigates from its own markup", () => {
    expect(buttonTarget("location.href='/pricing'", null)).toBe("/pricing");
    expect(buttonTarget("window.location = \"/faq\"", null)).toBe("/faq");
    expect(buttonTarget("location.assign('/x')", null)).toBe("/x");
    expect(buttonTarget("doSomething()", null)).toBeNull();
    expect(buttonTarget(null, "/team")).toBe("/team");
    expect(buttonTarget(null, null)).toBeNull();
  });
});

describe("WalkQueue", () => {
  it("goes first pages first, then in the order found, never twice", () => {
    const q = new WalkQueue(["/settings", "/"]);
    q.add(["/", "/a", "/b", "/settings"]);
    const order: string[] = [];
    for (let p = q.next(); p !== null; p = q.next()) order.push(p);
    expect(order).toEqual(["/settings", "/", "/a", "/b"]);
    expect(q.opened).toBe(4);
  });

  it("stops after 40 pages", () => {
    const q = new WalkQueue(["/"]);
    q.add(Array.from({ length: 100 }, (_, i) => `/p${i}`));
    let n = 0;
    while (q.next() !== null) n++;
    expect(n).toBe(40);
  });
});

describe("withinTime", () => {
  it("is true for the first 60 seconds", () => {
    expect(withinTime(1000, 1000)).toBe(true);
    expect(withinTime(1000, 60_999)).toBe(true);
    expect(withinTime(1000, 61_000)).toBe(false);
    expect(withinTime(0, 5, 10)).toBe(true);
  });
});
