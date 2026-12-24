// Mirrors backend/Dtos/Auth. camelCase because System.Text.Json serializes that way.

// The signed-in user, as held in AuthContext.
export interface User {
  id: number;
  username: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface RegisterResponse {
  id: number;
  username: string;
}

export interface LoginRequest {
  // A username or an email.
  login: string;
  password: string;
}

export interface LoginResponse {
  id: number;
  username: string;
}
