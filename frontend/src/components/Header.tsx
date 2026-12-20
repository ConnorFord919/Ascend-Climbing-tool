import { Link, NavLink } from "react-router";
import { useAuth } from "../context/AuthContext";
import UserMenu from "./UserMenu";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-periwinkle-600 hover:underline ${isActive ? "font-semibold underline" : ""}`;

function Header() {
  const { user, isLoading, logout } = useAuth();

  let authArea;
  if (isLoading) {
    authArea = <span className="text-sm text-charcoal-brown-600">Checking session…</span>;
  } else if (user) {
    authArea = <UserMenu username={user.username} onLogout={logout} />;
  } else {
    authArea = (
      <>
        <span className="flex items-center gap-2 text-sm text-charcoal-brown-600">
          <span className="size-2.5 rounded-full bg-charcoal-brown-400" aria-hidden="true" />
          Not signed in
        </span>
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
    <header className="flex items-center justify-between gap-4 border-b border-charcoal-brown-200 bg-white px-6 py-3">
      <Link to="/" className="text-xl font-bold text-amethyst-700">
        Ascend
      </Link>
      <nav className="flex items-center gap-4">{authArea}</nav>
    </header>
  );
}

export default Header;
