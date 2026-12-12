import { Outlet } from "react-router";
import Header from "./Header";

// Shared shell for every page: the header stays put, the routed page renders in <Outlet />.
function Layout() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      <Header />
      <main className="mx-auto my-8 max-w-2xl px-6">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
