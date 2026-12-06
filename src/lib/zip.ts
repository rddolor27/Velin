export interface ZipEntry {
  name: string;
  data: Uint8Array;
  modified?: Date;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC-32 (IEEE), as ZIP stores it. */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** MS-DOS time and date fields; ZIP can't go before 1980. */
function dosDateTime(d: Date) {
  const year = Math.max(1980, d.getFullYear());
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

const UTF8_NAMES = 0x0800;
const LOCAL_HEADER = 30;
const CENTRAL_HEADER = 46;
const END_RECORD = 22;

/**
 * A ZIP archive with every entry stored as-is. The images it bundles are
 * compressed already, so deflating them again would gain nothing. No ZIP64:
 * fewer than 65,535 entries and under 4 GB in total.
 */
export function createZip(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const records = entries.map((entry) => ({
    name: encoder.encode(entry.name),
    data: entry.data,
    crc: crc32(entry.data),
    ...dosDateTime(entry.modified ?? new Date()),
  }));

  const localSize = records.reduce((n, r) => n + LOCAL_HEADER + r.name.length + r.data.length, 0);
  const centralSize = records.reduce((n, r) => n + CENTRAL_HEADER + r.name.length, 0);
  if (records.length > 0xffff || localSize + centralSize > 0xffffffff) {
    throw new Error("Too much to put in one ZIP file.");
  }

  const out = new Uint8Array(localSize + centralSize + END_RECORD);
  const view = new DataView(out.buffer);
  const offsets: number[] = [];
  let at = 0;

  for (const r of records) {
    offsets.push(at);
    view.setUint32(at, 0x04034b50, true);
    view.setUint16(at + 4, 20, true); // version needed: 2.0
    view.setUint16(at + 6, UTF8_NAMES, true);
    view.setUint16(at + 8, 0, true); // stored
    view.setUint16(at + 10, r.time, true);
    view.setUint16(at + 12, r.date, true);
    view.setUint32(at + 14, r.crc, true);
    view.setUint32(at + 18, r.data.length, true);
    view.setUint32(at + 22, r.data.length, true);
    view.setUint16(at + 26, r.name.length, true);
    view.setUint16(at + 28, 0, true); // no extra field
    out.set(r.name, at + LOCAL_HEADER);
    out.set(r.data, at + LOCAL_HEADER + r.name.length);
    at += LOCAL_HEADER + r.name.length + r.data.length;
  }

  const centralStart = at;
  records.forEach((r, i) => {
    view.setUint32(at, 0x02014b50, true);
    view.setUint16(at + 4, 20, true); // made by
    view.setUint16(at + 6, 20, true); // needed
    view.setUint16(at + 8, UTF8_NAMES, true);
    view.setUint16(at + 10, 0, true);
    view.setUint16(at + 12, r.time, true);
    view.setUint16(at + 14, r.date, true);
    view.setUint32(at + 16, r.crc, true);
    view.setUint32(at + 20, r.data.length, true);
    view.setUint32(at + 24, r.data.length, true);
    view.setUint16(at + 28, r.name.length, true);
    // Extra, comment, disk, internal and external attributes all stay zero.
    view.setUint32(at + 42, offsets[i], true);
    out.set(r.name, at + CENTRAL_HEADER);
    at += CENTRAL_HEADER + r.name.length;
  });

  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 8, records.length, true);
  view.setUint16(at + 10, records.length, true);
  view.setUint32(at + 12, at - centralStart, true);
  view.setUint32(at + 16, centralStart, true);
  return out;
}
