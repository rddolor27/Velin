export interface RGB {
  r: number;
  g: number;
  b: number;
}

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** "#1a2b3c", "1a2b3c" or "#abc" → RGB; anything else → null. */
export function parseHex(input: string): RGB | null {
  const match = HEX.exec(input.trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? [...match[1]].map((c) => c + c).join("") : match[1];
  const n = parseInt(hex, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

const channelHex = (v: number) =>
  Math.round(Math.min(255, Math.max(0, v)))
    .toString(16)
    .padStart(2, "0");

export function toHex({ r, g, b }: RGB): string {
  return `#${channelHex(r)}${channelHex(g)}${channelHex(b)}`;
}

/**
 * "Redmean" weighted RGB distance, squared. It follows perceived difference far
 * better than plain RGB distance (green counts most, red/blue weights shift with
 * redness) while staying cheap enough to run per pixel.
 */
function redmeanSquared(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) {
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

// Black ↔ white is the largest redmean distance, so it normalises the scale.
const MAX_DISTANCE = Math.sqrt(redmeanSquared(0, 0, 0, 255, 255, 255));

/** Perceptual distance of two colors given as channels, 0 (same) – 1 (black vs white). */
export function channelDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  return Math.sqrt(redmeanSquared(r1, g1, b1, r2, g2, b2)) / MAX_DISTANCE;
}

/** Perceptual distance of two colors, 0 (same) – 1 (black vs white). */
export function colorDistance(a: RGB, b: RGB): number {
  return channelDistance(a.r, a.g, a.b, b.r, b.g, b.b);
}
