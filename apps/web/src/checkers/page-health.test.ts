import { describe, expect, it } from "vitest";
import { judgePage } from "./page-health.js";
import type { PageFacts } from "./page-health.js";

const ok: PageFacts = { status: 200, errors: [], failedRequests: [], textLength: 40, hasMedia: false };

describe("judgePage", () => {
  it("a healthy page is not broken", () => {
    expect(judgePage(ok)).toBeNull();
  });
  it("a 5xx answer is broken", () => {
    expect(judgePage({ ...ok, status: 503 })?.why).toBe("it answered with an error (503)");
  });
  it("an uncaught page error is broken and quoted", () => {
    expect(judgePage({ ...ok, errors: ["boom is not defined"] })?.why).toBe("it showed an error: boom is not defined");
  });
  it("a failed request to the app's own server is broken", () => {
    expect(judgePage({ ...ok, failedRequests: ["GET /api/tasks returned 500"] })?.why)
      .toBe("a request to your app's own server failed (GET /api/tasks returned 500)");
  });
  it("a blank page is broken, unless it shows an image or canvas", () => {
    expect(judgePage({ ...ok, textLength: 0 })?.why).toBe("it was blank");
    expect(judgePage({ ...ok, textLength: 0, hasMedia: true })).toBeNull();
  });
  it("a 404 or a login wall is not 'broken'", () => {
    expect(judgePage({ ...ok, status: 404, textLength: 12 })).toBeNull();
    expect(judgePage({ ...ok, status: 401, textLength: 12 })).toBeNull();
  });
  it("a page that never answered is not judged blank", () => {
    expect(judgePage({ ...ok, status: 0, textLength: 0 })).toBeNull();
  });
  it("the status comes before the error when both are present", () => {
    expect(judgePage({ ...ok, status: 500, errors: ["x"] })?.short).toBe("answered with an error");
  });
});
