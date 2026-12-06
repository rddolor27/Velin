"use client";

import * as pdfjs from "pdfjs-dist";

let workerConfigured = false;

/** Point PDF.js at its worker. Call before any getDocument. */
export function ensurePdfWorker() {
  if (workerConfigured) return;
  // Served from /public; version matches the installed pdfjs-dist (see plan).
  // Prefix with the base path so it resolves under a project page (/Velin/).
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  pdfjs.GlobalWorkerOptions.workerSrc = `${base}/pdf.worker.min.mjs`;
  workerConfigured = true;
}
