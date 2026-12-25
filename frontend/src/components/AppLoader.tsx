import Logo from "./Logo";
import PageLoader from "./PageLoader";
import Spinner from "./Spinner";

// Fills the screen while the app opens and asks the server who is signed in. Only for that.
function AppLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-charcoal-brown-50 px-6">
      <PageLoader label="Checking session…">
        <div className="flex flex-col items-center gap-8">
          <Logo className="h-16 sm:h-20" />
          <Spinner size="lg" />
        </div>
      </PageLoader>
    </div>
  );
}

export default AppLoader;
