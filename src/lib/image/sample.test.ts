import { describe, expect, it } from "vitest";

import type { PixelBuffer } from "./color-key";
import { sampleColor } from "./sample";

function fill(width: number, height: number, px: (x: number, y: number) => number[]): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(px(x, y), (y * width + x) * 4);
  return { data, width, height };
}

describe("sampleColor", () => {
  it("averages the 3×3 block around the point", () => {
    // Columns alternate 0 / 90 / 0 …: the block around x=1 holds 3×90 and 6×0.
    const buf = fill(4, 4, (x) => (x % 2 ? [90, 90, 90, 255] : [0, 0, 0, 255]));
    expect(sampleColor(buf, 1, 1)).toEqual({ r: 30, g: 30, b: 30 });
  });

  it("clips the block at the image edge", () => {
    const buf = fill(3, 3, (x, y) => (x === 0 && y === 0 ? [100, 0, 0, 255] : [0, 0, 0, 255]));
    // Corner block is 2×2: one red pixel among four.
    expect(sampleColor(buf, 0, 0)).toEqual({ r: 25, g: 0, b: 0 });
  });

  it("clamps out-of-range and fractional coordinates", () => {
    const buf = fill(2, 2, () => [7, 8, 9, 255]);
    expect(sampleColor(buf, -5, 99.7, 0)).toEqual({ r: 7, g: 8, b: 9 });
  });

  it("ignores transparent neighbours", () => {
    const buf = fill(3, 1, (x) => (x === 1 ? [200, 100, 50, 255] : [0, 0, 0, 0]));
    expect(sampleColor(buf, 1, 0)).toEqual({ r: 200, g: 100, b: 50 });
  });

  it("falls back to the center pixel when everything is transparent", () => {
    const buf = fill(3, 3, () => [10, 20, 30, 0]);
    expect(sampleColor(buf, 1, 1)).toEqual({ r: 10, g: 20, b: 30 });
  });
});
