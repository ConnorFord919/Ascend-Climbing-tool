// Mirrors backend/Dtos/Auth. camelCase because System.Text.Json serializes that way.

export interface User {
  id: number;
  username: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
}

export interface RegisterResponse {
  id: number;
  username: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  id: number;
  username: string;
  token: string;
}

// GET /api/auth/me
export type CurrentUserResponse = User;
