import type { ReactNode } from "react";

// Decorative: the button or link around an icon must have its own aria-label.
function Icon({ className, children }: { className: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

export function TrashIcon() {
  return (
    <Icon className="size-5">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
    </Icon>
  );
}

export function BackIcon() {
  return (
    <Icon className="size-6">
      <path d="M20 12H4M11 5l-7 7 7 7" />
    </Icon>
  );
}

export function CrossIcon() {
  return (
    <Icon className="size-4">
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  );
}
