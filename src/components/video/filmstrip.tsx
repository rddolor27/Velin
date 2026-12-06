"use client";

import { useEffect, useRef, useState } from "react";

import type { FrameCanvas, MediaSession } from "@/lib/video/media";

/** Cap on decoded thumbnails, however wide the timeline gets. */
const MAX_FRAMES = 24;

/** Frames across the timeline, filled in as they decode. Stays empty without decodable video. */
export function Filmstrip({ session }: { session: MediaSession }) {
  const ref = useRef<HTMLDivElement>(null);
  const [frames, setFrames] = useState<(string | null)[]>([]);

  useEffect(() => {
    const strip = ref.current;
    const video = session.info.video;
    if (!strip || !video?.canDecode || strip.clientHeight === 0) return;

    // Enough frames to tile the strip at the video's aspect ratio. The count is
    // fixed at mount; on resize the frames stretch and crop instead of re-decoding.
    const height = strip.clientHeight;
    const frameWidth = (height * video.width) / video.height;
    const count = Math.min(MAX_FRAMES, Math.max(1, Math.ceil(strip.clientWidth / frameWidth)));

    let cancelled = false;
    void (async () => {
      try {
        const thumbnails = session.thumbnails(count, height * window.devicePixelRatio);
        for await (const { index, canvas } of thumbnails) {
          if (cancelled) return;
          const url = toDataUrl(canvas);
          setFrames((prev) => {
            const next = prev.length === count ? [...prev] : Array<string | null>(count).fill(null);
            next[index] = url;
            return next;
          });
        }
      } catch {
        // A strip that can't decode just stays blank; cutting still works.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  return (
    <div ref={ref} aria-hidden className="flex h-full w-full">
      {frames.map((url, i) => (
        <div
          key={i}
          className="h-full min-w-0 flex-1 bg-cover bg-center"
          style={url ? { backgroundImage: `url(${url})` } : undefined}
        />
      ))}
    </div>
  );
}

function toDataUrl(canvas: FrameCanvas): string {
  if (canvas instanceof HTMLCanvasElement) return canvas.toDataURL("image/jpeg", 0.8);
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext("2d")?.drawImage(canvas, 0, 0);
  return copy.toDataURL("image/jpeg", 0.8);
}
