import { describe, expect, it } from "vitest";

import type { PixelBuffer } from "./color-key";
import { detectBackground } from "./detect-background";

/** Fill a w×h buffer by calling `px(x, y)` for each pixel's [r, g, b, a]. */
function fill(width: number, height: number, px: (x: number, y: number) => number[]): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(px(x, y), (y * width + x) * 4);
  return { data, width, height };
}

describe("detectBackground", () => {
  it("finds a solid background around a subject", () => {
    const buf = fill(20, 10, (x, y) =>
      x > 5 && x < 14 && y > 2 && y < 7 ? [200, 0, 0, 255] : [255, 255, 255, 255],
    );
    expect(detectBackground(buf)).toEqual({ color: { r: 255, g: 255, b: 255 }, coverage: 1 });
  });

  it("picks the dominant border color and reports its share", () => {
    // Left column red, the rest of the border blue.
    const buf = fill(10, 10, (x) => (x === 0 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
    const found = detectBackground(buf)!;
    expect(found.color).toEqual({ r: 0, g: 0, b: 255 });
    // 36 border pixels, 10 of them in the red column.
    expect(found.coverage).toBeCloseTo(26 / 36, 10);
  });

  it("averages a noisy background even when it straddles quantization bins", () => {
    // Values 125–131 sit on both sides of the 128 bin edge.
    const buf = fill(16, 16, (x, y) => {
      const v = 125 + ((x * 7 + y * 3) % 7);
      return [v, v, v, 255];
    });
    const found = detectBackground(buf)!;
    expect(found.coverage).toBe(1);
    expect(Math.abs(found.color.r - 128)).toBeLessThanOrEqual(1);
  });

  it("ignores transparent border pixels", () => {
    const buf = fill(6, 6, (x, y) =>
      y === 0 ? [0, 0, 0, 0] : [10, 200, 30, 255],
    );
    expect(detectBackground(buf)!.color).toEqual({ r: 10, g: 200, b: 30 });
  });

  it("returns null when the whole border is already transparent", () => {
    const buf = fill(4, 4, () => [255, 255, 255, 0]);
    expect(detectBackground(buf)).toBeNull();
  });

  it("handles single-pixel images", () => {
    const buf = fill(1, 1, () => [1, 2, 3, 255]);
    expect(detectBackground(buf)).toEqual({ color: { r: 1, g: 2, b: 3 }, coverage: 1 });
  });
});
