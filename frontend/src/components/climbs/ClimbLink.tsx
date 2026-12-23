import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Climb } from "../../types/climb";

interface ClimbLinkProps {
  climb: Climb;
  to: string;
  badge?: ReactNode; // beside the name
  detail?: ReactNode; // below the discipline and location
  action?: ReactNode; // a small button at the right-hand end, which isn't part of the link
}

// One climb in a list, linking to its own page.
function ClimbLink({ climb, to, badge, detail, action }: ClimbLinkProps) {
  const link = (
    <Link
      to={to}
      className={`flex items-center justify-between gap-4 rounded-lg border border-charcoal-brown-200 bg-white py-3 pl-4 shadow-sm hover:border-periwinkle-400 ${
        action ? "h-full pr-14" : "pr-4"
      }`}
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
  if (!action) {
    return link;
  }

  return (
    <div className="relative h-full">
      {link}
      <div className="absolute inset-y-0 right-3 flex items-center">{action}</div>
    </div>
  );
}

export default ClimbLink;
