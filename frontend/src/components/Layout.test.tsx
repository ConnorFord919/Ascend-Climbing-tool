import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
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
