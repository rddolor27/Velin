import { describe, expect, it } from "vitest";

import { baseName, formatBytes, outputFileName, uniqueName } from "./file-name";

describe("uniqueName", () => {
  it("numbers repeats before the extension", () => {
    const taken = new Set<string>();
    expect(uniqueName("photo.webp", taken)).toBe("photo.webp");
    expect(uniqueName("photo.webp", taken)).toBe("photo (2).webp");
    expect(uniqueName("Photo.WEBP", taken)).toBe("Photo (3).WEBP");
  });

  it("handles names without an extension", () => {
    const taken = new Set(["notes"]);
    expect(uniqueName("notes", taken)).toBe("notes (2)");
  });
});

describe("baseName", () => {
  it("drops only the last extension", () => {
    expect(baseName("report.pdf")).toBe("report");
    expect(baseName("archive.tar.gz")).toBe("archive.tar");
  });

  it("keeps names without an extension, including dotfiles", () => {
    expect(baseName("README")).toBe("README");
    expect(baseName(".env")).toBe(".env");
  });
});

describe("outputFileName", () => {
  it("adds the suffix and swaps the extension", () => {
    expect(outputFileName("photo.jpg", "no background", "png")).toBe("photo (no background).png");
    expect(outputFileName("clip.mov", "trimmed", ".mp4")).toBe("clip (trimmed).mp4");
  });

  it("omits the parentheses when there is no suffix", () => {
    expect(outputFileName("scan.png", "", "webp")).toBe("scan.webp");
  });

  it("falls back to a generic name for an empty base", () => {
    expect(outputFileName("   .png", "x", "png")).toBe("file (x).png");
  });
});

describe("formatBytes", () => {
  it("formats across units", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(23 * 1024 * 1024)).toBe("23 MB");
    expect(formatBytes(1.25 * 1024 ** 3)).toBe("1.3 GB");
  });

  it("rejects nonsense input", () => {
    expect(formatBytes(-1)).toBe("—");
    expect(formatBytes(Number.NaN)).toBe("—");
  });
});
