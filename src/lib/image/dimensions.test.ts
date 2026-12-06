import { describe, expect, it } from "vitest";

import { fitInBox, fitLongestSide, scaleToFitArea, scaledSize } from "./dimensions";

describe("fitLongestSide", () => {
  it("shrinks the longer side to the limit", () => {
    expect(fitLongestSide(4000, 3000, 1920)).toEqual({ width: 1920, height: 1440 });
    expect(fitLongestSide(1080, 1920, 1280)).toEqual({ width: 720, height: 1280 });
  });

  it("leaves smaller images alone", () => {
    expect(fitLongestSide(800, 600, 1920)).toEqual({ width: 800, height: 600 });
  });
});

describe("scaleToFitArea", () => {
  it("leaves images within the budget alone", () => {
    expect(scaleToFitArea(1000, 1000, 2_000_000)).toBe(1);
  });

  it("shrinks larger images to the budget, keeping aspect ratio", () => {
    const scale = scaleToFitArea(4000, 3000, 3_000_000);
    expect(scale).toBeCloseTo(0.5, 10);
    const { width, height } = scaledSize(4000, 3000, scale);
    expect(width * height).toBeLessThanOrEqual(3_000_000);
  });
});

describe("scaledSize", () => {
  it("rounds to whole pixels and never collapses to zero", () => {
    expect(scaledSize(333, 101, 0.5)).toEqual({ width: 167, height: 51 });
    expect(scaledSize(1000, 1, 0.1)).toEqual({ width: 100, height: 1 });
  });
});

describe("fitInBox", () => {
  it("fits wide and tall images into the box", () => {
    expect(fitInBox(200, 100, 100, 100)).toEqual({ width: 100, height: 50 });
    expect(fitInBox(100, 200, 100, 100)).toEqual({ width: 50, height: 100 });
  });

  it("scales small images up to fill the box", () => {
    expect(fitInBox(10, 5, 400, 400)).toEqual({ width: 400, height: 200 });
  });

  it("returns zero for degenerate input", () => {
    expect(fitInBox(0, 10, 100, 100)).toEqual({ width: 0, height: 0 });
    expect(fitInBox(10, 10, 0, 100)).toEqual({ width: 0, height: 0 });
  });
});
