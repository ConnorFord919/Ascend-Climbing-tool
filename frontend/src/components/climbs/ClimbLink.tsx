import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Climb } from "../../types/climb";

interface ClimbLinkProps {
  climb: Climb;
  to: string;
  badge?: ReactNode; // beside the name
  detail?: ReactNode; // below the discipline and location
}

// One climb in a list, linking to its own page.
function ClimbLink({ climb, to, badge, detail }: ClimbLinkProps) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between gap-4 rounded-lg border border-charcoal-brown-200 bg-white px-4 py-3 shadow-sm hover:border-periwinkle-400"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 font-semibold wrap-break-word">{climb.name}</p>
          {badge}
        </div>
        <p className="text-sm wrap-break-word text-charcoal-brown-600">
          {climb.discipline === "boulder" ? "Boulder" : "Route"}
          {climb.locationName && ` · ${climb.locationName}`}
        </p>
        {detail}
      </div>
      <span className="shrink-0 font-semibold">{climb.gradeRaw}</span>
    </Link>
  );
}

export default ClimbLink;
