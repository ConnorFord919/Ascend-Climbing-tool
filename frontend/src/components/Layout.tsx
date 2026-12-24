import { Outlet } from "react-router";
import { useAuth } from "../context/AuthContext";
import Header from "./Header";

// Shared shell for every page: the header stays put, the routed page renders in <Outlet />.
function Layout() {
  const { loadError, retryLoad } = useAuth();

  return (
    <div className="min-h-screen bg-charcoal-brown-50 text-charcoal-brown-900">
      <Header />
      <main className="mx-auto my-8 max-w-5xl px-6">
        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded bg-red-100 px-3 py-2 text-red-700"
          >
            <p>{loadError}</p>
            <button type="button" onClick={retryLoad} className="cursor-pointer font-semibold underline">
              Retry
            </button>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
