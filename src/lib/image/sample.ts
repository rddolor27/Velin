import type { RGB } from "./color";
import type { PixelBuffer } from "./color-key";

/**
 * Average color of the (2·radius + 1)² block around (x, y), clipped to the
 * image. Averaging a few pixels keeps JPEG noise from skewing an eyedropper
 * pick. Transparent pixels are skipped unless the whole block is transparent.
 */
export function sampleColor({ data, width, height }: PixelBuffer, x: number, y: number, radius = 1): RGB {
  const cx = Math.min(width - 1, Math.max(0, Math.floor(x)));
  const cy = Math.min(height - 1, Math.max(0, Math.floor(y)));
  let n = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let yy = Math.max(0, cy - radius); yy <= Math.min(height - 1, cy + radius); yy++) {
    for (let xx = Math.max(0, cx - radius); xx <= Math.min(width - 1, cx + radius); xx++) {
      const p = (yy * width + xx) * 4;
      if (data[p + 3] === 0) continue;
      n++;
      r += data[p];
      g += data[p + 1];
      b += data[p + 2];
    }
  }
  if (n === 0) {
    const p = (cy * width + cx) * 4;
    return { r: data[p], g: data[p + 1], b: data[p + 2] };
  }
  return { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) };
}
