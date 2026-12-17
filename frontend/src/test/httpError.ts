import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";

// Builds the error Axios throws when the server answers with a non-2xx status.
export function httpError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, {}, {
    status,
    statusText: "",
    headers: {},
    config,
    data,
  });
}
