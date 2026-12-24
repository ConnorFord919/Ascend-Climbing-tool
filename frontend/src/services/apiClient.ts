import axios from "axios";
import { API_BASE_URL } from "../config";

// Single Axios instance for every API call. Services import this; components never do.
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  // Sends and accepts the login cookie, though the API has another origin. The cookie is
  // HttpOnly: the browser handles it and no script can read it.
  withCredentials: true,
});

// AuthContext registers here to check whether the user is still signed in when the server
// answers 401. A callback, because importing AuthContext would be a circular import.
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

// On login a 401 means wrong credentials, so that's excluded.
apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 401 && error.config?.url !== "/auth/login") {
    unauthorizedHandler?.();
  }
  return Promise.reject(error);
});
