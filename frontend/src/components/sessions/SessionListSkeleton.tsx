import Skeleton from "../Skeleton";

// The shape of the list on SessionsPage.
function SessionListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {["w-48", "w-36", "w-56", "w-40"].map((titleWidth) => (
        <div
          key={titleWidth}
          className="flex items-center justify-between gap-4 rounded-lg border border-charcoal-brown-200 bg-white px-4 py-3 shadow-sm"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
            <Skeleton className={`h-4 ${titleWidth}`} />
            <Skeleton className="h-3 w-32" />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2 py-1">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-10" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default SessionListSkeleton;
