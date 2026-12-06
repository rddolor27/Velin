/** "report.final.pdf" → "report.final". Only the last extension is dropped. */
export function baseName(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  // dot === 0 is a dotfile like ".env": all name, no extension.
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

/** Name a tool's output after its input: ("photo.jpg", "no background", "png") → "photo (no background).png". */
export function outputFileName(inputName: string, suffix: string, extension: string): string {
  const base = baseName(inputName).trim() || "file";
  const ext = extension.startsWith(".") ? extension : `.${extension}`;
  return suffix ? `${base} (${suffix})${ext}` : `${base}${ext}`;
}

const UNITS = ["B", "KB", "MB", "GB", "TB"];

/** Human-readable size in binary units: 512 B, 1.5 KB, 23 MB. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  if (unit === 0) return `${value} B`;
  // One decimal while it still carries information, whole numbers after.
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${UNITS[unit]}`;
}
