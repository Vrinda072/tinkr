import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { starPixels, starPng } from "./icon.js";

describe("starPng", () => {
  const png = starPng(32);
  it("is a valid PNG of the right size with an RGBA header", () => {
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(png.subarray(12, 16).toString()).toBe("IHDR");
    expect([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]]).toEqual([32, 32, 8, 6]);
    expect(png.subarray(png.length - 8, png.length - 4).toString()).toBe("IEND");
  });
  it("decodes to 32 rows of filter byte + 128 bytes", () => {
    const idat = png.indexOf("IDAT");
    const len = png.readUInt32BE(idat - 4);
    expect(zlib.inflateSync(png.subarray(idat + 4, idat + 4 + len)).length).toBe((32 * 4 + 1) * 32);
  });
  it("is gold in the middle and clear in the corners", () => {
    const px = starPixels(32), at = (x, y) => [...px.subarray((y * 32 + x) * 4, (y * 32 + x) * 4 + 4)];
    expect(at(16, 17)).toEqual([0xf4, 0xc5, 0x42, 255]);
    expect(at(0, 0)[3]).toBe(0);
    expect(at(31, 31)[3]).toBe(0);
  });
});
