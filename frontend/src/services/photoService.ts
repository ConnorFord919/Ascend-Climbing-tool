import axios from "axios";
import { PHOTO_UPLOAD_TIMEOUT_MS } from "../config";
import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type { Photo } from "../types/photo";
import type { PhotoBlock } from "../types/session";

// All of these rely on the request interceptor to send the stored token.
// Uploading again with the same uploadId is a retry: it never adds the photo twice.

async function upload<T>(url: string, photo: Blob, fields: Record<string, string>): Promise<T> {
  const form = new FormData();
  form.append("file", photo, "photo");
  for (const [name, value] of Object.entries(fields)) {
    form.append(name, value);
  }

  try {
    // Without this, apiClient's JSON default would make Axios turn the form into JSON.
    const { data } = await apiClient.post<T>(url, form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: PHOTO_UPLOAD_TIMEOUT_MS,
    });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 413) {
      throw new Error("The photo is too big.", { cause: error });
    }
    if (axios.isAxiosError(error) && error.code === "ECONNABORTED") {
      throw new Error("The upload took too long.", { cause: error });
    }
    throw toError(error, "Could not upload the photo.");
  }
}

// Adds a photo to a climb's notes in a session, or to the general notes (null).
export function addSessionPhoto(
  sessionId: number,
  sessionClimbId: number | null,
  photo: Blob,
  uploadId: string,
): Promise<PhotoBlock> {
  return upload(`/sessions/${sessionId}/photos`, photo, {
    uploadId,
    ...(sessionClimbId !== null && { sessionClimbId: String(sessionClimbId) }),
  });
}

// Adds a photo to the climb itself.
export function addClimbPhoto(climbId: number, photo: Blob, uploadId: string): Promise<Photo> {
  return upload(`/climbs/${climbId}/photos`, photo, { uploadId });
}

export async function deleteClimbPhoto(climbId: number, photoId: number): Promise<void> {
  try {
    await apiClient.delete(`/climbs/${climbId}/photos/${photoId}`);
  } catch (error) {
    throw toError(error, "Could not delete the photo.");
  }
}
