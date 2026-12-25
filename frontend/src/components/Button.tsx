import type { ComponentProps } from "react";
import Spinner from "./Spinner";

const FILLED = "rounded px-4 py-2";
const VARIANTS = {
  primary: `${FILLED} bg-periwinkle-600 text-white enabled:hover:bg-periwinkle-700`,
  secondary: `${FILLED} border border-charcoal-brown-300 enabled:hover:bg-charcoal-brown-50`,
  danger: `${FILLED} bg-red-700 text-white enabled:hover:bg-red-800`,
  link: "text-periwinkle-600 enabled:hover:underline",
  // In a message, whose text colour it takes.
  inline: "underline",
} as const;

interface ButtonProps extends Omit<ComponentProps<"button">, "className"> {
  variant?: keyof typeof VARIANTS;
  // Disables the button and shows a spinner over its label.
  isLoading?: boolean;
  // What it is doing, for screen readers, such as "Saving…".
  loadingLabel?: string;
}

// The app's standard button. Small one-off ones, such as icons, are plain <button>s.
function Button({
  variant = "primary",
  isLoading = false,
  loadingLabel = "Loading…",
  type = "button",
  disabled = false,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`relative cursor-pointer font-semibold disabled:cursor-default disabled:opacity-60 ${VARIANTS[variant]}`}
    >
      {/* Still there while loading, only see-through, so the button keeps its width. */}
      <span aria-hidden={isLoading} className={isLoading ? "opacity-0" : undefined}>
        {children}
      </span>
      {isLoading && (
        <>
          <span className="sr-only">{loadingLabel}</span>
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner size="sm" color="current" />
          </span>
        </>
      )}
    </button>
  );
}

export default Button;
