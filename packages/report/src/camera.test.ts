import { describe, expect, it } from "vitest";
import type { ResultEntry, ResultsFile } from "@tinkr/verifier";
import { renderReport } from "./render.js";

const entry: ResultEntry = { claimId: "web-1", plain: "Sign-up works.", app: "web", source: "agent", verdict: "PASS", reason: "ok", evidence: [] };
const file: ResultsFile = { schema: "tinkr-results/1", generatedAt: "2026-12-02T08:41:13.804Z", results: [entry] };
const html = renderReport([file]);

describe("report island camera", () => {
  it("has the calm controls and limits from the home view", () => {
    for (const code of ["dampingFactor = 0.05", "rotateSpeed = 0.55", "zoomSpeed = 0.7", "minPolarAngle = 0.3", "maxPolarAngle = 1.3",
      "function setLimits()", "h * 0.34", "h * 1.3", "const SPIN = 0.35", "setLimits();"]) expect(html).toContain(code);
  });

  it("glides on an arc with easing and leans in from the home distance", () => {
    for (const code of ["function glide(", "function goHome(", "setFromUnitVectors", "slerp(focus.q, e)", "4 * x * x * x",
      "home * 0.75", "focusedByClick", "goHome(2.4)", "t - lastTouch > 12"]) expect(html).toContain(code);
  });

  it("smooths zoom and turning by time, not by frame", () => {
    expect(html).toContain("function stepCamera(dt)");
    expect(html).toContain("1 - Math.exp(-dt * 7)");
    expect(html).toContain("1 - Math.exp(-dt * 5)");
    expect(html).toContain("stepCamera(dt);");
  });

  it("has the gentler wheel, buttons and keys", () => {
    for (const code of ["Math.max(-60, Math.min(60, dy))", "zoomBy(0.78)", "zoomBy(1.28)", "zoomBy(0.82)", "zoomBy(1.22)", "turnLeft += 0.6"])
      expect(html).toContain(code);
  });

  it("shows grab and grabbing cursors", () => {
    expect(html).toContain("cursor: grab;");
    expect(html).toContain(".stage canvas:active { cursor: grabbing; }");
  });

  it("keeps reduced motion: jumps, no auto-rotate", () => {
    expect(html).toContain("controls.autoRotate = !reduce;");
    expect(html).toContain("focus.t = reduce ? 1");
    expect(html).toContain("const k = reduce ? 1");
  });

  it("has none of the old straight-line camera", () => {
    for (const old of ["dt / 1.1", "lerpVectors(focus.fromP", "dampingFactor = 0.07", "zoomSpeed = 1.6", "dy * 0.0045", "zoomBy(0.65)", "stepCamera();"])
      expect(html).not.toContain(old);
  });
});
