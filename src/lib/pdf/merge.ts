import { PDFDocument } from "pdf-lib";

/** How pages made from images are sized. */
export type ImagePageSize = "a4" | "letter" | "fit";

/** Images are placed at 96 dpi, the size they appear at on screen. */
const PT_PER_PX = 72 / 96;
/** Portrait [width, height] in points. */
const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;
/** Breathing room around an image on an A4 or Letter page. */
const MARGIN = 36;

export interface ImagePlacement {
  pageWidth: number;
  pageHeight: number;
  /** The image rectangle, in pdf-lib's bottom-left-origin points. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The page for an image of `width`×`height` px. "fit" makes the page the
 * image's size; A4 and Letter turn to match the image and center it.
 */
export function placeImage(width: number, height: number, size: ImagePageSize): ImagePlacement {
  const naturalWidth = width * PT_PER_PX;
  const naturalHeight = height * PT_PER_PX;
  if (size === "fit") {
    return {
      pageWidth: naturalWidth,
      pageHeight: naturalHeight,
      x: 0,
      y: 0,
      width: naturalWidth,
      height: naturalHeight,
    };
  }
  const [short, long] = PAGE_SIZES[size];
  const landscape = width > height;
  const pageWidth = landscape ? long : short;
  const pageHeight = landscape ? short : long;
  // Shrink to fit inside the margins, but never enlarge: that only blurs.
  const scale = Math.min(
    (pageWidth - 2 * MARGIN) / naturalWidth,
    (pageHeight - 2 * MARGIN) / naturalHeight,
    1,
  );
  const w = naturalWidth * scale;
  const h = naturalHeight * scale;
  return { pageWidth, pageHeight, x: (pageWidth - w) / 2, y: (pageHeight - h) / 2, width: w, height: h };
}

export type MergeSource =
  | {
      kind: "pdf";
      name: string;
      bytes: Uint8Array;
      /** Zero-based page indices to take, in order. */
      pages: number[];
    }
  | {
      kind: "image";
      name: string;
      /** PNG or JPEG data, already upright. */
      bytes: Uint8Array;
      format: "png" | "jpg";
      width: number;
      height: number;
    };

export class EncryptedPdfError extends Error {
  constructor(readonly fileName: string) {
    super(`"${fileName}" is password-protected, so its pages can't be copied.`);
    this.name = "EncryptedPdfError";
  }
}

async function loadPdf(bytes: Uint8Array, name: string): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes);
  } catch (err) {
    // pdf-lib can't decrypt; copying from an encrypted file would write garbage.
    // Its errors are ES5 classes, so `instanceof EncryptedPDFError` fails — match the message.
    if (/\bencrypted\b/i.test((err as Error)?.message ?? "")) throw new EncryptedPdfError(name);
    throw err;
  }
}

/** Page count of a PDF. Throws EncryptedPdfError for protected files. */
export async function countPdfPages(bytes: Uint8Array, name: string): Promise<number> {
  return (await loadPdf(bytes, name)).getPageCount();
}

/** One PDF from many: PDF pages are copied as they are, and each image becomes a page. */
export async function mergeToPdf(
  sources: MergeSource[],
  imagePageSize: ImagePageSize,
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const source of sources) {
    if (source.kind === "pdf") {
      const doc = await loadPdf(source.bytes, source.name);
      for (const page of await out.copyPages(doc, source.pages)) out.addPage(page);
    } else {
      const image =
        source.format === "png" ? await out.embedPng(source.bytes) : await out.embedJpg(source.bytes);
      const place = placeImage(source.width, source.height, imagePageSize);
      out
        .addPage([place.pageWidth, place.pageHeight])
        .drawImage(image, { x: place.x, y: place.y, width: place.width, height: place.height });
    }
  }
  return out.save();
}
