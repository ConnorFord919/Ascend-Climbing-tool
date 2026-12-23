import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PHOTO_RULES } from "../config";
import { compressPhoto } from "./compressPhoto";

const file = new File(["x"], "photo.jpg", { type: "image/jpeg" });

// jsdom has no image decoding or canvas, so these stand in for the browser's.
describe("compressPhoto", () => {
  const context = { drawImage: vi.fn(), fillRect: vi.fn() };
  let supportedTypes: string[];

  beforeEach(() => {
    supportedTypes = ["image/webp", "image/jpeg"];
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 4000, height: 3000, close: () => {} })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
    // Like a real canvas, falls back to PNG for a type it can't encode.
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done, type = "") =>
      done(new Blob(["x"], { type: supportedTypes.includes(type) ? type : "image/png" })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shrinks the long side to the limit and encodes WebP", async () => {
    const blob = await compressPhoto(file);

    expect(blob.type).toBe("image/webp");
    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2048, 1536);
    expect(context.fillRect).not.toHaveBeenCalled();
  });

  it("uses JPEG on white where the browser can't encode WebP", async () => {
    supportedTypes = ["image/jpeg"];

    expect((await compressPhoto(file)).type).toBe("image/jpeg");
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 2048, 1536);
  });

  it("refuses files that are too big or can't be read", async () => {
    const huge = new File(["x"], "huge.jpg");
    Object.defineProperty(huge, "size", { value: PHOTO_RULES.maxFileBytes + 1 });
    await expect(compressPhoto(huge)).rejects.toThrow("at most 20 MB");

    vi.mocked(createImageBitmap).mockRejectedValue(new Error("decode"));
    await expect(compressPhoto(file)).rejects.toThrow("can't be read");
  });
});
