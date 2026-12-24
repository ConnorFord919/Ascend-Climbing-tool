import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type { LoginRequest, LoginResponse, RegisterRequest, RegisterResponse } from "../types/auth";

export async function register(request: RegisterRequest): Promise<RegisterResponse> {
  try {
    const { data } = await apiClient.post<RegisterResponse>("/auth/register", request);
    return data;
  } catch (error) {
    throw toError(error, "Registration failed.");
  }
}

export async function login(request: LoginRequest): Promise<LoginResponse> {
  try {
    const { data } = await apiClient.post<LoginResponse>("/auth/login", request);
    return data;
  } catch (error) {
    throw toError(error, "Login failed.");
  }
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post("/auth/logout");
  } catch (error) {
    throw toError(error, "Could not log out.");
  }
}
