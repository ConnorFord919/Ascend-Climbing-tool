import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PHOTO_UPLOAD_TIMEOUT_MS } from "../config";
import { httpError } from "../test/httpError";
import { apiClient } from "./apiClient";
import * as photoService from "./photoService";

vi.mock("./apiClient", () => ({ apiClient: { post: vi.fn(), delete: vi.fn() } }));

const photo = new Blob(["x"], { type: "image/webp" });

describe("photoService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });
  });

  it("uploads as a form, naming the climb only when there is one", async () => {
    await photoService.addSessionPhoto(5, 10, photo, "id-1");
    await photoService.addSessionPhoto(5, null, photo, "id-2");
    await photoService.addClimbPhoto(1, photo, "id-3");

    const calls = vi.mocked(apiClient.post).mock.calls;
    expect(calls.map(([url]) => url)).toEqual(["/sessions/5/photos", "/sessions/5/photos", "/climbs/1/photos"]);
    expect(calls[0][2]).toEqual({ headers: { "Content-Type": "multipart/form-data" }, timeout: PHOTO_UPLOAD_TIMEOUT_MS });
    const forms = calls.map(([, form]) => form as FormData);
    expect(forms.map((form) => form.get("uploadId"))).toEqual(["id-1", "id-2", "id-3"]);
    expect(forms.map((form) => form.get("sessionClimbId"))).toEqual(["10", null, null]);
    expect(forms[0].get("file")).toBeInstanceOf(File);
  });

  it("explains a refused upload", async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(httpError(413, ""));
    await expect(photoService.addClimbPhoto(1, photo, "id")).rejects.toThrow("The photo is too big.");

    vi.mocked(apiClient.post).mockRejectedValueOnce(new AxiosError("timeout", "ECONNABORTED"));
    await expect(photoService.addClimbPhoto(1, photo, "id")).rejects.toThrow("The upload took too long.");

    vi.mocked(apiClient.post).mockRejectedValueOnce(httpError(400, { detail: "The photo is damaged." }));
    await expect(photoService.addClimbPhoto(1, photo, "id")).rejects.toThrow("The photo is damaged.");
  });

  it("deletes a climb's photo", async () => {
    await photoService.deleteClimbPhoto(1, 2);

    expect(apiClient.delete).toHaveBeenCalledWith("/climbs/1/photos/2");
  });
});
