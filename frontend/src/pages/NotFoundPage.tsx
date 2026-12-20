import { Link } from "react-router";

function NotFoundPage() {
  return (
    <section>
      <h1 className="mb-4 text-3xl font-bold">Page not found</h1>
      <Link to="/" className="text-periwinkle-600 hover:underline">
        Back to home
      </Link>
    </section>
  );
}

export default NotFoundPage;
