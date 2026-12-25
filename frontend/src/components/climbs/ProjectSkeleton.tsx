import Skeleton from "../Skeleton";

// The shape of ProjectPage: the climb's name and details, its photos, then its sessions.
function ProjectSkeleton() {
  return (
    <>
      <div className="mb-8 flex flex-col gap-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="mb-8 flex flex-col gap-3">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-40 w-56" />
      </div>
      <div className="flex flex-col gap-6">
        {[1, 2].map((entry) => (
          <div
            key={entry}
            className="rounded-lg border border-l-4 border-charcoal-brown-200 bg-white p-4 shadow-sm"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3 w-44" />
              </div>
              <Skeleton className="h-4 w-20 shrink-0" />
            </div>
            <Skeleton className="h-16 w-full" />
          </div>
        ))}
      </div>
    </>
  );
}

export default ProjectSkeleton;
