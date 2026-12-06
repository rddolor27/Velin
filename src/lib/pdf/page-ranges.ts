const SINGLE = /^\d+$/;
const RANGE = /^(\d*)\s*-\s*(\d*)$/;

/**
 * "1-3, 5, 9-7" → zero-based page indices in the order written:
 * [0, 1, 2, 4, 8, 7, 6]. "4-" runs to the last page and "-3" from the first.
 * Blank means every page. Null if any page is out of range or the text is
 * unreadable.
 */
export function parsePageRanges(text: string, pageCount: number): number[] | null {
  if (text.trim() === "") return Array.from({ length: pageCount }, (_, i) => i);

  const pages: number[] = [];
  for (const raw of text.split(",")) {
    const part = raw.trim();
    if (part === "") continue; // tolerate "1, 2," while typing

    let from: number;
    let to: number;
    const range = RANGE.exec(part);
    if (SINGLE.test(part)) {
      from = to = Number(part);
    } else if (range && (range[1] || range[2])) {
      from = range[1] ? Number(range[1]) : 1;
      to = range[2] ? Number(range[2]) : pageCount;
    } else {
      return null;
    }
    if (Math.min(from, to) < 1 || Math.max(from, to) > pageCount) return null;

    const step = from <= to ? 1 : -1;
    for (let page = from; page !== to + step; page += step) pages.push(page - 1);
  }
  return pages.length > 0 ? pages : null;
}
