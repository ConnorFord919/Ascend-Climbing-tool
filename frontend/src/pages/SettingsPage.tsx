import { useEffect, useState } from "react";
import { Navigate, NavLink, useParams } from "react-router";
import PageLoader from "../components/PageLoader";
import IdentityForm from "../components/settings/IdentityForm";
import LocationsSection from "../components/settings/LocationsSection";
import LogoutEverywhereSection from "../components/settings/LogoutEverywhereSection";
import PreferencesForm from "../components/settings/PreferencesForm";
import ProfileForm from "../components/settings/ProfileForm";
import { SETTINGS_SECTIONS } from "../components/settings/sections";
import { useAuth } from "../context/AuthContext";
import * as accountService from "../services/accountService";
import type {
  AccountResponse,
  UpdateIdentityRequest,
  UpdatePreferencesRequest,
  UpdateProfileRequest,
} from "../types/account";

const sectionLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-left hover:bg-charcoal-brown-50 ${isActive ? "font-bold text-periwinkle-600" : ""}`;

function SettingsPage() {
  const { section } = useParams();
  const { updateUser } = useAuth();
  const [account, setAccount] = useState<AccountResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    accountService
      .getAccount()
      .then((loaded) => {
        if (!cancelled) {
          setAccount(loaded);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your account.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Each section saves on its own and merges just its part, so saving one
  // never touches unsaved edits in another.
  async function saveIdentity(request: UpdateIdentityRequest) {
    const identity = await accountService.updateIdentity(request);
    setAccount((current) => current && { ...current, identity });
    updateUser({ id: identity.id, username: identity.username });
  }

  async function saveProfile(request: UpdateProfileRequest) {
    const profile = await accountService.updateProfile(request);
    setAccount((current) => current && { ...current, profile });
  }

  async function savePreferences(request: UpdatePreferencesRequest) {
    const preferences = await accountService.updatePreferences(request);
    setAccount((current) => current && { ...current, preferences });
  }

  if (!SETTINGS_SECTIONS.some(({ id }) => id === section)) {
    return <Navigate to={SETTINGS_SECTIONS[0].path} replace />;
  }

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start">
      <nav
        aria-label="Settings"
        className="flex flex-wrap justify-center gap-1 rounded-2xl border border-charcoal-brown-200 bg-white p-3 shadow-sm md:w-48 md:shrink-0 md:flex-col"
      >
        {SETTINGS_SECTIONS.map(({ id, label, path }) => (
          <NavLink key={id} to={path} className={sectionLinkClass}>
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="min-w-0 flex-1">
        {error && (
          <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
            {error}
          </p>
        )}
        {!account && !error && <PageLoader label="Loading your account…" />}
        {/* Every form stays mounted and the others are hidden, so unsaved edits survive changing section. */}
        {account && (
          <>
            <div hidden={section !== "account"}>
              <IdentityForm identity={account.identity} onSave={saveIdentity} />
              <LogoutEverywhereSection />
            </div>
            <div hidden={section !== "profile"}>
              <ProfileForm profile={account.profile} preferences={account.preferences} onSave={saveProfile} />
              {/* Edits in a popup, so it has no unsaved edits to keep and only loads when opened. */}
              {section === "profile" && <LocationsSection />}
            </div>
            <div hidden={section !== "preferences"}>
              <PreferencesForm preferences={account.preferences} onSave={savePreferences} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default SettingsPage;
