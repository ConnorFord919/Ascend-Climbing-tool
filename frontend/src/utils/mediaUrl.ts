import { API_BASE_URL } from "../config";

// Photo links from the API can be paths, which are relative to its address, not this page's.
export function mediaUrl(url: string): string {
  return new URL(url, new URL(API_BASE_URL, window.location.href)).href;
}
