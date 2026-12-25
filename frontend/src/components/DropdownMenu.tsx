import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

interface DropdownMenuProps {
  button: (isOpen: boolean) => ReactNode; // what the button shows
  buttonClass: string;
  // Needed when the button shows only a symbol.
  buttonLabel?: string;
  // Tells screen readers that a choice is being carried out.
  isBusy?: boolean;
  // The menu's <li> items, each a link or button. Choosing one closes the menu.
  children: ReactNode;
}

// A button that opens a list of links or actions below it. The list extends to the left,
// so the button belongs at the right-hand end of its row.
function DropdownMenu({ button, buttonClass, buttonLabel, isBusy = false, children }: DropdownMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  function close() {
    setIsOpen(false);
    buttonRef.current?.focus();
  }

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
    }
  }

  // Runs after the item's own click handler.
  function handleItemClick(event: MouseEvent) {
    if ((event.target as Element).closest("a, button")) {
      close();
    }
  }

  // Tabbing out closes the menu. No relatedTarget means focus went nowhere in the page
  // (e.g. Safari doesn't focus a clicked link), which must not close it before the click.
  function handleBlur(event: FocusEvent) {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      setIsOpen(false);
    }
  }

  return (
    <div ref={containerRef} onKeyDown={handleKeyDown} onBlur={handleBlur} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-label={buttonLabel}
        aria-busy={isBusy}
        onClick={() => setIsOpen((open) => !open)}
        className={buttonClass}
      >
        {button(isOpen)}
      </button>

      {isOpen && (
        <ul
          onClick={handleItemClick}
          className="absolute right-0 z-10 mt-2 w-48 overflow-hidden rounded-lg border border-charcoal-brown-200 bg-white py-1 shadow-lg"
        >
          {children}
        </ul>
      )}
    </div>
  );
}

export default DropdownMenu;
