import { Outlet } from "react-router";
import { useAuth } from "../context/AuthContext";
import AppLoader from "./AppLoader";
import Button from "./Button";
import Header from "./Header";

interface LayoutProps {
  // Gives the page the whole window, without the header.
  isFullScreen?: boolean;
}

// Shared shell for every page: the header stays put, the routed page renders in <Outlet />.
function Layout({ isFullScreen = false }: LayoutProps) {
  const { isLoading, loadError, retryLoad } = useAuth();

  // Only as the app opens. A retry keeps the page, which may have a half-filled form.
  if (isLoading && !loadError) {
    return <AppLoader />;
  }

  return (
    <div className="min-h-screen bg-charcoal-brown-50 text-charcoal-brown-900">
      {!isFullScreen && <Header />}
      <main className={isFullScreen ? undefined : "mx-auto my-8 max-w-5xl px-6"}>
        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded bg-red-100 px-3 py-2 text-red-700"
          >
            <p>{loadError}</p>
            <Button variant="inline" onClick={retryLoad} isLoading={isLoading} loadingLabel="Retrying…">
              Retry
            </Button>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
