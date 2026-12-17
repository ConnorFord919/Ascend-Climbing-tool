import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as authService from "../services/authService";
import { getStoredToken, setStoredToken } from "../services/tokenStorage";
import { AuthProvider, useAuth } from "./AuthContext";

vi.mock("../services/authService");

// Minimal consumer that exposes the context's state and actions to the test.
function Probe() {
  const { user, token, isLoading, login, logout } = useAuth();
  return (
    <>
      <p data-testid="user">{user?.username ?? "none"}</p>
      <p data-testid="token">{token ?? "none"}</p>
      <p data-testid="loading">{String(isLoading)}</p>
      <button onClick={() => login({ username: "alice", password: "password123" })}>login</button>
      <button onClick={logout}>logout</button>
    </>
  );
}

function renderProvider() {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

async function logIn() {
  vi.mocked(authService.login).mockResolvedValue({ id: 1, username: "alice", token: "jwt" });
  fireEvent.click(screen.getByText("login"));
  await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("alice"));
}

describe("AuthContext", () => {
  it("login stores the token and sets the user", async () => {
    renderProvider();

    await logIn();

    expect(screen.getByTestId("token")).toHaveTextContent("jwt");
    expect(getStoredToken()).toBe("jwt");
  });

  it("logout clears the user and the stored token", async () => {
    renderProvider();
    await logIn();

    fireEvent.click(screen.getByText("logout"));

    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(getStoredToken()).toBeNull();
  });

  it("restores the user on load when the stored token is accepted by /me", async () => {
    setStoredToken("stored-jwt");
    vi.mocked(authService.getCurrentUser).mockResolvedValue({ id: 1, username: "alice" });

    renderProvider();

    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("alice"));
    expect(screen.getByTestId("token")).toHaveTextContent("stored-jwt");
  });

  it("purges the stored token on load when /me rejects it", async () => {
    setStoredToken("expired-jwt");
    vi.mocked(authService.getCurrentUser).mockRejectedValue(new Error("Unauthorized"));

    renderProvider();

    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(getStoredToken()).toBeNull();
  });
});
