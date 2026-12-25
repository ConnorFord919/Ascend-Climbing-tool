// The mask cuts the middle out of a disc, leaving a ring this many pixels thick.
const SIZES = {
  sm: "size-5 mask-[radial-gradient(farthest-side,transparent_calc(100%-3px),black_calc(100%-2.5px))]",
  md: "size-12 mask-[radial-gradient(farthest-side,transparent_calc(100%-5px),black_calc(100%-4.5px))]",
  lg: "size-18 mask-[radial-gradient(farthest-side,transparent_calc(100%-7px),black_calc(100%-6.5px))]",
} as const;

const COLORS = {
  brand:
    "bg-[conic-gradient(transparent_5%,var(--color-spinner-start)_40%,var(--color-spinner-middle)_70%,var(--color-spinner-end))]",
  // The colour of the text around it, for coloured buttons.
  current: "bg-[conic-gradient(transparent_5%,currentColor)]",
} as const;

interface SpinnerProps {
  size: keyof typeof SIZES;
  color?: keyof typeof COLORS;
}

// Only the picture: whatever shows it says what is loading (see PageLoader and Button).
// With reduced motion it fades instead of turning.
function Spinner({ size, color = "brand" }: SpinnerProps) {
  return (
    <span
      aria-hidden="true"
      className={`block shrink-0 animate-spin rounded-full motion-reduce:animate-pulse ${SIZES[size]} ${COLORS[color]}`}
    />
  );
}

export default Spinner;
