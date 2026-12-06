import { describe, expect, it } from "vitest";

import { MIN_CLIP, clampTime, markEnd, markStart, withEnd, withStart } from "./range";

describe("clampTime", () => {
  it("keeps times inside [0, duration]", () => {
    expect(clampTime(5, 10)).toBe(5);
    expect(clampTime(-1, 10)).toBe(0);
    expect(clampTime(12, 10)).toBe(10);
  });

  it("treats non-finite input as 0", () => {
    expect(clampTime(Number.NaN, 10)).toBe(0);
    expect(clampTime(Number.POSITIVE_INFINITY, 10)).toBe(0);
  });
});

describe("withStart / withEnd", () => {
  const range = { start: 2, end: 6 };

  it("moves one edge and leaves the other alone", () => {
    expect(withStart(range, 3, 10)).toEqual({ start: 3, end: 6 });
    expect(withEnd(range, 8, 10)).toEqual({ start: 2, end: 8 });
  });

  it("stops the handles MIN_CLIP apart instead of crossing", () => {
    expect(withStart(range, 9, 10)).toEqual({ start: 6 - MIN_CLIP, end: 6 });
    expect(withEnd(range, 0, 10)).toEqual({ start: 2, end: 2 + MIN_CLIP });
  });

  it("clamps to the media", () => {
    expect(withStart(range, -4, 10).start).toBe(0);
    expect(withEnd(range, 40, 10).end).toBe(10);
  });

  it("copes with media shorter than MIN_CLIP", () => {
    const tiny = { start: 0, end: 0.05 };
    expect(withStart(tiny, 0.04, 0.05)).toEqual(tiny);
    expect(withEnd(tiny, 0.01, 0.05)).toEqual(tiny);
  });
});

describe("markStart / markEnd", () => {
  const range = { start: 2, end: 6 };

  it("marks inside the range like a drag", () => {
    expect(markStart(range, 3, 10)).toEqual({ start: 3, end: 6 });
    expect(markEnd(range, 4, 10)).toEqual({ start: 2, end: 4 });
  });

  it("marking the start past the end runs the clip to the end of the media", () => {
    expect(markStart(range, 7, 10)).toEqual({ start: 7, end: 10 });
    expect(markStart(range, 10, 10)).toEqual({ start: 10 - MIN_CLIP, end: 10 });
  });

  it("marking the end before the start runs the clip from the beginning", () => {
    expect(markEnd(range, 1, 10)).toEqual({ start: 0, end: 1 });
    expect(markEnd(range, 0, 10)).toEqual({ start: 0, end: MIN_CLIP });
  });
});
