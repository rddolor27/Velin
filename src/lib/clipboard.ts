"use client";

import { useEffect } from "react";

/** The first image file in a paste event, if any. */
export function imageFromPaste(e: ClipboardEvent): File | null {
  for (const item of Array.from(e.clipboardData?.items ?? [])) {
    if (item.kind === "file" && item.type.startsWith("image/")) return item.getAsFile();
  }
  return null;
}

/** Call `onImage` when an image is pasted anywhere on the page (text fields excepted). */
export function usePasteImage(onImage: (file: File) => void) {
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      const file = imageFromPaste(e);
      if (!file) return;
      e.preventDefault();
      onImage(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [onImage]);
}

/** Whether this browser can put images on the clipboard. */
export function canCopyImages(): boolean {
  return typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";
}

/**
 * Put a PNG on the clipboard. It takes the PNG as a promise because Safari only
 * allows the write if it starts inside the click handler — before a slow
 * encode has finished — so call this synchronously from the handler.
 */
export function copyPng(png: Promise<Blob>): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
