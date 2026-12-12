import { Link, NavLink } from "react-router";
import { useAuth } from "../context/AuthContext";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-blue-600 hover:underline ${isActive ? "font-semibold underline" : ""}`;

function Header() {
  const { user, isLoading, logout } = useAuth();

  let authArea;
  if (isLoading) {
    authArea = <span className="text-sm text-gray-500">Checking session…</span>;
  } else if (user) {
    authArea = (
      <>
        <span className="flex items-center gap-2 text-sm text-gray-600">
          <span className="size-2.5 rounded-full bg-green-600" aria-hidden="true" />
          Signed in as <strong className="text-gray-900">{user.username}</strong>
        </span>
        <button type="button" onClick={logout} className="cursor-pointer text-blue-600 hover:underline">
          Log out
        </button>
      </>
    );
  } else {
    authArea = (
      <>
        <span className="flex items-center gap-2 text-sm text-gray-600">
          <span className="size-2.5 rounded-full bg-gray-400" aria-hidden="true" />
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
    <header className="flex items-center justify-between gap-4 border-b border-gray-200 bg-white px-6 py-3">
      <Link to="/" className="text-xl font-bold text-gray-900">
        Ascend
      </Link>
      <nav className="flex items-center gap-4">{authArea}</nav>
    </header>
  );
}

export default Header;
