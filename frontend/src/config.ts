// Leaf module: imports nothing from the app, so nothing can form an import cycle through it.
// VITE_API_BASE_URL is set only by `npm run dev:phone` (see vite.config.ts).
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000/api";

// Validation limits. Keep in sync with backend/Validation/ValidationRules.cs: the
// backend is the authority, these only give the user instant feedback.
export const USERNAME_RULES = {
  minLength: 3,
  maxLength: 32,
  // For an input's pattern attribute, which needs the hyphen escaped.
  pattern: "[A-Za-z0-9._+\\-]+",
  hint: "Letters, digits and . _ + - only.",
} as const;
export const PASSWORD_RULES = { minLength: 8, maxLength: 128 } as const;
export const EMAIL_RULES = { maxLength: 254 } as const;
export const HEIGHT_CM_RULES = { min: 50, max: 280 } as const;
export const WINGSPAN_CM_RULES = { min: 50, max: 300 } as const;
export const CLIMBING_SINCE_MIN_YEAR = 1900;
export const LOCATION_NAME_RULES = { maxLength: 100 } as const;
export const CLIMB_NAME_RULES = { maxLength: 100 } as const;
export const SESSION_TITLE_RULES = { maxLength: 100 } as const;
export const SESSION_RATING_RULES = { min: 1, max: 5 } as const;
export const SESSION_DURATION_RULES = { minMinutes: 1, maxMinutes: 24 * 60 } as const;
export const ATTEMPTS_RULES = { max: 999 } as const;
export const HIGH_POINT_RULES = { noteMaxLength: 2_000 } as const;
export const BLOCK_TEXT_RULES = { maxLength: 10_000 } as const;
export const BETA_MAP_RULES = { maxNodes: 50, titleMaxLength: 100, notesMaxLength: 2_000 } as const;
// How many photos fit in each place. To change one, change it here and the constant of the same
// name in ValidationRules.cs; nothing else depends on the number. Session notes have no limit.
export const PHOTO_LIMITS = {
  climb: 2, // ClimbMaxPhotos; older climbs may have more
  betaMapNode: 1, // BetaMapNodeMaxPhotos
  highPoint: 1, // HighPointMaxPhotos
} as const;
export const PHOTO_RULES = {
  // Exactly these: given them, iPhones convert their HEIC photos to JPEG.
  accept: "image/jpeg,image/png,image/webp",
  // The file as picked. Only checked here, because it is shrunk before uploading.
  maxFileBytes: 20 * 1024 * 1024,
  maxSide: 2048,
  // What the server accepts (PhotoUploadMaxBytes).
  maxUploadBytes: 5 * 1024 * 1024,
} as const;

// Gives up on a stalled photo upload, which other pages may be waiting for. The user can retry.
export const PHOTO_UPLOAD_TIMEOUT_MS = 60_000;

// How long after the last change the session editor saves.
export const AUTOSAVE_DELAY_MS = 800;

// How long a page loads before its spinner or skeleton appears, so fast loads don't flash one.
export const LOADER_DELAY_MS = 200;
