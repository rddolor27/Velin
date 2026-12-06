import { describe, expect, it } from "vitest";

import { crc32, createZip } from "./zip";

const encode = (s: string) => new TextEncoder().encode(s);

/** Just enough of a reader to check what createZip wrote: via the central directory. */
function readZip(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const entries = [];
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength));

    expect(view.getUint32(local, true)).toBe(0x04034b50);
    expect(view.getUint16(local + 8, true)).toBe(0); // stored
    const localNameLength = view.getUint16(local + 26, true);
    const start = local + 30 + localNameLength;
    entries.push({ name, crc, data: zip.slice(start, start + size) });
    at += 46 + nameLength;
  }
  return entries;
}

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crc32(encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe("createZip", () => {
  it("stores every entry so it reads back intact", () => {
    const zip = createZip([
      { name: "a.txt", data: encode("hello") },
      { name: "photos/café.webp", data: Uint8Array.from([0, 1, 2, 255]) },
    ]);
    const entries = readZip(zip);
    expect(entries.map((e) => e.name)).toEqual(["a.txt", "photos/café.webp"]);
    expect(new TextDecoder().decode(entries[0].data)).toBe("hello");
    expect([...entries[1].data]).toEqual([0, 1, 2, 255]);
    expect(entries[0].crc).toBe(crc32(encode("hello")));
  });

  it("writes an empty archive as just the end record", () => {
    const zip = createZip([]);
    expect(zip.length).toBe(22);
    expect(readZip(zip)).toEqual([]);
  });

  it("encodes the modification time in DOS format", () => {
    const zip = createZip([
      { name: "x", data: encode("x"), modified: new Date(2024, 4, 17, 13, 45, 30) },
    ]);
    const view = new DataView(zip.buffer);
    const time = view.getUint16(10, true);
    const date = view.getUint16(12, true);
    expect([time >> 11, (time >> 5) & 63, (time & 31) * 2]).toEqual([13, 45, 30]);
    expect([(date >> 9) + 1980, (date >> 5) & 15, date & 31]).toEqual([2024, 5, 17]);
  });
});
