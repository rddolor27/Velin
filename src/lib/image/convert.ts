"use client";

import { MAX_CANVAS_PIXELS, bitmapThumbnail, canvasToBlob, context2d, decodeImage } from "./canvas";
import { fitLongestSide, scaleToFitArea, scaledSize } from "./dimensions";
import { IMAGE_FORMATS, type ImageFormat } from "./formats";

/** For file pickers and drop zones. Some systems give HEIC files no image type. */
export const CONVERT_ACCEPT = "image/*,.heic,.heif";

const IMAGE_NAME = /\.(png|jpe?g|webp|gif|bmp|avif|svg|ico|heic|heif|tiff?)$/i;

/** Longest side of a card thumbnail: sharp at 2× density on the widest cards. */
const THUMBNAIL_SIDE = 480;

/** An image in the converter's list. */
export interface ConvertEntry {
  id: string;
  file: File;
  /** Upright size in pixels. */
  width: number;
  height: number;
  /** Data URL for the card; keeps transparency. */
  thumbnail: string;
}

let nextId = 1;

/** Decode a file far enough to show its card. Throws if the browser can't read it. */
export async function inspectImage(file: File): Promise<ConvertEntry> {
  if (!file.type.startsWith("image/") && !IMAGE_NAME.test(file.name)) {
    throw new Error(`"${file.name}" isn't an image.`);
  }
  const bitmap = await decodeImage(file);
  try {
    return {
      id: `image-${nextId++}`,
      file,
      width: bitmap.width,
      height: bitmap.height,
      thumbnail: bitmapThumbnail(bitmap, THUMBNAIL_SIDE),
    };
  } finally {
    bitmap.close();
  }
}

export interface ConvertOptions {
  format: ImageFormat;
  /** 0–1; only lossy formats use it. */
  quality: number;
  /** Shrink so the longer side is at most this many pixels; null keeps the size. */
  maxSide: number | null;
  /** CSS color that fills transparent areas when the format can't keep them. */
  background: string;
}

export interface ConvertResult {
  blob: Blob;
  width: number;
  height: number;
}

export class UnsupportedFormatError extends Error {
  constructor(label: string) {
    super(`Your browser can't save ${label} images.`);
    this.name = "UnsupportedFormatError";
  }
}

const encodable = new Map<ImageFormat, Promise<boolean>>();

/** Whether this browser can write `format`. Safari, for one, can't write WebP. */
export function canEncode(format: ImageFormat): Promise<boolean> {
  let result = encodable.get(format);
  if (!result) {
    const { mimeType } = IMAGE_FORMATS[format];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    // Browsers quietly write PNG for types they don't support.
    result = canvasToBlob(canvas, mimeType).then(
      (blob) => blob.type === mimeType,
      () => false,
    );
    encodable.set(format, result);
  }
  return result;
}

/**
 * Re-encode an image, optionally smaller. The output is drawn fresh from the
 * decoded pixels, so EXIF data such as camera details and location is left
 * behind, and a phone photo's rotation is baked into the pixels.
 */
export async function convertImage(file: Blob, options: ConvertOptions): Promise<ConvertResult> {
  const format = IMAGE_FORMATS[options.format];
  const bitmap = await decodeImage(file);
  try {
    const target = options.maxSide
      ? fitLongestSide(bitmap.width, bitmap.height, options.maxSide)
      : { width: bitmap.width, height: bitmap.height };
    const { width, height } = scaledSize(
      target.width,
      target.height,
      scaleToFitArea(target.width, target.height, MAX_CANVAS_PIXELS),
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = context2d(canvas);
    if (!format.alpha) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, width, height);
    }
    drawScaled(ctx, bitmap, width, height);

    const blob = await canvasToBlob(canvas, format.mimeType, format.lossy ? options.quality : undefined);
    if (blob.type !== format.mimeType) throw new UnsupportedFormatError(format.label);
    return { blob, width, height };
  } finally {
    bitmap.close();
  }
}

/**
 * Draw `source` into `ctx` at `width × height`. A single drawImage blends only
 * the few source pixels nearest each output pixel, so big reductions come out
 * jagged in some browsers; halving step by step averages every pixel in.
 */
function drawScaled(ctx: CanvasRenderingContext2D, source: ImageBitmap, width: number, height: number) {
  let image: CanvasImageSource = source;
  let w = source.width;
  let h = source.height;
  while (w >= width * 2 && h >= height * 2) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    const step = document.createElement("canvas");
    step.width = w;
    step.height = h;
    const stepCtx = context2d(step);
    stepCtx.imageSmoothingQuality = "high";
    stepCtx.drawImage(image, 0, 0, w, h);
    image = step;
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
}
