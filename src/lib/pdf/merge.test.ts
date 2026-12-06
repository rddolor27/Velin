import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";

import { EncryptedPdfError, countPdfPages, mergeToPdf, placeImage } from "./merge";

/** A 1×1 PNG. */
const PIXEL_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

async function pdfWithPages(...sizes: [number, number][]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const size of sizes) doc.addPage(size);
  return doc.save();
}

async function pageSizes(bytes: Uint8Array): Promise<[number, number][]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => {
    const { width, height } = p.getSize();
    return [Math.round(width), Math.round(height)];
  });
}

describe("placeImage", () => {
  it("makes a 'fit' page the image's size at 96 dpi", () => {
    expect(placeImage(960, 480, "fit")).toEqual({
      pageWidth: 720,
      pageHeight: 360,
      x: 0,
      y: 0,
      width: 720,
      height: 360,
    });
  });

  it("turns A4 to match the image and shrinks it inside the margins", () => {
    const portrait = placeImage(3000, 4000, "a4");
    expect([portrait.pageWidth, portrait.pageHeight]).toEqual([595.28, 841.89]);
    const landscape = placeImage(4000, 3000, "a4");
    expect([landscape.pageWidth, landscape.pageHeight]).toEqual([841.89, 595.28]);
    expect(landscape.height).toBeCloseTo(595.28 - 72);
    expect(landscape.width / landscape.height).toBeCloseTo(4 / 3);
  });

  it("centers a small image without enlarging it", () => {
    const place = placeImage(200, 100, "letter");
    expect(place).toMatchObject({ width: 150, height: 75 });
    expect(place.x).toBeCloseTo((792 - 150) / 2);
    expect(place.y).toBeCloseTo((612 - 75) / 2);
  });
});

describe("mergeToPdf", () => {
  it("copies chosen pages in order and adds images as pages", async () => {
    const a = await pdfWithPages([200, 300], [210, 310]);
    const b = await pdfWithPages([400, 500], [410, 510], [420, 520]);
    const merged = await mergeToPdf(
      [
        { kind: "pdf", name: "a.pdf", bytes: a, pages: [0, 1] },
        { kind: "image", name: "dot.png", bytes: PIXEL_PNG, format: "png", width: 1, height: 1 },
        { kind: "pdf", name: "b.pdf", bytes: b, pages: [2, 0] },
      ],
      "a4",
    );
    expect(await pageSizes(merged)).toEqual([
      [200, 300],
      [210, 310],
      [595, 842],
      [420, 520],
      [400, 500],
    ]);
  });

  it("counts pages and refuses encrypted files by name", async () => {
    expect(await countPdfPages(await pdfWithPages([100, 100], [100, 100]), "two.pdf")).toBe(2);

    const encrypted = new TextEncoder().encode(
      [
        "%PDF-1.4",
        "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
        "2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj",
        "3 0 obj << /Filter /Standard /V 1 /R 2 /O (x) /U (x) /P -4 >> endobj",
        "trailer << /Root 1 0 R /Encrypt 3 0 R >>",
        "%%EOF",
      ].join("\n"),
    );
    await expect(countPdfPages(encrypted, "secret.pdf")).rejects.toBeInstanceOf(EncryptedPdfError);
    await expect(countPdfPages(encrypted, "secret.pdf")).rejects.toThrow(/"secret\.pdf"/);
  });
});
