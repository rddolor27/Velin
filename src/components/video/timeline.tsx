"use client";

import { useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { clampTime, withEnd, withStart, type TrimRange } from "@/lib/video/range";
import { formatTimecode } from "@/lib/video/time";

type Drag = "start" | "end" | "scrub";

interface TimelineProps {
  duration: number;
  range: TrimRange;
  /** Playhead position, in seconds. */
  time: number;
  /** How far an arrow key nudges a handle: one frame, where the frame rate is known. */
  step: number;
  onRangeChange: (range: TrimRange) => void;
  onSeek: (time: number) => void;
  /** Drawn inside the track, under the selection — the filmstrip. */
  children?: React.ReactNode;
}

/** The trim bar: drag the handles to set the clip, click or drag elsewhere to scrub. */
export function Timeline({
  duration,
  range,
  time,
  step,
  onRangeChange,
  onSeek,
  children,
}: TimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  // Pointer-to-handle distance at grab time, so a handle doesn't jump to the pointer.
  const grabOffset = useRef(0);

  const pct = (t: number) => (duration > 0 ? (t / duration) * 100 : 0);

  const timeAt = (clientX: number) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return clampTime(((clientX - rect.left) / rect.width) * duration, duration);
  };

  const moveTo = (kind: Drag, t: number) => {
    if (kind === "scrub") return onSeek(clampTime(t, duration));
    const next = kind === "start" ? withStart(range, t, duration) : withEnd(range, t, duration);
    onRangeChange(next);
    // Show the frame at the cut while its handle moves.
    onSeek(kind === "start" ? next.start : next.end);
  };

  const beginDrag = (kind: Drag, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection — but that also blocks focus, so:
    if (kind !== "scrub") (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    e.stopPropagation();
    // Capture on the track, which handles the moves, whichever part was grabbed.
    trackRef.current!.setPointerCapture(e.pointerId);
    setDrag(kind);
    const t = timeAt(e.clientX);
    if (kind === "scrub") {
      grabOffset.current = 0;
      onSeek(t);
    } else {
      const edge = kind === "start" ? range.start : range.end;
      grabOffset.current = t - edge;
      onSeek(edge);
    }
  };

  const nudge = (kind: "start" | "end", e: React.KeyboardEvent) => {
    const direction = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!direction) return;
    e.preventDefault();
    // The workspace's arrow-key shortcut moves the playhead; this key belongs to the handle.
    e.stopPropagation();
    const edge = kind === "start" ? range.start : range.end;
    moveTo(kind, edge + direction * (e.shiftKey ? 1 : step));
  };

  const handle = (kind: "start" | "end") => {
    const value = kind === "start" ? range.start : range.end;
    return (
      <div
        role="slider"
        tabIndex={0}
        aria-label={kind === "start" ? "Clip start" : "Clip end"}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={value}
        aria-valuetext={formatTimecode(value)}
        onPointerDown={(e) => beginDrag(kind, e)}
        onKeyDown={(e) => nudge(kind, e)}
        className={cn(
          "absolute inset-y-0 z-20 flex w-3.5 cursor-ew-resize items-center justify-center bg-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          kind === "start" ? "-translate-x-full rounded-l-md" : "rounded-r-md",
        )}
        style={{ left: `${pct(value)}%` }}
      >
        <span className="h-5 w-0.5 rounded-full bg-primary-foreground/70" />
      </div>
    );
  };

  return (
    <div className="px-3.5">
      <div
        ref={trackRef}
        className={cn(
          "relative h-16 touch-none select-none rounded-md bg-muted",
          drag === "scrub" ? "cursor-grabbing" : "cursor-pointer",
        )}
        onPointerDown={(e) => beginDrag("scrub", e)}
        onPointerMove={(e) => drag && moveTo(drag, timeAt(e.clientX) - grabOffset.current)}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="absolute inset-0 overflow-hidden rounded-md">{children}</div>

        {/* Dim what the cut leaves out. */}
        <div
          className="absolute inset-y-0 left-0 rounded-l-md bg-background/70"
          style={{ width: `${pct(range.start)}%` }}
        />
        <div
          className="absolute inset-y-0 right-0 rounded-r-md bg-background/70"
          style={{ width: `${100 - pct(range.end)}%` }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 border-y-[3px] border-primary"
          style={{ left: `${pct(range.start)}%`, right: `${100 - pct(range.end)}%` }}
        />

        {handle("start")}
        {handle("end")}

        <div
          aria-hidden
          className="pointer-events-none absolute -inset-y-1.5 z-30 w-0.5 -translate-x-1/2 rounded-full bg-foreground shadow"
          style={{ left: `${pct(time)}%` }}
        >
          <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-foreground" />
        </div>
      </div>
    </div>
  );
}
