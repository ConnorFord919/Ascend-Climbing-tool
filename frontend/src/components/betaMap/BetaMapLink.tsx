import { Link } from "react-router";
import { RouteIcon } from "../icons";

// "loading" is while it isn't known yet whether there is a map.
const KINDS = {
  loading: { label: "Beta map", look: "bg-charcoal-brown-200 text-charcoal-brown-800" },
  open: {
    label: "Beta map",
    look: "bg-linear-to-r from-periwinkle-600 via-amethyst-500 to-royal-orchid-600 text-white shadow-sm hover:brightness-110",
  },
  view: {
    label: "View beta map",
    look: "bg-linear-to-r from-periwinkle-600 via-amethyst-500 to-royal-orchid-600 text-white shadow-sm hover:brightness-110",
  },
  create: {
    label: "Create beta map",
    look: "border-2 border-dashed border-amethyst-400 bg-amethyst-50 text-amethyst-700 hover:bg-amethyst-100",
  },
} as const;

interface BetaMapLinkProps {
  kind: keyof typeof KINDS;
  climbName: string;
  to: string;
  backTo: string; // where the map's Back link goes
}

// The way in to a climb's beta map.
function BetaMapLink({ kind, climbName, to, backTo }: BetaMapLinkProps) {
  const { label, look } = KINDS[kind];
  return (
    <Link
      to={to}
      state={{ backTo }}
      aria-label={`${label} of ${climbName}`}
      className={`flex h-11 w-fit items-center gap-2 rounded-lg px-5 font-semibold focus-visible:ring-2 focus-visible:ring-periwinkle-500 focus-visible:ring-offset-2 focus-visible:outline-none ${look}`}
    >
      <RouteIcon />
      {label}
    </Link>
  );
}

export default BetaMapLink;
