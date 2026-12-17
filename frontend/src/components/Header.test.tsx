import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useAuth } from "../context/AuthContext";
import { authValue } from "../test/authValue";
import Header from "./Header";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

function renderHeader() {
  render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>,
  );
}

describe("Header", () => {
  it("shows log in and register links when signed out", () => {
    vi.mocked(useAuth).mockReturnValue(authValue());

    renderHeader();

    expect(screen.getByText("Not signed in")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register");
  });

  it("shows the username and a working log out button when signed in", () => {
    const logout = vi.fn();
    vi.mocked(useAuth).mockReturnValue(
      authValue({ user: { id: 1, username: "alice" }, isAuthenticated: true, logout }),
    );

    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    expect(logout).toHaveBeenCalledOnce();
  });
});
