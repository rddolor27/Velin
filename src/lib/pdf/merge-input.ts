"use client";

import { decodeImage, encodePixels, readPixels } from "@/lib/image/canvas";
import { jpegOrientation } from "@/lib/image/exif";
import { countPdfPages, type MergeSource } from "./merge";
import { parsePageRanges } from "./page-ranges";
import { firstPageThumbnail } from "./thumbnail";

/** For file pickers and drop zones. */
export const MERGE_ACCEPT = "application/pdf,.pdf,image/*";

/** Card thumbnails are drawn this many CSS pixels wide. */
const THUMBNAIL_WIDTH = 48;

/** A file in the merge list. */
export interface MergeEntry {
  id: string;
  file: File;
  kind: "pdf" | "image";
  /** Pages in the PDF; 1 for an image. */
  pageCount: number;
  /** Upright image size in pixels; 0 for a PDF. */
  width: number;
  height: number;
  /** Data URL for the card, once drawn. */
  thumbnail: string | null;
  /** The PDF pages to take, as typed ("1-3, 5"); blank means all. */
  pages: string;
}

export class UnsupportedFileError extends Error {
  constructor(fileName: string) {
    super(`"${fileName}" isn't a PDF or an image.`);
    this.name = "UnsupportedFileError";
  }
}

export function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name);
}

let nextId = 1;

/**
 * Read what the list shows for a file. PDF thumbnails are left for
 * `pdfThumbnail`, since rendering is slower than counting pages.
 */
export async function inspectFile(file: File): Promise<MergeEntry> {
  const entry = { id: `merge-${nextId++}`, file, thumbnail: null, pages: "" };
  if (isPdfFile(file)) {
    const pageCount = await countPdfPages(new Uint8Array(await file.arrayBuffer()), file.name);
    return { ...entry, kind: "pdf", pageCount, width: 0, height: 0 };
  }
  if (!isImageFile(file)) throw new UnsupportedFileError(file.name);
  const bitmap = await decodeImage(file);
  try {
    return {
      ...entry,
      kind: "image",
      pageCount: 1,
      width: bitmap.width,
      height: bitmap.height,
      thumbnail: imageThumbnail(bitmap),
    };
  } finally {
    bitmap.close();
  }
}

export async function pdfThumbnail(file: File): Promise<string> {
  return firstPageThumbnail(await file.arrayBuffer(), THUMBNAIL_WIDTH);
}

function imageThumbnail(bitmap: ImageBitmap): string {
  const width = THUMBNAIL_WIDTH * 2;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.max(1, Math.round((bitmap.height / bitmap.width) * width));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // the page it'll sit on
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

/** The pages an entry contributes, or null if its page ranges don't parse. */
export function entryPages(entry: MergeEntry): number[] | null {
  return entry.kind === "pdf" ? parsePageRanges(entry.pages, entry.pageCount) : [0];
}

const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpeg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/** What to merge for an entry. pdf-lib takes PNG and upright JPEG; anything else is redrawn. */
export async function toMergeSource(entry: MergeEntry): Promise<MergeSource> {
  const bytes = new Uint8Array(await entry.file.arrayBuffer());
  const name = entry.file.name;
  if (entry.kind === "pdf") {
    const pages = entryPages(entry);
    if (!pages) throw new Error(`Check the pages chosen for "${name}".`);
    return { kind: "pdf", name, bytes, pages };
  }

  const image = { kind: "image" as const, name, width: entry.width, height: entry.height };
  if (isPng(bytes)) return { ...image, bytes, format: "png" };
  if (isJpeg(bytes) && jpegOrientation(bytes) === 1) return { ...image, bytes, format: "jpg" };

  // WebP, GIF, rotated phone JPEGs…: draw upright, then keep photos compact as
  // JPEG and anything with transparency as PNG.
  const bitmap = await decodeImage(entry.file);
  try {
    const pixels = readPixels(bitmap);
    const opaque = isOpaque(pixels.data);
    const blob = await encodePixels(pixels, opaque ? "image/jpeg" : "image/png", 0.92);
    return { ...image, bytes: new Uint8Array(await blob.arrayBuffer()), format: opaque ? "jpg" : "png" };
  } finally {
    bitmap.close();
  }
}

function isOpaque(rgba: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 255) return false;
  return true;
}
