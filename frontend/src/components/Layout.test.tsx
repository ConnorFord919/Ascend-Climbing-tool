import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it, vi } from "vitest";
import { useAuth } from "../context/AuthContext";
import { authValue } from "../test/authValue";
import Layout from "./Layout";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

it("offers a retry, not a login, when it isn't known who is signed in", () => {
  const retryLoad = vi.fn();
  vi.mocked(useAuth).mockReturnValue(authValue({ loadError: "Could not reach the server.", retryLoad }));
  render(
    <MemoryRouter>
      <Layout />
    </MemoryRouter>,
  );

  expect(screen.getByRole("alert")).toHaveTextContent("Could not reach the server.");
  expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(retryLoad).toHaveBeenCalledOnce();
});

it("shows only the app loader as the app opens, but keeps the page during a retry", async () => {
  // A new element each time, or React would skip rendering it again.
  const layout = () => (
    <MemoryRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<input aria-label="Username" />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
  vi.mocked(useAuth).mockReturnValue(authValue({ isLoading: true }));
  const { rerender } = render(layout());
  expect(await screen.findByRole("img", { name: "Ascend" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Checking session…");
  expect(screen.queryByRole("banner")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();

  vi.mocked(useAuth).mockReturnValue(authValue({ loadError: "Could not reach the server." }));
  rerender(layout());
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "alice" } });

  vi.mocked(useAuth).mockReturnValue(authValue({ isLoading: true, loadError: "Could not reach the server." }));
  rerender(layout());
  expect(screen.getByLabelText("Username")).toHaveValue("alice");
  expect(screen.getByRole("alert")).toHaveTextContent("Could not reach the server.");
  expect(screen.getByRole("button", { name: "Retrying…" })).toBeDisabled();
});
