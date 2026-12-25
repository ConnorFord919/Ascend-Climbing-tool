// Tailwind class lists shared by forms.
export const labelClass = "flex flex-col gap-1 font-medium";
export const inputClass =
  "rounded border border-charcoal-brown-300 bg-white px-3 py-2 font-normal focus:border-periwinkle-500 focus:ring-2 focus:ring-periwinkle-200 focus:outline-none";

// A button or link that shows only an icon. Give it an aria-label, a title and a text colour.
export const iconButtonClass =
  "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:outline-none";
export const trashButtonClass = `${iconButtonClass} text-red-600 hover:bg-red-100 hover:text-red-700`;

// A link or button in a DropdownMenu.
export const menuItemClass =
  "block w-full cursor-pointer px-4 py-2 text-left hover:bg-charcoal-brown-50 disabled:cursor-default disabled:opacity-50";
