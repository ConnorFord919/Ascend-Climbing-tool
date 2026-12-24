import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useAuth } from "../context/AuthContext";
import { authValue } from "../test/authValue";
import RegisterPage from "./RegisterPage";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

function submitWith(register: () => Promise<void>) {
  vi.mocked(useAuth).mockReturnValue(authValue({ register }));
  render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<p>home page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText(/^Username/), { target: { value: "alice" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alice@example.com" } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Register" }));
}

describe("RegisterPage", () => {
  it("goes home after registering, which also signs in", async () => {
    const register = vi.fn().mockResolvedValue(undefined);
    submitWith(register);

    expect(await screen.findByText("home page")).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith({
      username: "alice",
      email: "alice@example.com",
      password: "password123",
    });
  });

  it("shows the server's message when registering fails", async () => {
    submitWith(vi.fn().mockRejectedValue(new Error("Email is already in use.")));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email is already in use.");
  });
});
