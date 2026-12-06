/** Shortest clip the cutter makes, so the start and end handles never meet. */
export const MIN_CLIP = 0.1;

/** A cut, in seconds on the media's timeline. */
export interface TrimRange {
  start: number;
  end: number;
}

/** `t` clamped into [0, duration]; non-finite input becomes 0. */
export function clampTime(t: number, duration: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.min(Math.max(t, 0), Math.max(duration, 0));
}

/** The range with a new start, held at least MIN_CLIP before the end (for dragging). */
export function withStart(range: TrimRange, start: number, duration: number): TrimRange {
  const latest = Math.max(range.end - MIN_CLIP, 0);
  return { start: Math.min(clampTime(start, duration), latest), end: range.end };
}

/** The range with a new end, held at least MIN_CLIP after the start (for dragging). */
export function withEnd(range: TrimRange, end: number, duration: number): TrimRange {
  const earliest = Math.min(range.start + MIN_CLIP, duration);
  return { start: range.start, end: Math.max(clampTime(end, duration), earliest) };
}

/**
 * Mark the start at `t`, as the I key does. Unlike dragging, marking past the
 * end means "start here": the end moves out to the end of the media.
 */
export function markStart(range: TrimRange, t: number, duration: number): TrimRange {
  const end = clampTime(t, duration) > range.end - MIN_CLIP ? duration : range.end;
  return withStart({ start: range.start, end }, t, duration);
}

/** Mark the end at `t`, as the O key does. Before the start, the start moves back to 0. */
export function markEnd(range: TrimRange, t: number, duration: number): TrimRange {
  const start = clampTime(t, duration) < range.start + MIN_CLIP ? 0 : range.start;
  return withEnd({ start, end: range.end }, t, duration);
}
