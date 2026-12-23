import { apiClient } from "./apiClient";
import { toError } from "./apiError";
import type { Location } from "../types/location";

// All of these rely on the request interceptor to send the stored token.

// The user's own locations, by name.
export async function getLocations(): Promise<Location[]> {
  try {
    const { data } = await apiClient.get<Location[]>("/locations");
    return data;
  } catch (error) {
    throw toError(error, "Could not load your locations.");
  }
}

// Returns the existing location if the user already has one with this name.
export async function addLocation(name: string): Promise<Location> {
  try {
    const { data } = await apiClient.post<Location>("/locations", { name });
    return data;
  } catch (error) {
    throw toError(error, "Could not add the location.");
  }
}

export async function renameLocation(id: number, name: string): Promise<Location> {
  try {
    const { data } = await apiClient.put<Location>(`/locations/${id}`, { name });
    return data;
  } catch (error) {
    throw toError(error, "Could not rename the location.");
  }
}
