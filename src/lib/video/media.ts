"use client";

import type {
  ConversionAudioOptions,
  Input,
  InputAudioTrack,
  InputVideoTrack,
  OutputFormat,
} from "mediabunny";

import { canvasToBlob } from "@/lib/image/canvas";
import {
  describeDiscard,
  getOutputFormat,
  isPcmCodec,
  type KeepTracks,
  type OutputFormatId,
} from "./formats";

type Mediabunny = typeof import("mediabunny");

// Imported on first use, so the library only downloads once a file is opened.
let library: Promise<Mediabunny> | undefined;
const loadMediabunny = () => (library ??= import("mediabunny"));

/**
 * For file pickers. Extensions cover containers that some systems don't map to
 * a video/audio MIME type (MKV in particular).
 */
export const MEDIA_ACCEPT = "video/*,audio/*,.mkv,.mov,.m4a,.flac,.ogg,.ts";

export interface VideoInfo {
  codec: string | null;
  /** Display size, after rotation and pixel aspect ratio. */
  width: number;
  height: number;
  /** Best guess from the frame timestamps; null if it couldn't be measured. */
  frameRate: number | null;
  canDecode: boolean;
}

export interface AudioInfo {
  codec: string | null;
  sampleRate: number;
  channels: number;
  canDecode: boolean;
}

export interface MediaInfo {
  /** End of the media, in seconds. */
  duration: number;
  /** Container name as mediabunny reports it, e.g. "MP4" or "WebM". */
  formatName: string;
  video: VideoInfo | null;
  audio: AudioInfo | null;
}

export type FrameCanvas = HTMLCanvasElement | OffscreenCanvas;

export interface TrimOptions {
  start: number;
  end: number;
  keep: KeepTracks;
  format: OutputFormatId;
  /** Called with 0–1 as the cut is written. */
  onProgress?: (fraction: number) => void;
  /** Aborting cancels the cut; `trim` then rejects. */
  signal?: AbortSignal;
}

export interface TrimResult {
  blob: Blob;
  /** Tracks the output had to leave out, explained for the user. */
  warnings: string[];
}

export class UnsupportedMediaError extends Error {
  constructor() {
    super("Velin can't read this file. Try MP4, WebM, MOV, MKV, or a common audio format.");
    this.name = "UnsupportedMediaError";
  }
}

async function describeVideo(track: InputVideoTrack): Promise<VideoInfo> {
  const [codec, width, height, frameRate, canDecode] = await Promise.all([
    track.getCodec(),
    track.getDisplayWidth(),
    track.getDisplayHeight(),
    track.computeFrameRateMetrics().then(
      (m) => m.bestGuessFrameRate || null,
      () => null,
    ),
    track.canDecode(),
  ]);
  return { codec, width, height, frameRate, canDecode };
}

async function describeAudio(track: InputAudioTrack): Promise<AudioInfo> {
  const [codec, sampleRate, channels, canDecode] = await Promise.all([
    track.getCodec(),
    track.getSampleRate(),
    track.getNumberOfChannels(),
    track.canDecode(),
  ]);
  return { codec, sampleRate, channels, canDecode };
}

function createOutputFormat(mb: Mediabunny, id: OutputFormatId): OutputFormat {
  switch (id) {
    case "mp4":
    case "m4a":
      return new mb.Mp4OutputFormat();
    case "mov":
      return new mb.MovOutputFormat();
    case "webm":
      return new mb.WebMOutputFormat();
    case "mkv":
      return new mb.MkvOutputFormat();
    case "mp3":
      return new mb.Mp3OutputFormat();
    case "ogg":
      return new mb.OggOutputFormat();
    case "wav":
      return new mb.WavOutputFormat();
    case "flac":
      return new mb.FlacOutputFormat();
  }
}

/**
 * Copied audio can only be cut between packets, and PCM packets run long
 * (tenths of a second), which would leave a cut audibly early or late.
 * Re-encoding PCM is lossless, so do that instead, to the same codec where the
 * container takes it.
 */
function pcmAudioOptions(format: OutputFormat) {
  const supported: string[] = format.getSupportedAudioCodecs();
  return async (track: InputAudioTrack): Promise<ConversionAudioOptions> => {
    const codec = await track.getCodec();
    if (!codec || !isPcmCodec(codec)) return {};
    return { forceTranscode: true, codec: supported.includes(codec) ? codec : undefined };
  };
}

/**
 * An opened video or audio file: what's in it, frames from it, and cuts of it.
 * Everything is read from the local file through WebCodecs — nothing is uploaded.
 */
export class MediaSession {
  private constructor(
    private readonly mb: Mediabunny,
    private readonly input: Input,
    private readonly videoTrack: InputVideoTrack | null,
    /** Where the media really starts; a trim never begins before it. */
    private readonly firstTimestamp: number,
    readonly info: MediaInfo,
  ) {}

  static async open(file: Blob): Promise<MediaSession> {
    const mb = await loadMediabunny();
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    try {
      if (!(await input.canRead())) throw new UnsupportedMediaError();
      const [format, video, audio] = await Promise.all([
        input.getFormat(),
        input.getPrimaryVideoTrack(),
        input.getPrimaryAudioTrack(),
      ]);
      if (!video && !audio) throw new UnsupportedMediaError();
      const [duration, firstTimestamp, videoInfo, audioInfo] = await Promise.all([
        input.computeDuration(),
        input.getFirstTimestamp(),
        video && describeVideo(video),
        audio && describeAudio(audio),
      ]);
      const info = { duration, formatName: format.name, video: videoInfo, audio: audioInfo };
      return new MediaSession(mb, input, video, Math.max(firstTimestamp, 0), info);
    } catch (err) {
      input.dispose();
      throw err;
    }
  }

  private get decodableVideo(): InputVideoTrack | null {
    return this.info.video?.canDecode ? this.videoTrack : null;
  }

  /**
   * `count` evenly spaced frames for the timeline, `height` pixels tall. Each
   * time snaps back to its key frame, which decodes on its own, so the strip
   * fills in quickly even for long videos.
   */
  async *thumbnails(
    count: number,
    height: number,
  ): AsyncGenerator<{ index: number; canvas: FrameCanvas }> {
    const track = this.decodableVideo;
    if (!track || count < 1) return;
    const packets = new this.mb.EncodedPacketSink(track);
    const times: number[] = [];
    for (let i = 0; i < count; i++) {
      const t = ((i + 0.5) / count) * this.info.duration;
      const key = await packets.getKeyPacket(t, { metadataOnly: true });
      times.push(key ? key.timestamp : t);
    }
    const sink = new this.mb.CanvasSink(track, { height: Math.max(1, Math.round(height)) });
    let index = 0;
    for await (const frame of sink.canvasesAtTimestamps(times)) {
      if (frame) yield { index, canvas: frame.canvas };
      index++;
    }
  }

  /**
   * The frame showing at `seconds`, scaled down to `maxHeight` if given. Null
   * when there's no decodable video, or nothing on screen yet at that time.
   */
  async frameAt(seconds: number, maxHeight?: number): Promise<FrameCanvas | null> {
    const track = this.decodableVideo;
    if (!track) return null;
    const height =
      maxHeight && maxHeight < this.info.video!.height ? Math.round(maxHeight) : undefined;
    const sink = new this.mb.CanvasSink(track, height ? { height } : {});
    const frame = await sink.getCanvas(Math.max(seconds, this.firstTimestamp));
    return frame?.canvas ?? null;
  }

  /** The full-size frame showing at `seconds`, as a PNG. */
  async framePng(seconds: number): Promise<Blob | null> {
    const canvas = await this.frameAt(seconds);
    if (!canvas) return null;
    return "convertToBlob" in canvas
      ? canvas.convertToBlob({ type: "image/png" })
      : canvasToBlob(canvas, "image/png");
  }

  /** Cut `start`–`end` into a new file in the chosen format. */
  async trim({ start, end, keep, format, onProgress, signal }: TrimOptions): Promise<TrimResult> {
    const { mb } = this;
    const info = getOutputFormat(format);
    const outputFormat = createOutputFormat(mb, format);
    const target = new mb.BufferTarget();
    const output = new mb.Output({ format: outputFormat, target });
    const conversion = await mb.Conversion.init({
      input: this.input,
      output,
      trim: { start: Math.max(start, this.firstTimestamp), end },
      video: keep === "audio" ? { discard: true } : {},
      audio: keep === "video" ? { discard: true } : pcmAudioOptions(outputFormat),
      // MP4-family files hide the codec warm-up before a cut at negative times,
      // so their copies are exact. Plain audio containers can't, so copy whole
      // packets from inside the cut instead — off by at most one packet (~25 ms)
      // — rather than re-encode, which MP3 and FLAC couldn't do anyway.
      copy: info.kind === "audio" && format !== "m4a"
        ? { boundaryPolicy: "shrink", shiftTolerance: 0.25 }
        : {},
      showWarnings: false,
    });

    const warnings = conversion.discardedTracks
      .map((d) => describeDiscard(d.track.type, d.reason, info))
      .filter((message): message is string => message !== null);
    if (!conversion.isValid) {
      throw new Error(warnings[0] ?? `Nothing in this file can be saved as ${info.label}.`);
    }

    signal?.throwIfAborted();
    const cancel = () => void conversion.cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    if (onProgress) conversion.onProgress = (fraction) => onProgress(fraction);
    try {
      await conversion.execute();
    } finally {
      signal?.removeEventListener("abort", cancel);
    }
    return { blob: new Blob([target.buffer!], { type: info.mimeType }), warnings };
  }

  /** Stop all reads and decoders. The session can't be used afterwards. */
  dispose() {
    this.input.dispose();
  }
}
