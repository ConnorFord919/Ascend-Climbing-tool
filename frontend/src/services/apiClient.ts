import axios from "axios";
import { API_BASE_URL } from "../config";
import { getStoredToken } from "./tokenStorage";

// Single Axios instance for every API call. Services import this; components never do.
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach the JWT (if we have one) to every outgoing request. Reading storage at
// request time, rather than capturing the token once, means a login or logout
// takes effect on the very next request with no extra wiring.
apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

// AuthContext registers here to sign the user out when the server stops accepting
// their token. A callback, because importing AuthContext would be a circular import.
let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

// A 401 on a request that carried the current token means that token has expired (or
// its user was deleted). On login it means wrong credentials, so that's excluded.
apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 401 && error.config?.url !== "/auth/login") {
    const token = getStoredToken();
    if (token && error.config?.headers.get("Authorization") === `Bearer ${token}`) {
      sessionExpiredHandler?.();
    }
  }
  return Promise.reject(error);
});
