import { describe, expect, it } from "vitest";

import { convertedName, sizeChange } from "./formats";

describe("convertedName", () => {
  it("swaps the extension when the format changes", () => {
    expect(convertedName("photo.png", "webp")).toBe("photo.webp");
    expect(convertedName("scan.HEIC", "jpeg")).toBe("scan.jpg");
  });

  it("marks a same-format re-save so it isn't mistaken for the original", () => {
    expect(convertedName("photo.jpeg", "jpeg")).toBe("photo (optimized).jpg");
    expect(convertedName("logo.PNG", "png")).toBe("logo (optimized).png");
  });
});

describe("sizeChange", () => {
  it("shows the change as a signed percentage", () => {
    expect(sizeChange(1000, 280)).toBe("−72%");
    expect(sizeChange(1000, 1050)).toBe("+5%");
    expect(sizeChange(1000, 1001)).toBe("±0%");
    expect(sizeChange(0, 10)).toBe("");
  });
});
