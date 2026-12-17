import { Link } from "react-router";
import { useAuth } from "../context/AuthContext";

function HomePage() {
  const { user } = useAuth();

  return (
    <section>
      <h1 className="mb-4 text-3xl font-bold">Ascend</h1>
      {user ? (
        <p>Welcome back, {user.username}.</p>
      ) : (
        <p>
          <Link to="/login" className="text-periwinkle-600 hover:underline">
            Log in
          </Link>{" "}
          or{" "}
          <Link to="/register" className="text-periwinkle-600 hover:underline">
            create an account
          </Link>{" "}
          to get started.
        </p>
      )}
    </section>
  );
}

export default HomePage;
