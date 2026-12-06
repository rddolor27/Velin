import { describe, expect, it } from "vitest";

import { parsePageRanges } from "./page-ranges";

describe("parsePageRanges", () => {
  it("treats blank as every page", () => {
    expect(parsePageRanges("", 3)).toEqual([0, 1, 2]);
    expect(parsePageRanges("   ", 2)).toEqual([0, 1]);
  });

  it("reads single pages and ranges in the order written", () => {
    expect(parsePageRanges("1-3, 5", 6)).toEqual([0, 1, 2, 4]);
    expect(parsePageRanges("4,1", 4)).toEqual([3, 0]);
    expect(parsePageRanges("2,2", 3)).toEqual([1, 1]);
  });

  it("runs descending ranges backwards", () => {
    expect(parsePageRanges("3-1", 3)).toEqual([2, 1, 0]);
  });

  it("supports open-ended ranges", () => {
    expect(parsePageRanges("3-", 5)).toEqual([2, 3, 4]);
    expect(parsePageRanges("-2", 5)).toEqual([0, 1]);
  });

  it("tolerates stray spaces and commas", () => {
    expect(parsePageRanges(" 1 - 2 ,, 4 ,", 4)).toEqual([0, 1, 3]);
  });

  it("rejects out-of-range pages and unreadable text", () => {
    expect(parsePageRanges("0", 3)).toBeNull();
    expect(parsePageRanges("4", 3)).toBeNull();
    expect(parsePageRanges("2-9", 3)).toBeNull();
    expect(parsePageRanges("one", 3)).toBeNull();
    expect(parsePageRanges("1-2-3", 3)).toBeNull();
    expect(parsePageRanges("-", 3)).toBeNull();
    expect(parsePageRanges(",", 3)).toBeNull();
  });
});
