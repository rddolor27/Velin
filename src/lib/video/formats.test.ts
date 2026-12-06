import { describe, expect, it } from "vitest";

import {
  cutNote,
  defaultFormat,
  describeDiscard,
  formatsFor,
  getOutputFormat,
  isPcmCodec,
} from "./formats";

const ids = (list: { id: string }[]) => list.map((f) => f.id);

describe("formatsFor", () => {
  it("offers video containers when video is kept", () => {
    expect(ids(formatsFor("both", "aac"))).toEqual(["mp4", "webm", "mkv", "mov"]);
    expect(ids(formatsFor("video", null))).toEqual(["mp4", "webm", "mkv", "mov"]);
  });

  it("offers copy-only audio formats only for audio already in that codec", () => {
    expect(ids(formatsFor("audio", "aac"))).toEqual(["m4a", "ogg", "wav"]);
    expect(ids(formatsFor("audio", "mp3"))).toEqual(["m4a", "mp3", "ogg", "wav"]);
    expect(ids(formatsFor("audio", "flac"))).toEqual(["m4a", "ogg", "wav", "flac"]);
  });
});

describe("defaultFormat", () => {
  it("keeps video in the source container where it can", () => {
    expect(defaultFormat("both", "WebM", "opus")).toBe("webm");
    expect(defaultFormat("both", "Matroska", "aac")).toBe("mkv");
    expect(defaultFormat("video", "QuickTime File Format", "aac")).toBe("mov");
    expect(defaultFormat("both", "MP4", "aac")).toBe("mp4");
    expect(defaultFormat("both", "MPEG Transport Stream", "aac")).toBe("mp4");
  });

  it("picks the audio container the codec copies into", () => {
    expect(defaultFormat("audio", "MP4", "aac")).toBe("m4a");
    expect(defaultFormat("audio", "MP3", "mp3")).toBe("mp3");
    expect(defaultFormat("audio", "WebM", "opus")).toBe("ogg");
    expect(defaultFormat("audio", "Ogg", "vorbis")).toBe("ogg");
    expect(defaultFormat("audio", "FLAC", "flac")).toBe("flac");
    expect(defaultFormat("audio", "WAVE", "pcm-s16")).toBe("wav");
    expect(defaultFormat("audio", "Matroska", "ac3")).toBe("m4a");
    expect(defaultFormat("audio", "MP4", null)).toBe("m4a");
  });

  it("always lands on a format that formatsFor offers", () => {
    for (const codec of ["aac", "mp3", "opus", "vorbis", "flac", "pcm-s24", "ac3", null]) {
      expect(ids(formatsFor("audio", codec))).toContain(defaultFormat("audio", "MP4", codec));
    }
  });
});

describe("isPcmCodec", () => {
  it("recognizes uncompressed codecs", () => {
    expect(isPcmCodec("pcm-s16")).toBe(true);
    expect(isPcmCodec("pcm-f32be")).toBe(true);
    expect(isPcmCodec("ulaw")).toBe(true);
    expect(isPcmCodec("aac")).toBe(false);
    expect(isPcmCodec(null)).toBe(false);
  });
});

describe("cutNote", () => {
  it("explains copy versus re-encode for video containers", () => {
    expect(cutNote("mp4")).toMatch(/copied untouched/);
    expect(cutNote("webm")).toMatch(/re-encodes/);
    expect(cutNote("wav")).toMatch(/audio/);
  });
});

describe("describeDiscard", () => {
  const mp4 = getOutputFormat("mp4");

  it("stays quiet about tracks the user dropped", () => {
    expect(describeDiscard("audio", "discarded_by_user", mp4)).toBeNull();
  });

  it("names the track and the format", () => {
    expect(describeDiscard("audio", "no_encodable_target_codec", mp4)).toMatch(/audio track to MP4/);
    expect(describeDiscard("video", "undecodable_source_codec", mp4)).toMatch(/decode the video/);
    expect(describeDiscard("subtitle", "max_track_count_of_type_reached", mp4)).toMatch(
      /MP4 can't hold the subtitle track/,
    );
  });
});
