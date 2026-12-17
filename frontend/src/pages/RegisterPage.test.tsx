import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useAuth } from "../context/AuthContext";
import * as authService from "../services/authService";
import { authValue } from "../test/authValue";
import LoginPage from "./LoginPage";
import RegisterPage from "./RegisterPage";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../services/authService");

describe("RegisterPage", () => {
  it("redirects to the login page with a success notice after registering", async () => {
    vi.mocked(useAuth).mockReturnValue(authValue());
    vi.mocked(authService.register).mockResolvedValue({ id: 1, username: "alice" });
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/^Username/), { target: { value: "alice" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Register" }));

    expect(await screen.findByText("Account created for alice. Log in below.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Username/)).toHaveValue("alice");
    expect(authService.register).toHaveBeenCalledWith({ username: "alice", password: "password123" });
  });
});
