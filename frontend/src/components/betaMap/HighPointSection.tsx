import { useEffect, useRef, type ReactNode } from "react";
import { FlagIcon } from "../icons";

interface HighPointSectionProps {
  isOpen: boolean;
  onToggle: () => void;
  // When the page was opened to show this, which also scrolls to it.
  takesFocus: boolean;
  children: ReactNode;
}

// The part of the beta map's side panel about the highpoint. Its content stays on the page
// while closed, so unsaved changes aren't forgotten.
function HighPointSection({ isOpen, onToggle, takesFocus, children }: HighPointSectionProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shouldFocus = useRef(takesFocus);
  useEffect(() => {
    if (shouldFocus.current) {
      buttonRef.current?.focus();
    }
  }, []);

  return (
    <section aria-label="Highpoint" className="flex flex-col gap-3 border-t border-charcoal-brown-200 pt-4">
      <h2>
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          className="flex w-full cursor-pointer items-center gap-2 rounded text-left font-bold focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none"
        >
          <FlagIcon />
          <span className="flex-1">Highpoint</span>
          <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
        </button>
      </h2>
      <div hidden={!isOpen} className="flex flex-col gap-3 [&[hidden]]:hidden">
        {children}
      </div>
    </section>
  );
}

export default HighPointSection;
