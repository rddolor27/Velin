const CODECS: Record<string, string> = {
  avc: "H.264",
  hevc: "H.265",
  vp8: "VP8",
  vp9: "VP9",
  av1: "AV1",
  aac: "AAC",
  opus: "Opus",
  mp3: "MP3",
  vorbis: "Vorbis",
  flac: "FLAC",
  ac3: "AC-3",
  eac3: "E-AC-3",
  ulaw: "μ-law",
  alaw: "A-law",
};

/** mediabunny codec ids → the names people know: "avc" → "H.264". */
export function codecLabel(codec: string | null): string {
  if (!codec) return "Unknown codec";
  if (codec.startsWith("pcm-")) return "PCM";
  return CODECS[codec] ?? codec.toUpperCase();
}

export function channelLabel(channels: number): string {
  if (channels === 1) return "Mono";
  if (channels === 2) return "Stereo";
  return `${channels} channels`;
}

/** 48000 → "48 kHz", 44100 → "44.1 kHz". */
export function sampleRateLabel(hz: number): string {
  return `${Math.round(hz / 100) / 10} kHz`;
}

/** 29.97002997 → "29.97 fps", 30 → "30 fps". */
export function frameRateLabel(fps: number): string {
  return `${Math.round(fps * 100) / 100} fps`;
}
