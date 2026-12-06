import { outputFileName } from "@/lib/file-name";

export type ImageFormat = "jpeg" | "png" | "webp";

export interface ImageFormatInfo {
  label: string;
  mimeType: string;
  extension: string;
  /** Takes a quality setting, trading detail for size. */
  lossy: boolean;
  /** Keeps transparency. */
  alpha: boolean;
}

export const IMAGE_FORMATS: Record<ImageFormat, ImageFormatInfo> = {
  jpeg: { label: "JPEG", mimeType: "image/jpeg", extension: "jpg", lossy: true, alpha: false },
  png: { label: "PNG", mimeType: "image/png", extension: "png", lossy: false, alpha: true },
  webp: { label: "WebP", mimeType: "image/webp", extension: "webp", lossy: true, alpha: true },
};

const SAME_FORMAT: Record<ImageFormat, RegExp> = {
  jpeg: /\.jpe?g$/i,
  png: /\.png$/i,
  webp: /\.webp$/i,
};

/**
 * "photo.png" → "photo.webp". Re-saving in the same format adds "(optimized)",
 * so the result isn't mistaken for the original.
 */
export function convertedName(inputName: string, format: ImageFormat): string {
  const suffix = SAME_FORMAT[format].test(inputName) ? "optimized" : "";
  return outputFileName(inputName, suffix, IMAGE_FORMATS[format].extension);
}

/** Change from `before` to `after` bytes, like "−72%" or "+5%". */
export function sizeChange(before: number, after: number): string {
  if (before <= 0) return "";
  const percent = Math.round(((after - before) / before) * 100);
  if (percent === 0) return "±0%";
  return `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`;
}
