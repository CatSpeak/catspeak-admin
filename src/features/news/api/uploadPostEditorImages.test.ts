import { afterEach, describe, expect, it, vi } from "vitest";
import { axiosClient } from "../../../lib/axios";
import { uploadPostEditorImages } from "./uploadPostEditorImages";

describe("uploadPostEditorImages", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unsafe SVG files before uploading", async () => {
    const postSpy = vi.spyOn(axiosClient, "post");
    const svg = new File(["<svg/>"], "banner.svg", { type: "image/svg+xml" });

    await expect(uploadPostEditorImages([svg])).rejects.toThrow(
      "Unsupported image format",
    );
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("uploads valid raster images to first-party /post/upload-image", async () => {
    const postSpy = vi.spyOn(axiosClient, "post").mockResolvedValueOnce({
      data: { url: "/api/media/posts/cover-1.png" },
    });
    const png = new File(["pngbytes"], "cover.png", { type: "image/png" });

    const uploaded = await uploadPostEditorImages([png]);

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy.mock.calls[0][0]).toBe("/post/upload-image");
    expect(postSpy.mock.calls[0][1]).toBeInstanceOf(FormData);
    expect(uploaded).toEqual([
      {
        url: "/api/media/posts/cover-1.png",
        alt: "cover.png",
      },
    ]);
  });

  it("normalizes bare relative storage keys returned on local dev", async () => {
    const postSpy = vi.spyOn(axiosClient, "post").mockResolvedValueOnce({
      data: { url: "covers/local-cover.webp" },
    });
    const png = new File(["pngbytes"], "cover.png", { type: "image/png" });

    const uploaded = await uploadPostEditorImages([png]);

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(uploaded[0].url).toMatch(/\/covers\/local-cover\.webp$/);
  });
});
