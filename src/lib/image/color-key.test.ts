import { describe, expect, it } from "vitest";

import {
  applyColorKey,
  keyDistances,
  type ColorKeyOptions,
  type PixelBuffer,
} from "./color-key";

type Px = [number, number, number] | [number, number, number, number];

/** Build a buffer from rows of [r, g, b, a?] pixels. */
function image(rows: Px[][]): PixelBuffer {
  const height = rows.length;
  const width = rows[0].length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) =>
    row.forEach(([r, g, b, a = 255], x) => data.set([r, g, b, a], (y * width + x) * 4)),
  );
  return { data, width, height };
}

const alpha = (buf: PixelBuffer, x: number, y = 0) => buf.data[(y * buf.width + x) * 4 + 3];
const rgbAt = (buf: PixelBuffer, x: number, y = 0) =>
  Array.from(buf.data.slice((y * buf.width + x) * 4, (y * buf.width + x) * 4 + 3));

const W: Px = [255, 255, 255];
const K: Px = [0, 0, 0];
const WHITE = { r: 255, g: 255, b: 255 };

const opts = (o: Partial<ColorKeyOptions>): ColorKeyOptions => ({
  colors: [WHITE],
  tolerance: 0,
  softness: 0,
  mode: "global",
  defringe: false,
  ...o,
});

/** Same rounding and clipping a Uint8ClampedArray applies, for ties that won't occur here. */
const clampByte = (v: number) => Math.min(255, Math.max(0, Math.round(v)));

/** White frame around a black ring with a white hole in the middle. */
const ringed = () =>
  image([
    [W, W, W, W, W],
    [W, K, K, K, W],
    [W, K, W, K, W],
    [W, K, K, K, W],
    [W, W, W, W, W],
  ]);

describe("applyColorKey", () => {
  it("clears exact matches and leaves everything else opaque", () => {
    const out = applyColorKey(image([[W, K, W]]), opts({}));
    expect([alpha(out, 0), alpha(out, 1), alpha(out, 2)]).toEqual([0, 255, 0]);
  });

  it("removes colors within the tolerance", () => {
    const src = image([[[250, 250, 250], [200, 200, 200]]]);
    const out = applyColorKey(src, opts({ tolerance: 0.05 }));
    expect(alpha(out, 0)).toBe(0);
    expect(alpha(out, 1)).toBe(255);
  });

  it("fades colors in the softness band, more opaque the farther they are", () => {
    const src = image([[[240, 240, 240], [220, 220, 220], [200, 200, 200], K]]);
    const out = applyColorKey(src, opts({ tolerance: 0.02, softness: 0.3 }));
    const fade = [0, 1, 2].map((x) => alpha(out, x));
    expect(fade[0]).toBeGreaterThan(0);
    expect(fade[0]).toBeLessThan(fade[1]);
    expect(fade[1]).toBeLessThan(fade[2]);
    expect(fade[2]).toBeLessThan(255);
    expect(alpha(out, 3)).toBe(255);
  });

  it("keys out several colors at once", () => {
    const green: Px = [0, 200, 0];
    const out = applyColorKey(
      image([[W, green, K]]),
      opts({ colors: [WHITE, { r: 0, g: 200, b: 0 }] }),
    );
    expect([alpha(out, 0), alpha(out, 1), alpha(out, 2)]).toEqual([0, 0, 255]);
  });

  it("scales existing transparency instead of overwriting it", () => {
    const src = image([[[255, 255, 255, 128], [0, 0, 0, 128]]]);
    const out = applyColorKey(src, opts({}));
    expect(alpha(out, 0)).toBe(0);
    expect(alpha(out, 1)).toBe(128);
  });

  it("keeps colors and leaves the input untouched", () => {
    const src = image([[W, [10, 20, 30]]]);
    const before = Array.from(src.data);
    const out = applyColorKey(src, opts({}));
    expect(Array.from(src.data)).toEqual(before);
    expect(rgbAt(out, 1)).toEqual([10, 20, 30]);
  });

  it("in global mode, also removes matches enclosed by the subject", () => {
    const out = applyColorKey(ringed(), opts({ mode: "global" }));
    expect(alpha(out, 0, 0)).toBe(0);
    expect(alpha(out, 2, 2)).toBe(0);
  });

  it("in connected mode, keeps matches the border can't reach", () => {
    const out = applyColorKey(ringed(), opts({ mode: "connected" }));
    expect(alpha(out, 0, 0)).toBe(0);
    expect(alpha(out, 4, 2)).toBe(0);
    expect(alpha(out, 1, 1)).toBe(255);
    expect(alpha(out, 2, 2)).toBe(255);
  });

  it("in connected mode, doesn't leak through diagonal gaps", () => {
    const src = image([
      [W, K, W],
      [K, W, K],
      [W, K, W],
    ]);
    const out = applyColorKey(src, opts({ mode: "connected" }));
    expect(alpha(out, 0, 0)).toBe(0);
    expect(alpha(out, 1, 1)).toBe(255);
  });

  it("in connected mode, fades soft-band pixels the fill reaches", () => {
    const grey: Px = [220, 220, 220];
    const src = image([[W, grey, K, W]]);
    const out = applyColorKey(src, opts({ mode: "connected", tolerance: 0.02, softness: 0.3 }));
    expect(alpha(out, 1)).toBeGreaterThan(0);
    expect(alpha(out, 1)).toBeLessThan(255);
  });

  it("in connected mode, enters through already-transparent border pixels", () => {
    const clear: Px = [0, 0, 0, 0];
    const src = image([
      [clear, clear, clear],
      [clear, W, clear],
      [clear, clear, clear],
    ]);
    const out = applyColorKey(src, opts({ mode: "connected" }));
    expect(alpha(out, 1, 1)).toBe(0);
  });

  it("defringe unmixes the key color from soft edges", () => {
    const pink: Px = [255, 200, 200]; // white background tinted by a red edge
    const soft = { tolerance: 0.1, softness: 0.2 };
    const plain = applyColorKey(image([[pink]]), opts(soft));
    const clean = applyColorKey(image([[pink]]), opts({ ...soft, defringe: true }));

    const a = alpha(clean, 0) / 255;
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
    expect(alpha(clean, 0)).toBe(alpha(plain, 0)); // only color changes
    expect(rgbAt(plain, 0)).toEqual([255, 200, 200]);
    expect(rgbAt(clean, 0)).toEqual(
      [255, 200, 200].map((c) => clampByte((c - (1 - a) * 255) / a)),
    );
    // The white tint is gone: green and blue drop, red stays saturated.
    expect(rgbAt(clean, 0)[1]).toBeLessThan(200);
    expect(rgbAt(clean, 0)[0]).toBe(255);
  });

  it("defringe unmixes against the nearest key color", () => {
    const greenish: Px = [60, 200, 60];
    const out = applyColorKey(
      image([[greenish]]),
      opts({
        colors: [WHITE, { r: 0, g: 200, b: 0 }],
        tolerance: 0.1,
        softness: 0.2,
        defringe: true,
      }),
    );
    const [r, g, b] = rgbAt(out, 0);
    // Removing green spill brightens red/blue and leaves green; removing white
    // instead would have crushed red and blue to zero.
    expect(g).toBe(200);
    expect(r).toBeGreaterThan(60);
    expect(b).toBeGreaterThan(60);
  });

  it("defringe leaves fully kept pixels alone", () => {
    const out = applyColorKey(image([[W, [10, 20, 30]]]), opts({ defringe: true }));
    expect(rgbAt(out, 1)).toEqual([10, 20, 30]);
  });

  it("gives the same result with precomputed distances", () => {
    const src = ringed();
    const o = opts({ mode: "connected", tolerance: 0.05, softness: 0.2, defringe: true });
    const cached = keyDistances(src, o.colors);
    expect(Array.from(applyColorKey(src, o, cached).data)).toEqual(
      Array.from(applyColorKey(src, o).data),
    );
  });

  it("treats already-transparent pixels as zero distance", () => {
    const { distSq } = keyDistances(image([[[9, 9, 9, 0], K]]), [WHITE]);
    expect(distSq[0]).toBe(0);
    expect(distSq[1]).toBeGreaterThan(0);
  });

  it("returns an unchanged copy when there is nothing to key", () => {
    const src = image([[W, K]]);
    const out = applyColorKey(src, opts({ colors: [] }));
    expect(Array.from(out.data)).toEqual(Array.from(src.data));
    expect(out.data).not.toBe(src.data);
  });
});
