import { useLayoutEffect, useRef, type ReactNode } from "react";

interface DialogProps {
  label: string;
  onClose: () => void;
  // Ignores Escape, for while something is being saved.
  isBusy?: boolean;
  // For content that needs the room, such as a photo.
  isWide?: boolean;
  children: ReactNode;
}

// A popup, open for as long as it's rendered. The browser's own <dialog> keeps focus
// inside, closes on Escape and returns focus afterwards.
function Dialog({ label, onClose, isBusy = false, isWide = false, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // A layout effect, so its cleanup closes the dialog while it's still on the page;
  // that is what returns focus.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        if (isBusy) {
          e.preventDefault();
        }
      }}
      // StrictMode closes and reopens it in dev; that late close event isn't the user's.
      onClose={() => {
        if (!ref.current?.open) {
          onClose();
        }
      }}
      className={`m-auto w-full bg-transparent p-3 backdrop:bg-charcoal-brown-950/50 ${isWide ? "max-w-5xl" : "max-w-sm"}`}
    >
      {children}
    </dialog>
  );
}

export default Dialog;
