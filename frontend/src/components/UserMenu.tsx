import { NavLink } from "react-router";
import DropdownMenu from "./DropdownMenu";
import { menuItemClass } from "./formStyles";
import { SETTINGS_SECTIONS } from "./settings/sections";

interface UserMenuProps {
  username: string;
  onLogout: () => void;
}

// The signed-in user's dropdown in the header.
function UserMenu({ username, onLogout }: UserMenuProps) {
  return (
    <DropdownMenu
      buttonClass="flex cursor-pointer items-center gap-2 rounded px-3 py-1 font-semibold text-charcoal-brown-950 hover:bg-charcoal-brown-50"
      button={(isOpen) => (
        <>
          <span className="max-w-48 truncate">{username}</span>
          <span aria-hidden="true" className={`text-xs transition-transform ${isOpen ? "rotate-180" : ""}`}>
            ▼
          </span>
        </>
      )}
    >
      {SETTINGS_SECTIONS.map(({ id, label, path }) => (
        <li key={id}>
          <NavLink
            to={path}
            className={({ isActive }) => `${menuItemClass} ${isActive ? "font-semibold text-periwinkle-600" : ""}`}
          >
            {label}
          </NavLink>
        </li>
      ))}
      <li className="mt-1 border-t border-charcoal-brown-200 pt-1">
        <button type="button" onClick={onLogout} className={menuItemClass}>
          Log out
        </button>
      </li>
    </DropdownMenu>
  );
}

export default UserMenu;
