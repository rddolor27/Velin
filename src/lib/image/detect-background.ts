import { channelDistance, type RGB } from "./color";
import type { PixelBuffer } from "./color-key";

export interface DetectedBackground {
  color: RGB;
  /** Share of (opaque) border pixels that match the color, 0–1. */
  coverage: number;
}

/** Border pixels this close to the dominant color count as the same background. */
const MATCH_DISTANCE = 0.1;

/** Visit each border pixel exactly once, skipping ones that are already transparent. */
function borderPixels({ data, width, height }: PixelBuffer): number[] {
  const offsets: number[] = [];
  const add = (x: number, y: number) => {
    const p = (y * width + x) * 4;
    if (data[p + 3] >= 128) offsets.push(p);
  };
  for (let x = 0; x < width; x++) {
    add(x, 0);
    if (height > 1) add(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    add(0, y);
    if (width > 1) add(width - 1, y);
  }
  return offsets;
}

/**
 * Guess the background as the dominant color around the image's edge. Returns
 * null when the border is entirely transparent (nothing left to key out).
 */
export function detectBackground(buf: PixelBuffer): DetectedBackground | null {
  const { data } = buf;
  const offsets = borderPixels(buf);
  if (offsets.length === 0) return null;

  // Pass 1: histogram on a coarse grid (3 bits per channel) to find the mode.
  const counts = new Uint32Array(512);
  const sums = new Float64Array(512 * 3);
  for (const p of offsets) {
    const bin = ((data[p] >> 5) << 6) | ((data[p + 1] >> 5) << 3) | (data[p + 2] >> 5);
    counts[bin]++;
    sums[bin * 3] += data[p];
    sums[bin * 3 + 1] += data[p + 1];
    sums[bin * 3 + 2] += data[p + 2];
  }
  let mode = 0;
  for (let bin = 1; bin < 512; bin++) if (counts[bin] > counts[mode]) mode = bin;
  const seed = {
    r: sums[mode * 3] / counts[mode],
    g: sums[mode * 3 + 1] / counts[mode],
    b: sums[mode * 3 + 2] / counts[mode],
  };

  // Pass 2: a flat background with noise can straddle grid lines and split
  // across bins, so gather everything near the seed for the real mean and share.
  let n = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const p of offsets) {
    if (channelDistance(data[p], data[p + 1], data[p + 2], seed.r, seed.g, seed.b) <= MATCH_DISTANCE) {
      n++;
      r += data[p];
      g += data[p + 1];
      b += data[p + 2];
    }
  }
  return {
    color: { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) },
    coverage: n / offsets.length,
  };
}
