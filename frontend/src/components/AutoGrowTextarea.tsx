import type { ComponentProps } from "react";

interface AutoGrowTextareaProps extends Omit<ComponentProps<"textarea">, "value" | "rows"> {
  value: string;
}

// A text box exactly as tall as its text, which can't be resized by hand. A hidden copy of
// the text sits in the same grid cell and stretches it, which works in every browser
// (`field-sizing: content` doesn't yet). Both need the same font, padding and wrapping.
function AutoGrowTextarea({ value, className = "", ...props }: AutoGrowTextareaProps) {
  const shared = "col-start-1 row-start-1 min-w-0 px-2 py-1 leading-relaxed whitespace-pre-wrap wrap-break-word";

  return (
    <div className="grid grid-cols-1">
      {/* The space gives a new last line its height before anything is typed on it. */}
      <div aria-hidden="true" className={`${shared} invisible ${className}`}>
        {value}{" "}
      </div>
      <textarea {...props} value={value} rows={1} className={`${shared} w-full resize-none overflow-hidden ${className}`} />
    </div>
  );
}

export default AutoGrowTextarea;
