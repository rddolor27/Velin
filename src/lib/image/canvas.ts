"use client";

import type { PixelBuffer } from "./color-key";
import { fitLongestSide, scaleToFitArea, scaledSize } from "./dimensions";

/**
 * Browsers cap canvas area — Safari is the tightest at roughly 16.7M pixels,
 * past which a canvas silently stays blank. Same budget as lib/pdf/render.ts.
 */
export const MAX_CANVAS_PIXELS = 16_000_000;

/** Decode an image file into a bitmap, honouring EXIF orientation. */
export async function decodeImage(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Some formats (SVG in most browsers) only decode through an <img>.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return await createImageBitmap(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export function context2d(canvas: HTMLCanvasElement, willReadFrequently = false) {
  const ctx = canvas.getContext("2d", { willReadFrequently });
  if (!ctx) throw new Error("Canvas 2D isn't available in this browser.");
  return ctx;
}

/** Read a bitmap's RGBA pixels, downscaled if needed so the area stays within `maxPixels`. */
export function readPixels(source: ImageBitmap, maxPixels = MAX_CANVAS_PIXELS): PixelBuffer {
  const scale = scaleToFitArea(source.width, source.height, maxPixels);
  const { width, height } = scaledSize(source.width, source.height, scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = context2d(canvas, true);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  return { data: ctx.getImageData(0, 0, width, height).data, width, height };
}

/**
 * A small preview of `bitmap` as a data URL, its longer side at most `maxSide`
 * pixels. With a `background` it's flattened onto that color as JPEG; without,
 * it's WebP (PNG where the browser can't write WebP), keeping transparency.
 */
export function bitmapThumbnail(bitmap: ImageBitmap, maxSide: number, background?: string): string {
  const { width, height } = fitLongestSide(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = context2d(canvas);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  return background ? canvas.toDataURL("image/jpeg", 0.8) : canvas.toDataURL("image/webp", 0.8);
}

/** Show pixels on a canvas, resizing its backing store to match. */
export function paintPixels(canvas: HTMLCanvasElement, { data, width, height }: PixelBuffer) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  context2d(canvas).putImageData(new ImageData(data, width, height), 0, 0);
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = "image/png",
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the image."))),
      type,
      quality,
    ),
  );
}

/** Encode pixels to an image file (PNG keeps the transparency). */
export function encodePixels(buf: PixelBuffer, type = "image/png", quality?: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  paintPixels(canvas, buf);
  return canvasToBlob(canvas, type, quality);
}
