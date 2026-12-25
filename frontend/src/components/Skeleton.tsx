// One grey block standing in for content that is loading. Size it with className, and show
// it inside a PageLoader, which tells screen readers what is loading.
function Skeleton({ className }: { className: string }) {
  return <div aria-hidden="true" className={`max-w-full rounded bg-skeleton motion-safe:animate-pulse ${className}`} />;
}

export default Skeleton;
