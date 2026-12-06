"use client";

import { configurePdfWorker } from "./worker";

/** The first page of a PDF as a JPEG data URL, `width` CSS pixels wide. */
export async function firstPageThumbnail(bytes: ArrayBuffer, width: number): Promise<string> {
  // Imported here, not at the top: PDF.js can't be evaluated during server rendering.
  const pdfjs = await import("pdfjs-dist");
  configurePdfWorker(pdfjs);
  // PDF.js detaches the buffer it's given; keep the caller's intact.
  const task = pdfjs.getDocument({ data: bytes.slice(0) });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const scale = (width * (window.devicePixelRatio || 1)) / page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2d context unavailable");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    void task.destroy();
  }
}
