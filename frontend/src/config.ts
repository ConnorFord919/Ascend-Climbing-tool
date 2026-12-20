// Leaf module: imports nothing from the app, so nothing can form an import cycle through it.
export const API_BASE_URL = "http://localhost:5000/api";

// Validation limits. Keep in sync with backend/Validation/ValidationRules.cs: the
// backend is the authority, these only give the user instant feedback.
export const USERNAME_RULES = { minLength: 3, maxLength: 32 } as const;
export const PASSWORD_RULES = { minLength: 8, maxLength: 128 } as const;
export const EMAIL_RULES = { maxLength: 254 } as const;
export const HEIGHT_CM_RULES = { min: 50, max: 280 } as const;
export const WINGSPAN_CM_RULES = { min: 50, max: 300 } as const;
export const CLIMBING_SINCE_MIN_YEAR = 1900;
