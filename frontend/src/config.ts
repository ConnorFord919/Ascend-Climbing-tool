// Leaf module: imports nothing from the app, so nothing can form an import cycle through it.
export const API_BASE_URL = "http://localhost:5000/api";

// Validation limits for registration. Keep in sync with the DataAnnotations on
// backend/Dtos/Auth/RegisterRequest.cs: the backend is the authority, these only
// give the user instant feedback.
export const USERNAME_RULES = { minLength: 3, maxLength: 32 } as const;
export const PASSWORD_RULES = { minLength: 8, maxLength: 128 } as const;
