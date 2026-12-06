const SOI = 0xffd8;
const APP1 = 0xffe1;
const SOS = 0xffda;
const EXIF = 0x45786966; // "Exif"
const ORIENTATION_TAG = 0x0112;

/**
 * The EXIF orientation (1–8) of a JPEG, or 1 if it has none. Phones store
 * photos sideways and set this flag; browsers honour it, PDF viewers don't, so
 * an oriented JPEG has to be re-encoded upright before it's embedded.
 */
export function jpegOrientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.byteLength < 4 || view.getUint16(0) !== SOI) return 1;

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset);
    if (marker >> 8 !== 0xff || marker === SOS) return 1; // metadata is all before the image data
    const length = view.getUint16(offset + 2);
    if (
      marker === APP1 &&
      length >= 16 &&
      offset + 10 <= view.byteLength &&
      view.getUint32(offset + 4) === EXIF &&
      view.getUint16(offset + 8) === 0
    ) {
      return tiffOrientation(view, offset + 10, offset + 2 + length) ?? 1;
    }
    offset += 2 + length;
  }
  return 1;
}

/** The orientation tag from the first IFD of the TIFF block in [start, end). */
function tiffOrientation(view: DataView, start: number, end: number): number | null {
  end = Math.min(end, view.byteLength);
  if (start + 8 > end) return null;
  const byteOrder = view.getUint16(start);
  if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) return null; // "II" or "MM"
  const little = byteOrder === 0x4949;
  if (view.getUint16(start + 2, little) !== 42) return null;

  const ifd = start + view.getUint32(start + 4, little);
  if (ifd + 2 > end) return null;
  const entries = view.getUint16(ifd, little);
  for (let i = 0; i < entries; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > end) return null;
    if (view.getUint16(entry, little) === ORIENTATION_TAG) {
      const value = view.getUint16(entry + 8, little);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}
