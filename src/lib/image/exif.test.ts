import { describe, expect, it } from "vitest";

import { jpegOrientation } from "./exif";

/** SOI, then an APP1 Exif segment holding one IFD entry: orientation = `value`. */
function jpegWithOrientation(value: number, little: boolean): Uint8Array {
  const tiff = new DataView(new ArrayBuffer(26));
  tiff.setUint16(0, little ? 0x4949 : 0x4d4d);
  tiff.setUint16(2, 42, little);
  tiff.setUint32(4, 8, little); // first IFD right after the header
  tiff.setUint16(8, 1, little); // one entry
  tiff.setUint16(10, 0x0112, little); // orientation
  tiff.setUint16(12, 3, little); // SHORT
  tiff.setUint32(14, 1, little); // count
  tiff.setUint16(18, value, little);
  tiff.setUint32(22, 0, little); // no next IFD

  const segmentLength = 2 + 6 + tiff.byteLength;
  const bytes = new Uint8Array(2 + 2 + segmentLength + 2);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0xffd8);
  view.setUint16(2, 0xffe1);
  view.setUint16(4, segmentLength);
  bytes.set([0x45, 0x78, 0x69, 0x66, 0, 0], 6); // "Exif\0\0"
  bytes.set(new Uint8Array(tiff.buffer), 12);
  view.setUint16(bytes.length - 2, 0xffda);
  return bytes;
}

describe("jpegOrientation", () => {
  it("reads the orientation in either byte order", () => {
    expect(jpegOrientation(jpegWithOrientation(6, true))).toBe(6);
    expect(jpegOrientation(jpegWithOrientation(8, false))).toBe(8);
    expect(jpegOrientation(jpegWithOrientation(1, true))).toBe(1);
  });

  it("finds the Exif segment after other segments", () => {
    const app0 = [0xff, 0xe0, 0x00, 0x04, 0x00, 0x00];
    const oriented = jpegWithOrientation(3, true);
    const bytes = new Uint8Array([0xff, 0xd8, ...app0, ...oriented.slice(2)]);
    expect(jpegOrientation(bytes)).toBe(3);
  });

  it("defaults to 1 without EXIF, for other formats, and for nonsense values", () => {
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBe(1);
    expect(jpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(1);
    expect(jpegOrientation(jpegWithOrientation(42, true))).toBe(1);
  });

  it("survives a truncated file", () => {
    expect(jpegOrientation(jpegWithOrientation(6, true).slice(0, 20))).toBe(1);
    expect(jpegOrientation(new Uint8Array([0xff]))).toBe(1);
  });
});
