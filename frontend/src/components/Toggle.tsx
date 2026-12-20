interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

// An animated on/off switch. Underneath it is a real (visually hidden) checkbox, so
// clicking the label, keyboard use and screen readers all work as usual.
function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <label className="relative flex w-fit cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-charcoal-brown-300 transition-colors duration-200 peer-checked:bg-frozen-water-600 peer-focus-visible:ring-2 peer-focus-visible:ring-periwinkle-500 peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:size-6 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-5 motion-reduce:transition-none motion-reduce:after:transition-none"
      />
      {label}
    </label>
  );
}

export default Toggle;
