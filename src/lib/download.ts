"use client";

/** Save a blob through the browser's download flow — the file never leaves the device. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  // Revoke on a later task: some browsers start the download asynchronously
  // and would otherwise find the URL already gone.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
