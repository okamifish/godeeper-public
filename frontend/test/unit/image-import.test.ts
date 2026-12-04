import { afterEach, describe, expect, it, vi } from "vitest";
import { fitImageSize, isImageFile, readImageFile } from "@/lib/image-import";

function fakeFile(name: string, type: string) {
  return new File(["x"], name, { type });
}

describe("fitImageSize", () => {
  it("scales landscape images by the longest edge", () => {
    expect(fitImageSize(2000, 1200, 1280)).toEqual({ width: 1280, height: 768 });
  });

  it("scales portrait images by the longest edge", () => {
    expect(fitImageSize(1200, 2000, 1280)).toEqual({ width: 768, height: 1280 });
  });

  it("does not upscale small images", () => {
    expect(fitImageSize(320, 240, 1280)).toEqual({ width: 320, height: 240 });
  });

  it("returns zero for invalid dimensions", () => {
    expect(fitImageSize(0, 0, 1280)).toEqual({ width: 0, height: 0 });
  });
});

describe("readImageFile", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rejects instead of returning a broken data URL when decoding fails", async () => {
    // 伪图片：解码一定失败。以前会回退成 dataURL，画布上留下一张裂图。
    class BrokenImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal("Image", BrokenImage);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:broken");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    await expect(readImageFile(fakeFile("broken.jpg", "image/jpeg"))).rejects.toThrow(/IMAGE_DECODE_FAILED/);
  });
});

describe("isImageFile", () => {
  it("recognizes image mime types and extensions", () => {
    expect(isImageFile(fakeFile("photo", "image/png"))).toBe(true);
    expect(isImageFile(fakeFile("photo.jpg", ""))).toBe(true);
    expect(isImageFile(fakeFile("notes.md", "text/markdown"))).toBe(false);
    expect(isImageFile(fakeFile("archive.zip", "application/zip"))).toBe(false);
  });
});
