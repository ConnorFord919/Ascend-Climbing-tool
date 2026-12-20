import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { NavLink } from "react-router";
import { SETTINGS_SECTIONS } from "./settings/sections";

const itemClass = "block w-full cursor-pointer px-4 py-2 text-left hover:bg-charcoal-brown-50";

interface UserMenuProps {
  username: string;
  onLogout: () => void;
}

// The signed-in user's dropdown in the header.
function UserMenu({ username, onLogout }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => setIsOpen(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && isOpen) {
      close();
      buttonRef.current?.focus();
    }
  }

  // Tabbing out closes the menu. No relatedTarget means focus went nowhere in the page
  // (e.g. Safari doesn't focus a clicked link), which must not close it before the click.
  function handleBlur(event: FocusEvent) {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      close();
    }
  }

  return (
    <div ref={containerRef} onKeyDown={handleKeyDown} onBlur={handleBlur} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex cursor-pointer items-center gap-2 rounded px-3 py-1 font-semibold text-charcoal-brown-950 hover:bg-charcoal-brown-50"
      >
        <span className="max-w-48 truncate">{username}</span>
        <span aria-hidden="true" className={`text-xs transition-transform ${isOpen ? "rotate-180" : ""}`}>
          ▼
        </span>
      </button>

      {isOpen && (
        <ul className="absolute right-0 z-10 mt-2 w-48 overflow-hidden rounded-lg border border-charcoal-brown-200 bg-white py-1 shadow-lg">
          {SETTINGS_SECTIONS.map(({ id, label, path }) => (
            <li key={id}>
              <NavLink
                to={path}
                onClick={close}
                className={({ isActive }) => `${itemClass} ${isActive ? "font-semibold text-periwinkle-600" : ""}`}
              >
                {label}
              </NavLink>
            </li>
          ))}
          <li className="mt-1 border-t border-charcoal-brown-200 pt-1">
            <button
              type="button"
              onClick={() => {
                close();
                onLogout();
              }}
              className={itemClass}
            >
              Log out
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}

export default UserMenu;
