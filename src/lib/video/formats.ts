/** Which of the source's tracks a cut keeps. */
export type KeepTracks = "both" | "video" | "audio";

export type OutputFormatId = "mp4" | "webm" | "mkv" | "mov" | "m4a" | "mp3" | "ogg" | "wav" | "flac";

export interface OutputFormatInfo {
  id: OutputFormatId;
  label: string;
  extension: string;
  mimeType: string;
  /** Video containers carry video and audio; audio containers carry audio only. */
  kind: "video" | "audio";
  /**
   * The one audio codec this container holds, which browsers can't encode — so
   * it is offered only when the source audio already uses it and can be copied.
   */
  copyOnly?: string;
}

const FORMATS: OutputFormatInfo[] = [
  { id: "mp4", label: "MP4", extension: "mp4", mimeType: "video/mp4", kind: "video" },
  { id: "webm", label: "WebM", extension: "webm", mimeType: "video/webm", kind: "video" },
  { id: "mkv", label: "MKV", extension: "mkv", mimeType: "video/x-matroska", kind: "video" },
  { id: "mov", label: "MOV", extension: "mov", mimeType: "video/quicktime", kind: "video" },
  { id: "m4a", label: "M4A", extension: "m4a", mimeType: "audio/mp4", kind: "audio" },
  {
    id: "mp3",
    label: "MP3",
    extension: "mp3",
    mimeType: "audio/mpeg",
    kind: "audio",
    copyOnly: "mp3",
  },
  { id: "ogg", label: "Ogg", extension: "ogg", mimeType: "audio/ogg", kind: "audio" },
  { id: "wav", label: "WAV", extension: "wav", mimeType: "audio/wav", kind: "audio" },
  {
    id: "flac",
    label: "FLAC",
    extension: "flac",
    mimeType: "audio/flac",
    kind: "audio",
    copyOnly: "flac",
  },
];

export function getOutputFormat(id: OutputFormatId): OutputFormatInfo {
  return FORMATS.find((f) => f.id === id)!;
}

/** The formats that can hold what's kept, in menu order. */
export function formatsFor(keep: KeepTracks, audioCodec: string | null): OutputFormatInfo[] {
  const kind = keep === "audio" ? "audio" : "video";
  return FORMATS.filter((f) => f.kind === kind && (!f.copyOnly || f.copyOnly === audioCodec));
}

/** Uncompressed audio codecs, by mediabunny id. */
export function isPcmCodec(codec: string | null): boolean {
  return !!codec && (codec.startsWith("pcm-") || codec === "ulaw" || codec === "alaw");
}

/** Containers whose video output keeps the source's own format; anything else becomes MP4. */
const SAME_CONTAINER: Record<string, OutputFormatId> = {
  WebM: "webm",
  Matroska: "mkv",
  "QuickTime File Format": "mov",
};

/**
 * The format a cut starts with. Video stays in the source's container where
 * possible; audio goes to the container its codec can be copied into untouched.
 * `inputFormat` is the container name mediabunny reports, e.g. "WebM".
 */
export function defaultFormat(
  keep: KeepTracks,
  inputFormat: string,
  audioCodec: string | null,
): OutputFormatId {
  if (keep !== "audio") return SAME_CONTAINER[inputFormat] ?? "mp4";
  if (audioCodec === "mp3" || audioCodec === "flac") return audioCodec;
  if (audioCodec === "opus" || audioCodec === "vorbis") return "ogg";
  if (isPcmCodec(audioCodec)) return "wav";
  return "m4a";
}

/** How a cut to this format is made, shown under the format picker. */
export function cutNote(format: OutputFormatId): string {
  // MP4 and MOV can start mid-GOP via edit lists; Matroska can't, so it re-encodes.
  if (format === "mp4" || format === "mov") {
    return "The video is copied untouched, and the cut still lands on the exact frame.";
  }
  if (format === "webm" || format === "mkv") {
    return "To cut on the exact frame, this format re-encodes the video, which takes longer. MP4 cuts without re-encoding.";
  }
  return "The audio is copied untouched when the format allows, and converted otherwise.";
}

/**
 * Why a track was left out of the output, in the user's terms. Null when the
 * user asked for it (e.g. "Audio only" drops the video).
 */
export function describeDiscard(
  trackType: string,
  reason: string,
  format: OutputFormatInfo,
): string | null {
  switch (reason) {
    case "discarded_by_user":
      return null;
    case "unknown_source_codec":
    case "undecodable_source_codec":
      return `Your browser can't decode the ${trackType} track, so it was left out.`;
    case "no_encodable_target_codec":
      return `Your browser can't convert the ${trackType} track to ${format.label}, so it was left out. Try another format.`;
    default:
      return `${format.label} can't hold the ${trackType} track, so it was left out.`;
  }
}
