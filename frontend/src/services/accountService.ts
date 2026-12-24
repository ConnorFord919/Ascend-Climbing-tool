import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type {
  AccountResponse,
  Identity,
  Preferences,
  Profile,
  UpdateIdentityRequest,
  UpdatePreferencesRequest,
  UpdateProfileRequest,
} from "../types/account";

// All of these rely on the login cookie, which apiClient sends.

export async function getAccount(): Promise<AccountResponse> {
  try {
    const { data } = await apiClient.get<AccountResponse>("/account/me");
    return data;
  } catch (error) {
    throw toError(error, "Could not load your account.");
  }
}

export async function updateIdentity(request: UpdateIdentityRequest): Promise<Identity> {
  try {
    const { data } = await apiClient.put<Identity>("/account/identity", request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save your account details.");
  }
}

export async function updateProfile(request: UpdateProfileRequest): Promise<Profile> {
  try {
    const { data } = await apiClient.put<Profile>("/account/profile", request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save your profile.");
  }
}

export async function updatePreferences(request: UpdatePreferencesRequest): Promise<Preferences> {
  try {
    const { data } = await apiClient.put<Preferences>("/account/preferences", request);
    return data;
  } catch (error) {
    throw toError(error, "Could not save your preferences.");
  }
}

export async function logoutEverywhere(): Promise<void> {
  try {
    await apiClient.post("/account/logout-everywhere");
  } catch (error) {
    throw toError(error, "Could not log out everywhere.");
  }
}
