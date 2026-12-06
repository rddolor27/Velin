import { describe, expect, it } from "vitest";

import { formatTimecode, parseTimecode } from "./time";

describe("formatTimecode", () => {
  it("formats minutes and seconds with hundredths by default", () => {
    expect(formatTimecode(0)).toBe("0:00.00");
    expect(formatTimecode(7.5)).toBe("0:07.50");
    expect(formatTimecode(62.345)).toBe("1:02.35");
  });

  it("adds hours from an hour up", () => {
    expect(formatTimecode(3723.5)).toBe("1:02:03.50");
    expect(formatTimecode(36000)).toBe("10:00:00.00");
  });

  it("honours the requested precision", () => {
    expect(formatTimecode(62.345, 3)).toBe("1:02.345");
    expect(formatTimecode(61.6, 0)).toBe("1:02");
  });

  it("carries rounding into the next minute instead of showing :60", () => {
    expect(formatTimecode(59.999)).toBe("1:00.00");
    expect(formatTimecode(3599.996)).toBe("1:00:00.00");
  });

  it("treats negative and non-finite input as zero", () => {
    expect(formatTimecode(-3)).toBe("0:00.00");
    expect(formatTimecode(Number.NaN)).toBe("0:00.00");
  });
});

describe("parseTimecode", () => {
  it("parses bare seconds, m:ss and h:mm:ss", () => {
    expect(parseTimecode("62.5")).toBe(62.5);
    expect(parseTimecode("1:02.5")).toBe(62.5);
    expect(parseTimecode("1:02:03")).toBe(3723);
    expect(parseTimecode(" .5 ")).toBe(0.5);
    expect(parseTimecode("90")).toBe(90);
  });

  it("rejects out-of-range fields and malformed text", () => {
    expect(parseTimecode("1:60")).toBeNull();
    expect(parseTimecode("1:60:00")).toBeNull();
    expect(parseTimecode("1:2:3:4")).toBeNull();
    expect(parseTimecode("1::2")).toBeNull();
    expect(parseTimecode("")).toBeNull();
    expect(parseTimecode("abc")).toBeNull();
    expect(parseTimecode("-5")).toBeNull();
    expect(parseTimecode("1.5:00")).toBeNull();
  });

  it("round-trips what formatTimecode produces", () => {
    for (const t of [0, 1.25, 59.5, 61.75, 3723.5]) {
      expect(parseTimecode(formatTimecode(t))).toBeCloseTo(t, 2);
    }
  });
});
