import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useAuth } from "../context/AuthContext";
import { authValue } from "../test/authValue";
import LoginPage from "./LoginPage";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

describe("LoginPage", () => {
  it("shows the server's error message when login fails", async () => {
    const login = vi.fn().mockRejectedValue(new Error("Invalid username or password."));
    vi.mocked(useAuth).mockReturnValue(authValue({ login }));
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Username or email"), { target: { value: "alice" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid username or password.");
    expect(login).toHaveBeenCalledWith({ login: "alice", password: "wrong-password" });
  });
});
