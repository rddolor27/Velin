"use client";

import { useEffect, useRef } from "react";
import { AudioLines, EyeOff, type LucideIcon } from "lucide-react";

import type { FrameCanvas, MediaSession } from "@/lib/video/media";

/** Fallback previews decode at most this tall: enough to judge a cut, quick to scrub. */
const FALLBACK_HEIGHT = 720;

interface MediaStageProps extends React.VideoHTMLAttributes<HTMLVideoElement> {
  session: MediaSession;
  fileName: string;
  /** Playhead, for the fallback preview. */
  time: number;
  /** False once the browser's own player has refused the file. */
  playable: boolean;
  videoRef: React.Ref<HTMLVideoElement>;
}

/**
 * The preview. The browser's player handles playback (audio-only files too, hidden);
 * if it can't open the file, frames are decoded through WebCodecs instead, so the
 * file can still be scrubbed and cut.
 */
export function MediaStage({
  session,
  fileName,
  time,
  playable,
  videoRef,
  ...videoProps
}: MediaStageProps) {
  const { video } = session.info;
  const showPlayer = video !== null && playable;

  return (
    <>
      <video
        ref={videoRef}
        {...videoProps}
        playsInline
        preload="auto"
        className={showPlayer ? "max-h-full max-w-full rounded-md bg-black shadow-lg" : "hidden"}
      />
      {video && !playable && video.canDecode && <FramePreview session={session} time={time} />}
      {video && !playable && !video.canDecode && (
        <Notice icon={EyeOff} title="No preview for this video in your browser">
          You can still cut it — MP4 and MOV copy the video without decoding it.
        </Notice>
      )}
      {!video && (
        <Notice icon={AudioLines} title={fileName}>
          {playable ? "Audio file" : "Your browser can't play this file, but you can still cut it."}
        </Notice>
      )}
    </>
  );
}

/** Shows the frame at `time`, decoding only the latest position while scrubbing. */
function FramePreview({ session, time }: { session: MediaSession; time: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wanted = useRef<number | null>(null);
  const decoding = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    wanted.current = time;
    if (decoding.current) return; // the running loop picks up the new time
    decoding.current = true;
    void (async () => {
      while (wanted.current !== null && mounted.current) {
        const t = wanted.current;
        wanted.current = null;
        const frame = await session.frameAt(t, FALLBACK_HEIGHT).catch(() => null);
        if (frame && canvasRef.current && mounted.current) paint(canvasRef.current, frame);
      }
      decoding.current = false;
    })();
  }, [session, time]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Video frame at the playhead"
      className="h-auto max-h-full w-auto max-w-full rounded-md bg-black shadow-lg"
    />
  );
}

function paint(canvas: HTMLCanvasElement, frame: FrameCanvas) {
  if (canvas.width !== frame.width) canvas.width = frame.width;
  if (canvas.height !== frame.height) canvas.height = frame.height;
  canvas.getContext("2d")?.drawImage(frame, 0, 0);
}

function Notice({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex max-w-sm flex-col items-center gap-3 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full border bg-background shadow-sm">
        <Icon className="h-9 w-9 text-muted-foreground" />
      </span>
      <p className="max-w-full truncate font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
