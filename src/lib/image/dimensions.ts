export interface Size {
  width: number;
  height: number;
}

/** Scale (≤ 1) that keeps a `width × height` image within `maxPixels` of area. */
export function scaleToFitArea(width: number, height: number, maxPixels: number): number {
  const area = width * height;
  return area > maxPixels ? Math.sqrt(maxPixels / area) : 1;
}

/** Whole-pixel size of `width × height` scaled by `scale`, never below 1×1. */
export function scaledSize(width: number, height: number, scale: number): Size {
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Shrink so the longer side is at most `maxSide`, keeping the aspect ratio. Never enlarges. */
export function fitLongestSide(width: number, height: number, maxSide: number): Size {
  return scaledSize(width, height, Math.min(1, maxSide / Math.max(width, height)));
}

/** Largest size with the image's aspect ratio that fits inside the box. */
export function fitInBox(width: number, height: number, boxWidth: number, boxHeight: number): Size {
  if (width <= 0 || height <= 0 || boxWidth <= 0 || boxHeight <= 0) return { width: 0, height: 0 };
  const scale = Math.min(boxWidth / width, boxHeight / height);
  return { width: width * scale, height: height * scale };
}
