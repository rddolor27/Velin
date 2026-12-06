import { channelDistance, type RGB } from "./color";

/** Raw RGBA pixels, row-major — the shape of ImageData without needing the DOM. */
export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Tolerance slider 0–100 spans distances 0–0.5: half of black ↔ white is plenty. */
export const MAX_TOLERANCE = 0.5;
/** Softness slider 0–100 spans a fade band 0–0.25 wide above the tolerance. */
export const MAX_SOFTNESS = 0.25;

export interface ColorKeyOptions {
  /** Background colors to remove. */
  colors: RGB[];
  /** Distance (0–1, see `colorDistance`) up to which a pixel is removed outright. */
  tolerance: number;
  /** Width (0–1) of the band above `tolerance` that fades from clear to opaque. */
  softness: number;
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/**
 * How much of each pixel survives, 0 (removed) – 255 (kept), from its distance
 * to the closest key color. Also returns which key color that was, for edge
 * clean-up. Pixels that are already fully transparent count as removed.
 */
export function computeKeep(
  { data, width, height }: PixelBuffer,
  { colors, tolerance, softness }: ColorKeyOptions,
): { keep: Uint8ClampedArray; nearest: Uint8Array } {
  const count = width * height;
  const keep = new Uint8ClampedArray(count).fill(255);
  const nearest = new Uint8Array(count);
  if (colors.length === 0) return { keep, nearest };

  for (let i = 0, p = 0; i < count; i++, p += 4) {
    if (data[p + 3] === 0) {
      keep[i] = 0;
      continue;
    }
    let best = Infinity;
    for (let k = 0; k < colors.length; k++) {
      const c = colors[k];
      const d = channelDistance(data[p], data[p + 1], data[p + 2], c.r, c.g, c.b);
      if (d < best) {
        best = d;
        nearest[i] = k;
      }
    }
    if (best <= tolerance) keep[i] = 0;
    else if (best < tolerance + softness) keep[i] = smoothstep((best - tolerance) / softness) * 255;
  }
  return { keep, nearest };
}

/** Return a copy of `buf` with the key colors made transparent. The input is untouched. */
export function applyColorKey(buf: PixelBuffer, options: ColorKeyOptions): PixelBuffer {
  const { keep } = computeKeep(buf, options);
  const src = buf.data;
  const out = new Uint8ClampedArray(src);

  for (let i = 0, p = 0; i < keep.length; i++, p += 4) {
    const k = keep[i];
    if (k === 255) continue;
    // Scale rather than overwrite, so pixels that were already translucent stay so.
    out[p + 3] = (src[p + 3] * k) / 255;
  }
  return { data: out, width: buf.width, height: buf.height };
}
