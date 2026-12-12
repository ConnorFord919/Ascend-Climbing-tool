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
