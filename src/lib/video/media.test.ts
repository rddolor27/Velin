import { beforeAll, describe, expect, it } from "vitest";
import {
  ALL_FORMATS,
  AudioSample,
  AudioSampleSource,
  BlobSource,
  BufferTarget,
  EncodedPacket,
  EncodedVideoPacketSource,
  Input,
  Mp4OutputFormat,
  Output,
} from "mediabunny";

import { MediaSession, UnsupportedMediaError } from "./media";

const FPS = 30;
const SECONDS = 6;
const SAMPLE_RATE = 48000;

/**
 * A VP8 frame that's real only as far as containers look: the key-frame bit and
 * the key-frame header. Copying packets never decodes them.
 */
function vp8Frame(key: boolean): Uint8Array {
  const firstPartitionSize = 10;
  const tag = (key ? 0 : 1) | (1 << 4) | (firstPartitionSize << 5);
  const bytes = [tag & 0xff, (tag >> 8) & 0xff, (tag >> 16) & 0xff];
  if (key) bytes.push(0x9d, 0x01, 0x2a, 64, 0, 48, 0); // start code, 64×48
  while (bytes.length < 24) bytes.push(0);
  return new Uint8Array(bytes);
}

/**
 * A 6 s MP4 with a key frame every second and a silent PCM track — media that
 * Node (no WebCodecs) can only cut by copying packets, never by re-encoding.
 */
async function syntheticMp4(): Promise<Blob> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new EncodedVideoPacketSource("vp8");
  const audio = new AudioSampleSource({ codec: "pcm-s16" });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(audio);
  await output.start();

  for (let i = 0; i < SECONDS * FPS; i++) {
    const t = i / FPS;
    const key = i % FPS === 0;
    await video.add(
      new EncodedPacket(vp8Frame(key), key ? "key" : "delta", t, 1 / FPS),
      i === 0 ? { decoderConfig: { codec: "vp8", codedWidth: 64, codedHeight: 48 } } : undefined,
    );
    await audio.add(
      new AudioSample({
        data: new Int16Array(SAMPLE_RATE / FPS),
        format: "s16",
        numberOfChannels: 1,
        sampleRate: SAMPLE_RATE,
        timestamp: t,
      }),
    );
  }
  await output.finalize();
  return new Blob([target.buffer!]);
}

/** Silent MPEG-1 Layer III frames (128 kbps, 44.1 kHz): headers real, payload empty. */
function syntheticMp3(seconds: number): Blob {
  const frameBytes = 417; // ⌊144 × 128000 / 44100⌋, no padding
  const frames = Math.ceil((seconds * 44100) / 1152);
  const bytes = new Uint8Array(frames * frameBytes);
  for (let i = 0; i < frames; i++) bytes.set([0xff, 0xfb, 0x90, 0x00], i * frameBytes);
  return new Blob([bytes]);
}

async function probe(blob: Blob) {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  const [format, duration, video, audio] = await Promise.all([
    input.getFormat(),
    input.computeDuration(),
    input.getPrimaryVideoTrack(),
    input.getPrimaryAudioTrack(),
  ]);
  const videoDuration = video ? await input.computeDuration([video]) : null;
  input.dispose();
  return {
    format: format.name,
    duration,
    videoDuration,
    hasVideo: video !== null,
    hasAudio: audio !== null,
  };
}

describe("MediaSession", () => {
  let file: Blob;
  let session: MediaSession;

  beforeAll(async () => {
    file = await syntheticMp4();
    session = await MediaSession.open(file);
    return () => session.dispose();
  });

  it("describes the file", () => {
    const { info } = session;
    expect(info.formatName).toBe("MP4");
    expect(info.duration).toBeCloseTo(SECONDS, 2);
    expect(info.video).toMatchObject({ codec: "vp8", width: 64, height: 48 });
    expect(info.video!.frameRate).toBeCloseTo(FPS, 0);
    expect(info.audio).toMatchObject({ codec: "pcm-s16", sampleRate: SAMPLE_RATE, channels: 1 });
  });

  it("rejects files it can't read", async () => {
    await expect(MediaSession.open(new Blob([new Uint8Array(4096)]))).rejects.toBeInstanceOf(
      UnsupportedMediaError,
    );
  });

  it("cuts MP4 between key frames by copying, exact to the frame", async () => {
    const { blob, warnings } = await session.trim({
      start: 1.5,
      end: 4,
      keep: "both",
      format: "mp4",
    });
    expect(warnings).toEqual([]);
    expect(blob.type).toBe("video/mp4");
    const result = await probe(blob);
    expect(result).toMatchObject({ format: "MP4", hasVideo: true, hasAudio: true });
    // The GOP before 1.5 s rides along at negative times; playback starts on the frame.
    expect(result.videoDuration).toBeCloseTo(2.5, 3);
    // PCM is re-encoded rather than copied in packets, so the audio ends on time too.
    expect(result.duration).toBeCloseTo(2.5, 3);
  });

  it("keeps only the video or only the audio when asked", async () => {
    const muted = await session.trim({ start: 1, end: 3, keep: "video", format: "mov" });
    expect(await probe(muted.blob)).toMatchObject({ hasVideo: true, hasAudio: false });

    const extracted = await session.trim({ start: 1, end: 3, keep: "audio", format: "m4a" });
    expect(extracted.blob.type).toBe("audio/mp4");
    expect(await probe(extracted.blob)).toMatchObject({ hasVideo: false, hasAudio: true });
  });

  it("cuts PCM audio to the exact sample", async () => {
    const { blob } = await session.trim({ start: 1.51, end: 4, keep: "audio", format: "wav" });
    const result = await probe(blob);
    expect(result.format).toBe("WAVE");
    expect(result.duration).toBeCloseTo(2.49, 3);
  });

  it("copies MP3 into MP3, which browsers can't encode", async () => {
    const mp3 = await MediaSession.open(syntheticMp3(6));
    try {
      expect(mp3.info).toMatchObject({ formatName: "MP3", video: null, audio: { codec: "mp3" } });
      const { blob, warnings } = await mp3.trim({
        start: 1.51,
        end: 4,
        keep: "audio",
        format: "mp3",
      });
      expect(warnings).toEqual([]);
      const result = await probe(blob);
      expect(result.format).toBe("MP3");
      // Whole frames from inside the cut: up to a frame (26 ms) short at each end, never long.
      expect(result.duration).toBeGreaterThan(2.49 - 0.06);
      expect(result.duration).toBeLessThanOrEqual(2.49 + 0.001);
    } finally {
      mp3.dispose();
    }
  });

  it("explains a cut it can't make instead of writing an empty file", async () => {
    // WebM must re-encode VP8 to start mid-GOP and convert PCM to Opus; Node has no codecs.
    await expect(
      session.trim({ start: 1.5, end: 4, keep: "both", format: "webm" }),
    ).rejects.toThrow(/can't/);
  });

  it("stops when its signal aborts", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      session.trim({ start: 1, end: 3, keep: "both", format: "mp4", signal: controller.signal }),
    ).rejects.toThrow();
  });

  it("yields no thumbnails without a video decoder", async () => {
    const frames = [];
    for await (const frame of session.thumbnails(4, 32)) frames.push(frame);
    expect(frames).toEqual([]);
    expect(await session.frameAt(1)).toBeNull();
  });
});
