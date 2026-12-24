import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useAuth, type AuthContextValue } from "../context/AuthContext";
import { authValue } from "../test/authValue";
import ProtectedRoute from "./ProtectedRoute";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

function renderAt(auth: Partial<AuthContextValue>) {
  vi.mocked(useAuth).mockReturnValue(authValue(auth));
  render(
    <MemoryRouter initialEntries={["/secret"]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/secret" element={<p>secret page</p>} />
        </Route>
        <Route path="/login" element={<p>login page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("shows the page when signed in", () => {
    renderAt({ isAuthenticated: true });
    expect(screen.getByText("secret page")).toBeInTheDocument();
  });

  it("redirects to login when signed out", () => {
    renderAt({});
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it.each([
    ["the session is being checked", { isLoading: true }],
    ["that check failed", { loadError: "Could not reach the server." }],
  ])("shows neither page while %s", (_, auth) => {
    renderAt(auth);
    expect(screen.queryByText("secret page")).not.toBeInTheDocument();
    expect(screen.queryByText("login page")).not.toBeInTheDocument();
  });
});
