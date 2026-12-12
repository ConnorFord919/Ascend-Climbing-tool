// The only place that touches the stored JWT. Both the Axios interceptor and
// AuthContext go through here, so the storage choice lives in one file.
//
// sessionStorage, not localStorage: both are readable by XSS, but sessionStorage
// is cleared when the tab closes, which shrinks the exposure window.
const TOKEN_KEY = "ascend.token";

export function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}
