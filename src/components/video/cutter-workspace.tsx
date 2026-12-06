"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  Camera,
  CirclePlay,
  Download,
  FileVideo,
  LoaderCircle,
  Pause,
  Play,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { downloadBlob } from "@/lib/download";
import { formatBytes, outputFileName } from "@/lib/file-name";
import {
  cutNote,
  defaultFormat,
  formatsFor,
  getOutputFormat,
  type KeepTracks,
  type OutputFormatId,
} from "@/lib/video/formats";
import { channelLabel, codecLabel, frameRateLabel, sampleRateLabel } from "@/lib/video/labels";
import { MEDIA_ACCEPT } from "@/lib/video/media";
import { clampTime, markEnd, markStart, type TrimRange } from "@/lib/video/range";
import { formatTimecode } from "@/lib/video/time";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FileInput, type FileInputHandle } from "@/components/shared/file-input";
import { ToolHeader } from "@/components/shared/tool-header";
import { Filmstrip } from "./filmstrip";
import { MediaStage } from "./media-stage";
import { TimecodeField } from "./timecode-field";
import { Timeline } from "./timeline";
import type { MediaSource } from "./video-cutter";

const KEEP_OPTIONS: { id: KeepTracks; label: string }[] = [
  { id: "both", label: "Video & audio" },
  { id: "video", label: "Video only" },
  { id: "audio", label: "Audio only" },
];

interface Props {
  source: MediaSource;
  onOpen: (file: File) => void;
  busy: boolean;
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
      {children}
    </kbd>
  );
}

export function CutterWorkspace({ source, onOpen, busy }: Props) {
  const { file, session, url } = source;
  const { info } = session;
  const { duration, video, audio } = info;
  const audioCodec = audio?.codec ?? null;
  // Arrow keys move one frame where the frame rate is known.
  const step = video?.frameRate ? 1 / video.frameRate : 0.05;

  const [range, setRange] = useState<TrimRange>({ start: 0, end: duration });
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playable, setPlayable] = useState(true);
  const [keep, setKeep] = useState<KeepTracks>(video ? "both" : "audio");
  const [format, setFormat] = useState<OutputFormatId>(() =>
    defaultFormat(video ? "both" : "audio", info.formatName, audioCodec),
  );
  /** Percent written while exporting; null otherwise. */
  const [progress, setProgress] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const pickerRef = useRef<FileInputHandle>(null);
  const exportRef = useRef<AbortController | null>(null);
  /** Where "Play selection" pauses; null during ordinary playback. */
  const stopAtRef = useRef<number | null>(null);

  // Abandon a running export when the workspace goes away.
  useEffect(() => () => exportRef.current?.abort(), []);

  // `timeupdate` fires only a few times a second; follow playback every frame instead.
  useEffect(() => {
    const player = videoRef.current;
    if (!playing || !player) return;
    let frame = requestAnimationFrame(function tick() {
      const stopAt = stopAtRef.current;
      if (stopAt !== null && player.currentTime >= stopAt) {
        stopAtRef.current = null;
        player.pause();
        player.currentTime = stopAt;
        setTime(stopAt);
        return;
      }
      setTime(player.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const seek = (t: number) => {
    const next = clampTime(t, duration);
    stopAtRef.current = null;
    setTime(next);
    const player = videoRef.current;
    if (player && playable) player.currentTime = next;
  };

  const togglePlay = () => {
    const player = videoRef.current;
    if (!player || !playable) return;
    if (!player.paused) return player.pause();
    if (player.ended || player.currentTime >= duration) player.currentTime = 0;
    // Rejects when a pause interrupts it, which is fine.
    player.play().catch(() => {});
  };

  /** Play just the clip, from its start, pausing at its end. */
  const playSelection = () => {
    const player = videoRef.current;
    if (!player || !playable) return;
    player.currentTime = range.start;
    setTime(range.start);
    stopAtRef.current = range.end;
    player.play().catch(() => {});
  };

  const stopped = () => {
    stopAtRef.current = null;
    setPlaying(false);
    if (videoRef.current) setTime(videoRef.current.currentTime);
  };

  const saveFrame = async () => {
    const t = now();
    try {
      const png = await session.framePng(t);
      if (!png) throw new Error("There's no frame to save at this point.");
      downloadBlob(png, outputFileName(file.name, `frame at ${t.toFixed(2)}s`, "png"));
    } catch (err) {
      toast.error((err as Error)?.message || "Couldn't save the frame.");
    }
  };

  /** Where playback really is; during play the player runs ahead of `time` between frames. */
  const now = () => (playable && videoRef.current ? videoRef.current.currentTime : time);

  const handleShortcut = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
    switch (e.key) {
      case " ":
        // Space already presses a focused button; don't act on it twice.
        if (target?.closest("button, [role='button'], a")) return;
        togglePlay();
        break;
      case "k":
      case "K":
        togglePlay();
        break;
      case "i":
      case "I":
        setRange(markStart(range, now(), duration));
        break;
      case "o":
      case "O":
        setRange(markEnd(range, now(), duration));
        break;
      case "ArrowLeft":
      case "ArrowRight": {
        const direction = e.key === "ArrowLeft" ? -1 : 1;
        videoRef.current?.pause();
        seek(now() + direction * (e.shiftKey ? 1 : step));
        break;
      }
      case "Home":
        seek(range.start);
        break;
      case "End":
        seek(range.end);
        break;
      default:
        return;
    }
    e.preventDefault();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const changeKeep = (next: KeepTracks) => {
    setKeep(next);
    if (!formatsFor(next, audioCodec).some((f) => f.id === format)) {
      setFormat(defaultFormat(next, info.formatName, audioCodec));
    }
  };

  const exportClip = async () => {
    const controller = new AbortController();
    exportRef.current = controller;
    setProgress(0);
    const output = getOutputFormat(format);
    try {
      const { blob, warnings } = await session.trim({
        start: range.start,
        end: range.end,
        keep,
        format,
        signal: controller.signal,
        onProgress: (fraction) => setProgress(Math.floor(fraction * 100)),
      });
      const suffix = keep === "audio" && video ? "audio" : "clip";
      downloadBlob(blob, outputFileName(file.name, suffix, output.extension));
      toast.success(`Saved the ${output.label} (${formatBytes(blob.size)}).`);
      for (const warning of warnings) toast.warning(warning);
    } catch (err) {
      if (controller.signal.aborted) {
        toast("Export canceled.");
      } else {
        console.error(err);
        toast.error((err as Error)?.message || "Couldn't export the clip.");
      }
    } finally {
      exportRef.current = null;
      setProgress(null);
    }
  };

  const exporting = progress !== null;
  const clipLength = range.end - range.start;

  return (
    <div className="flex h-dvh flex-col">
      <ToolHeader toolId="cut-video">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => pickerRef.current?.open()}
          disabled={busy || exporting}
        >
          <FileVideo />
          New file
        </Button>
        {exporting && (
          <Button variant="outline" size="sm" onClick={() => exportRef.current?.abort()}>
            <X />
            Cancel
          </Button>
        )}
        <Button size="sm" onClick={exportClip} disabled={exporting}>
          {exporting ? <LoaderCircle className="animate-spin" /> : <Download />}
          {exporting ? `Exporting ${progress}%` : "Export"}
        </Button>
      </ToolHeader>

      <FileInput ref={pickerRef} accept={MEDIA_ACCEPT} onFiles={([f]) => onOpen(f)} />

      <div className="relative flex min-h-0 flex-1 flex-col border-t md:flex-row">
        {exporting && (
          <Progress
            value={progress}
            aria-label="Export progress"
            className="absolute inset-x-0 top-0 z-20 h-0.5 rounded-none bg-transparent"
          />
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <main className="relative min-h-[40vh] flex-1 bg-muted/50">
            <div className="absolute inset-0 flex items-center justify-center p-6 pb-20">
              <MediaStage
                session={session}
                fileName={file.name}
                time={time}
                playable={playable}
                videoRef={videoRef}
                src={url}
                onPlay={() => setPlaying(true)}
                onPause={stopped}
                onEnded={stopped}
                onError={() => {
                  setPlayable(false);
                  setPlaying(false);
                }}
              />
            </div>

            <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border bg-background/90 p-1 shadow-sm backdrop-blur">
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                onClick={togglePlay}
                disabled={!playable}
                aria-label={playing ? "Pause" : "Play"}
              >
                {playing ? <Pause /> : <Play />}
              </Button>
              <span className="whitespace-nowrap px-1 text-sm tabular-nums">
                {formatTimecode(time)}
                <span className="text-muted-foreground"> / {formatTimecode(duration)}</span>
              </span>
              <Separator orientation="vertical" className="mx-1 h-5" />
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={playSelection}
                disabled={!playable}
                aria-label="Play the clip"
              >
                <CirclePlay />
                <span className="hidden sm:inline">Play clip</span>
              </Button>
              {video?.canDecode && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  onClick={saveFrame}
                  aria-label="Save this frame as a PNG"
                >
                  <Camera />
                  <span className="hidden sm:inline">Save frame</span>
                </Button>
              )}
            </div>
          </main>

          <section className="border-t bg-background px-3 pb-4 pt-5 sm:px-6">
            <Timeline
              duration={duration}
              range={range}
              time={time}
              step={step}
              onRangeChange={setRange}
              onSeek={seek}
            >
              {video && <Filmstrip session={session} />}
            </Timeline>
            <div className="mt-2 flex justify-between px-3.5 text-xs tabular-nums text-muted-foreground">
              <span>{formatTimecode(range.start)}</span>
              <span className="text-foreground">{formatTimecode(clipLength)} selected</span>
              <span>{formatTimecode(range.end)}</span>
            </div>
          </section>
        </div>

        <aside className="w-full shrink-0 space-y-6 overflow-y-auto border-t bg-background p-5 md:w-80 md:border-l md:border-t-0">
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Clip</h2>
            <div className="grid grid-cols-2 gap-3">
              <TimecodeField
                id="clip-start"
                label="Start"
                value={range.start}
                onCommit={(t) => {
                  const next = markStart(range, t, duration);
                  setRange(next);
                  seek(next.start);
                }}
              />
              <TimecodeField
                id="clip-end"
                label="End"
                value={range.end}
                onCommit={(t) => {
                  const next = markEnd(range, t, duration);
                  setRange(next);
                  seek(next.end);
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Length <span className="tabular-nums">{formatTimecode(clipLength)}</span>
            </p>
          </section>

          {video && audio && (
            <section className="space-y-2">
              <h2 className="text-sm font-medium">Keep</h2>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                spacing={0}
                value={keep}
                onValueChange={(v) => v && changeKeep(v as KeepTracks)}
                className="w-full"
              >
                {KEEP_OPTIONS.map((option) => (
                  <ToggleGroupItem key={option.id} value={option.id} className="flex-1">
                    {option.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-sm font-medium">Format</h2>
            <Select value={format} onValueChange={(v) => setFormat(v as OutputFormatId)}>
              <SelectTrigger className="w-full" aria-label="Output format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {formatsFor(keep, audioCodec).map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.label} (.{f.extension})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{cutNote(format)}</p>
          </section>

          <section className="hidden space-y-2 md:block">
            <h2 className="text-sm font-medium">Shortcuts</h2>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
              <dt>
                <Kbd>Space</Kbd>
              </dt>
              <dd>Play or pause</dd>
              <dt className="flex gap-1">
                <Kbd>I</Kbd>
                <Kbd>O</Kbd>
              </dt>
              <dd>Set the start or end at the playhead</dd>
              <dt className="flex gap-1">
                <Kbd>←</Kbd>
                <Kbd>→</Kbd>
              </dt>
              <dd>Step a frame; with Shift, a second</dd>
              <dt className="flex gap-1">
                <Kbd>Home</Kbd>
                <Kbd>End</Kbd>
              </dt>
              <dd>Jump to the clip&apos;s start or end</dd>
            </dl>
          </section>

          <section className="space-y-1 border-t pt-4 text-xs text-muted-foreground">
            <p className="truncate font-medium text-foreground" title={file.name}>
              {file.name}
            </p>
            {video && (
              <p>
                {video.width}×{video.height} · {codecLabel(video.codec)}
                {video.frameRate ? ` · ${frameRateLabel(video.frameRate)}` : ""}
              </p>
            )}
            {audio && (
              <p>
                {codecLabel(audio.codec)} · {sampleRateLabel(audio.sampleRate)} ·{" "}
                {channelLabel(audio.channels)}
              </p>
            )}
            <p>
              {info.formatName} · {formatTimecode(duration)} · {formatBytes(file.size)}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
