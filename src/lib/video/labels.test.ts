import { describe, expect, it } from "vitest";

import { channelLabel, codecLabel, frameRateLabel, sampleRateLabel } from "./labels";

describe("codecLabel", () => {
  it("uses familiar names", () => {
    expect(codecLabel("avc")).toBe("H.264");
    expect(codecLabel("hevc")).toBe("H.265");
    expect(codecLabel("opus")).toBe("Opus");
  });

  it("groups PCM variants and falls back to upper case", () => {
    expect(codecLabel("pcm-s16")).toBe("PCM");
    expect(codecLabel("pcm-f32be")).toBe("PCM");
    expect(codecLabel("dts")).toBe("DTS");
    expect(codecLabel(null)).toBe("Unknown codec");
  });
});

describe("audio and video labels", () => {
  it("names channel layouts", () => {
    expect(channelLabel(1)).toBe("Mono");
    expect(channelLabel(2)).toBe("Stereo");
    expect(channelLabel(6)).toBe("6 channels");
  });

  it("formats sample and frame rates", () => {
    expect(sampleRateLabel(48000)).toBe("48 kHz");
    expect(sampleRateLabel(44100)).toBe("44.1 kHz");
    expect(frameRateLabel(30000 / 1001)).toBe("29.97 fps");
    expect(frameRateLabel(24)).toBe("24 fps");
  });
});
