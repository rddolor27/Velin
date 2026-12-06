"use client";

type PdfJs = typeof import("pdfjs-dist");

/**
 * Point PDF.js at its worker; call before any getDocument. Takes the module
 * rather than importing it, because PDF.js touches browser globals as soon as
 * it's evaluated — pages that render on the server import it lazily.
 */
export function configurePdfWorker(pdfjs: PdfJs) {
  if (pdfjs.GlobalWorkerOptions.workerSrc) return;
  // Served from /public; version matches the installed pdfjs-dist (see plan).
  // Prefix with the base path so it resolves under a project page (/Velin/).
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  pdfjs.GlobalWorkerOptions.workerSrc = `${base}/pdf.worker.min.mjs`;
}
