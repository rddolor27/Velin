import { RAW_DISTANCE_MAX, rawDistanceSquared, type RGB } from "./color";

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

/** Per-pixel distance to the closest key color. Depends only on the image and the colors. */
export interface KeyDistances {
  /** Squared raw distance (see `rawDistanceSquared`); 0 for already-transparent pixels. */
  distSq: Float32Array;
  /** Index of the closest key color, for edge clean-up. */
  nearest: Uint8Array;
}

/**
 * The expensive half of keying. It only changes when the colors do, so callers
 * can compute it once and re-threshold it cheaply while sliders move.
 */
export function keyDistances({ data, width, height }: PixelBuffer, colors: RGB[]): KeyDistances {
  const count = width * height;
  const distSq = new Float32Array(count).fill(Infinity);
  const nearest = new Uint8Array(count);
  if (colors.length === 0) return { distSq, nearest };

  for (let i = 0, p = 0; i < count; i++, p += 4) {
    if (data[p + 3] === 0) {
      distSq[i] = 0; // already transparent: removable, whatever its color
      continue;
    }
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    let best = Infinity;
    let bestIndex = 0;
    for (let k = 0; k < colors.length; k++) {
      const c = colors[k];
      const d = rawDistanceSquared(r, g, b, c.r, c.g, c.b);
      if (d < best) {
        best = d;
        bestIndex = k;
      }
    }
    distSq[i] = best;
    nearest[i] = bestIndex;
  }
  return { distSq, nearest };
}

/** How much of each pixel survives, 0 (removed) – 255 (kept), given its key distance. */
export function keepFromDistances(
  { distSq }: KeyDistances,
  tolerance: number,
  softness: number,
): Uint8ClampedArray {
  const keep = new Uint8ClampedArray(distSq.length).fill(255);
  // Compare squared distances: most pixels are clearly background or clearly
  // subject, and only the soft band in between needs a square root.
  const lo = tolerance * RAW_DISTANCE_MAX;
  const hi = (tolerance + softness) * RAW_DISTANCE_MAX;
  const loSq = lo * lo;
  const hiSq = hi * hi;

  for (let i = 0; i < distSq.length; i++) {
    const d = distSq[i];
    if (d <= loSq) keep[i] = 0;
    else if (d < hiSq) keep[i] = smoothstep((Math.sqrt(d) - lo) / (hi - lo)) * 255;
  }
  return keep;
}

/**
 * Flood fill from the border through removable pixels (keep < 255), then reset
 * every pixel the fill never reached back to fully kept. 4-connected, so the
 * fill can't slip through a diagonal gap in a thin anti-aliased line.
 */
export function keepOnlyBorderConnected(keep: Uint8ClampedArray, width: number, height: number) {
  const count = width * height;
  if (count === 0) return;
  // 0 = unseen, 1 = reached. Each pixel is queued at most once, so a flat
  // array doubles as the queue.
  const reached = new Uint8Array(count);
  const queue = new Uint32Array(count);
  let tail = 0;

  const seed = (i: number) => {
    if (reached[i] || keep[i] === 255) return;
    reached[i] = 1;
    queue[tail++] = i;
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }

  // The hot loop: neighbour checks are inlined rather than calling `seed`.
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const x = i % width;
    let j = i - 1;
    if (x > 0 && !reached[j] && keep[j] !== 255) {
      reached[j] = 1;
      queue[tail++] = j;
    }
    j = i + 1;
    if (x < width - 1 && !reached[j] && keep[j] !== 255) {
      reached[j] = 1;
      queue[tail++] = j;
    }
    j = i - width;
    if (j >= 0 && !reached[j] && keep[j] !== 255) {
      reached[j] = 1;
      queue[tail++] = j;
    }
    j = i + width;
    if (j < count && !reached[j] && keep[j] !== 255) {
      reached[j] = 1;
      queue[tail++] = j;
    }
  }

  for (let i = 0; i < count; i++) if (!reached[i]) keep[i] = 255;
}

/**
 * Return a copy of `buf` with the key colors made transparent. The input is
 * untouched. Pass `distances` (from `keyDistances` with the same colors) to
 * skip recomputing them, e.g. while only tolerance or softness changes.
 */
export function applyColorKey(
  buf: PixelBuffer,
  options: ColorKeyOptions,
  distances: KeyDistances = keyDistances(buf, options.colors),
): PixelBuffer {
  const { nearest } = distances;
  const keep = keepFromDistances(distances, options.tolerance, options.softness);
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
