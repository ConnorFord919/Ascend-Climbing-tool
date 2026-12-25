import { useEffect, useState, type ReactNode } from "react";
import { LOADER_DELAY_MS } from "../config";
import Spinner from "./Spinner";

interface PageLoaderProps {
  // What is loading, for screen readers.
  label: string;
  // Shown instead of the medium spinner, such as a skeleton of the page.
  children?: ReactNode;
}

// Stands in for content that hasn't loaded yet. Appears after a short delay, so a fast
// load doesn't flash it. Don't use it to refresh something already on screen.
function PageLoader({ label, children }: PageLoaderProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), LOADER_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // The status element is there from the start, because screen readers announce changes to one.
  return (
    <div role="status">
      {isVisible && (
        <>
          <span className="sr-only">{label}</span>
          {children ?? (
            <div className="flex justify-center py-12">
              <Spinner size="md" />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default PageLoader;
