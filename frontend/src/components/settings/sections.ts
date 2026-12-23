// The settings sections, in order. Shared by the settings sidebar and the header menu.
export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account", path: "/settings/account" },
  { id: "profile", label: "Profile", path: "/settings/profile" },
  { id: "preferences", label: "Preferences", path: "/settings/preferences" },
  { id: "locations", label: "My locations", path: "/settings/locations" },
] as const;
