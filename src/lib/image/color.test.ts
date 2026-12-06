import { describe, expect, it } from "vitest";

import { colorDistance, parseHex, toHex } from "./color";

const BLACK = { r: 0, g: 0, b: 0 };
const WHITE = { r: 255, g: 255, b: 255 };

describe("parseHex / toHex", () => {
  it("parses six- and three-digit hex, with or without #", () => {
    expect(parseHex("#1a2b3c")).toEqual({ r: 0x1a, g: 0x2b, b: 0x3c });
    expect(parseHex("FFFFFF")).toEqual(WHITE);
    expect(parseHex("#abc")).toEqual({ r: 0xaa, g: 0xbb, b: 0xcc });
    expect(parseHex("  #000  ")).toEqual(BLACK);
  });

  it("rejects malformed input", () => {
    expect(parseHex("")).toBeNull();
    expect(parseHex("#12345")).toBeNull();
    expect(parseHex("#ggg")).toBeNull();
    expect(parseHex("rgb(0,0,0)")).toBeNull();
  });

  it("formats lowercase six-digit hex, rounding and clamping channels", () => {
    expect(toHex({ r: 26, g: 43, b: 60 })).toBe("#1a2b3c");
    expect(toHex({ r: 254.6, g: -4, b: 300 })).toBe("#ff00ff");
  });

  it("round-trips", () => {
    expect(toHex(parseHex("#7f00c8")!)).toBe("#7f00c8");
  });
});

describe("colorDistance", () => {
  it("is 0 for identical colors and 1 for black vs white", () => {
    expect(colorDistance(WHITE, WHITE)).toBe(0);
    expect(colorDistance(BLACK, WHITE)).toBeCloseTo(1, 10);
  });

  it("is symmetric", () => {
    const a = { r: 200, g: 30, b: 90 };
    const b = { r: 15, g: 180, b: 60 };
    expect(colorDistance(a, b)).toBeCloseTo(colorDistance(b, a), 12);
  });

  it("never exceeds 1", () => {
    const corners = [0, 255].flatMap((r) =>
      [0, 255].flatMap((g) => [0, 255].map((b) => ({ r, g, b }))),
    );
    for (const a of corners) for (const b of corners) expect(colorDistance(a, b)).toBeLessThanOrEqual(1);
  });

  it("weighs a green difference above an equal blue one, like the eye does", () => {
    const base = { r: 120, g: 120, b: 120 };
    const greener = { ...base, g: 170 };
    const bluer = { ...base, b: 170 };
    expect(colorDistance(base, greener)).toBeGreaterThan(colorDistance(base, bluer));
  });
});
