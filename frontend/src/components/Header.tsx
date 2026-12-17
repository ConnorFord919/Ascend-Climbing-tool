import { Link, NavLink } from "react-router";
import { useAuth } from "../context/AuthContext";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-periwinkle-600 hover:underline ${isActive ? "font-semibold underline" : ""}`;

function Header() {
  const { user, isLoading, logout } = useAuth();

  let authArea;
  if (isLoading) {
    authArea = <span className="text-sm text-charcoal-brown-600">Checking session…</span>;
  } else if (user) {
    authArea = (
      <>
        <span className="flex items-center gap-2 text-sm text-charcoal-brown-600">
          <span className="size-2.5 rounded-full bg-frozen-water-600" aria-hidden="true" />
          Signed in as <strong className="text-charcoal-brown-950">{user.username}</strong>
        </span>
        <button type="button" onClick={logout} className="cursor-pointer text-periwinkle-600 hover:underline">
          Log out
        </button>
      </>
    );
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
