import { channelDistance, type RGB } from "./color";

/** Raw RGBA pixels, row-major — the shape of ImageData without needing the DOM. */
export interface PixelBuffer {
  /** ArrayBuffer-backed, as `new ImageData()` requires. */
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

/** Tolerance slider 0–100 spans distances 0–0.5: half of black ↔ white is plenty. */
export const MAX_TOLERANCE = 0.5;
/** Softness slider 0–100 spans a fade band 0–0.25 wide above the tolerance. */
export const MAX_SOFTNESS = 0.25;

/**
 * - `connected`: remove only background reachable from the image border, so
 *   matching colors enclosed by the subject (eyes, letter counters) survive.
 * - `global`: remove every matching pixel, wherever it is.
 */
export type KeyMode = "connected" | "global";

export interface ColorKeyOptions {
  /** Background colors to remove. */
  colors: RGB[];
  /** Distance (0–1, see `colorDistance`) up to which a pixel is removed outright. */
  tolerance: number;
  /** Width (0–1) of the band above `tolerance` that fades from clear to opaque. */
  softness: number;
  mode: KeyMode;
  /** Strip the key color's tint from semi-transparent edge pixels (no halo). */
  defringe: boolean;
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

/**
 * Flood fill from the border through removable pixels (keep < 255), then reset
 * every pixel the fill never reached back to fully kept. 4-connected, so the
 * fill can't slip through a diagonal gap in a thin anti-aliased line.
 */
export function keepOnlyBorderConnected(keep: Uint8ClampedArray, width: number, height: number) {
  const count = width * height;
  if (count === 0) return;
  const reached = new Uint8Array(count);
  // Each pixel is queued at most once, so a flat array doubles as the queue.
  const queue = new Uint32Array(count);
  let head = 0;
  let tail = 0;
  const visit = (i: number) => {
    if (reached[i] || keep[i] === 255) return;
    reached[i] = 1;
    queue[tail++] = i;
  };

  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }

  while (head < tail) {
    const i = queue[head++];
    const x = i % width;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < count - width) visit(i + width);
  }

  for (let i = 0; i < count; i++) if (!reached[i]) keep[i] = 255;
}

/** Return a copy of `buf` with the key colors made transparent. The input is untouched. */
export function applyColorKey(buf: PixelBuffer, options: ColorKeyOptions): PixelBuffer {
  const { keep, nearest } = computeKeep(buf, options);
  if (options.mode === "connected") keepOnlyBorderConnected(keep, buf.width, buf.height);
  const src = buf.data;
  const out = new Uint8ClampedArray(src);

  for (let i = 0, p = 0; i < keep.length; i++, p += 4) {
    const k = keep[i];
    if (k === 255) continue;
    // Scale rather than overwrite, so pixels that were already translucent stay so.
    out[p + 3] = (src[p + 3] * k) / 255;

    if (options.defringe && k > 0) {
      // Treat the pixel as the subject blended over the key color,
      // C = a·F + (1 − a)·B, and solve for the subject color F. Without this,
      // soft edges keep a rim of the old background. The clamped array rounds
      // and clips overshoot from the alpha being an estimate.
      const a = k / 255;
      const key = options.colors[nearest[i]];
      out[p] = (src[p] - (1 - a) * key.r) / a;
      out[p + 1] = (src[p + 1] - (1 - a) * key.g) / a;
      out[p + 2] = (src[p + 2] - (1 - a) * key.b) / a;
    }
  }
  return { data: out, width: buf.width, height: buf.height };
}
