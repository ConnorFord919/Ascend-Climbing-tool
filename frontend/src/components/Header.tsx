import { useState } from "react";
import { Link, NavLink } from "react-router";
import { useAuth } from "../context/AuthContext";
import UserMenu from "./UserMenu";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-periwinkle-600 hover:underline ${isActive ? "font-semibold underline" : ""}`;

// Separate from Header, so an error message goes away with the login it was about.
function SignedInNav({ username }: { username: string }) {
  const { logout } = useAuth();
  const [logoutError, setLogoutError] = useState<string | null>(null);

  async function handleLogout() {
    setLogoutError(null);
    try {
      await logout();
    } catch (err) {
      setLogoutError(err instanceof Error ? err.message : "Could not log out.");
    }
  }

  return (
    <>
      <NavLink to="/sessions" className={navLinkClass}>
        Sessions
      </NavLink>
      <NavLink to="/projects" className={navLinkClass}>
        Projects
      </NavLink>
      <NavLink to="/logbook" className={navLinkClass}>
        Logbook
      </NavLink>
      <UserMenu username={username} onLogout={() => void handleLogout()} />
      {logoutError && (
        <p role="alert" className="w-full text-right text-red-700">
          You are still logged in. {logoutError}
        </p>
      )}
    </>
  );
}

function Header() {
  const { user, isLoading, loadError } = useAuth();

  let authArea;
  if (isLoading) {
    authArea = <span className="text-sm text-charcoal-brown-600">Checking session…</span>;
  } else if (user) {
    authArea = <SignedInNav username={user.username} />;
  } else if (!loadError) {
    authArea = (
      <>
        <NavLink to="/login" className={navLinkClass}>
          Log in
        </NavLink>
        <NavLink to="/register" className={navLinkClass}>
          Register
        </NavLink>
      </>
    );
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-charcoal-brown-200 bg-white px-6 py-3">
      <Link to="/" className="text-xl font-bold text-amethyst-700">
        Ascend
      </Link>
      <nav className="flex flex-wrap items-center gap-4">{authArea}</nav>
    </header>
  );
}

export default Header;
