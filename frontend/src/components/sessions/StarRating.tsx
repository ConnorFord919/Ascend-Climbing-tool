import { useId, useState } from "react";
import { SESSION_RATING_RULES } from "../../config";

const STARS = Array.from({ length: SESSION_RATING_RULES.max }, (_, index) => index + 1);

interface StarRatingProps {
  label: string;
  value: number | null; // null: unrated
  onChange: (value: number | null) => void;
}

// A row of stars, lit up to the chosen one, or to the one under the mouse. Clicking the
// chosen one again clears the rating. They are radio buttons underneath, so the keyboard
// and screen readers work as usual.
function StarRating({ label, value, onChange }: StarRatingProps) {
  const name = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const lit = hovered ?? value ?? 0;

  return (
    <div role="radiogroup" aria-label={label} onMouseLeave={() => setHovered(null)} className="-ml-1 flex w-fit">
      {STARS.map((star) => (
        <label
          key={star}
          onMouseEnter={() => setHovered(star)}
          className="relative cursor-pointer rounded p-1 has-focus-visible:ring-2 has-focus-visible:ring-periwinkle-500"
        >
          <input
            type="radio"
            name={name}
            aria-label={star === 1 ? "1 star" : `${star} stars`}
            checked={value === star}
            onChange={() => {
              setHovered(null);
              onChange(star);
            }}
            // A radio that is already chosen gets no change event, only a click.
            onClick={() => {
              if (value === star) {
                setHovered(null);
                onChange(null);
              }
            }}
            // Browsers may ignore Space on a chosen radio, so the keyboard needs its own way to clear.
            onKeyDown={(e) => {
              if (value !== null && (e.key === "Delete" || e.key === "Backspace")) {
                e.preventDefault();
                onChange(null);
              }
            }}
            className="sr-only"
          />
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            data-lit={star <= lit}
            strokeWidth="1.5"
            strokeLinejoin="round"
            className={`size-7 transition-colors ${
              star <= lit ? "fill-amethyst-500 stroke-amethyst-500" : "fill-charcoal-brown-200 stroke-charcoal-brown-200"
            }`}
          >
            <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z" />
          </svg>
        </label>
      ))}
    </div>
  );
}

export default StarRating;
