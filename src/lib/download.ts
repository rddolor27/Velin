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

/** Download raw bytes, e.g. a saved PDF. */
export function downloadBytes(bytes: Uint8Array, fileName: string, type: string) {
  // Copy into a plain ArrayBuffer: Blob won't take a view of a SharedArrayBuffer.
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  downloadBlob(new Blob([buffer], { type }), fileName);
}
