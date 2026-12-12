import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type {
  CurrentUserResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from "../types/auth";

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

// Relies on the request interceptor to send the stored token.
export async function getCurrentUser(): Promise<CurrentUserResponse> {
  try {
    const { data } = await apiClient.get<CurrentUserResponse>("/auth/me");
    return data;
  } catch (error) {
    throw toError(error, "Could not load the current user.");
  }
}
