import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as accountService from "../services/accountService";
import * as apiClient from "../services/apiClient";
import * as authService from "../services/authService";
import { getStoredToken, setStoredToken } from "../services/tokenStorage";
import { testAccount } from "../test/account";
import { AuthProvider, useAuth } from "./AuthContext";

vi.mock("../services/accountService");
vi.mock("../services/authService");

// Minimal consumer that exposes the context's state and actions to the test.
function Probe() {
  const { user, token, isLoading, isSessionExpired, login, logout, updateUser } = useAuth();
  return (
    <>
      <p data-testid="user">{user?.username ?? "none"}</p>
      <p data-testid="token">{token ?? "none"}</p>
      <p data-testid="loading">{String(isLoading)}</p>
      <p data-testid="expired">{String(isSessionExpired)}</p>
      <button onClick={() => login({ username: "alice", password: "password123" })}>login</button>
      <button onClick={logout}>logout</button>
      <button onClick={() => updateUser({ id: 1, username: "alicia" })}>rename</button>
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

  it("signs out and flags the session as expired when the server rejects the token", async () => {
    const register = vi.spyOn(apiClient, "setSessionExpiredHandler");
    renderProvider();
    await logIn();

    act(() => register.mock.calls[0][0]!());

    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(getStoredToken()).toBeNull();
    expect(screen.getByTestId("expired")).toHaveTextContent("true");

    await logIn();
    expect(screen.getByTestId("expired")).toHaveTextContent("false");
  });

  it("updateUser changes the signed-in user, but never signs anyone in", async () => {
    renderProvider();

    fireEvent.click(screen.getByText("rename"));
    expect(screen.getByTestId("user")).toHaveTextContent("none");

    await logIn();
    fireEvent.click(screen.getByText("rename"));
    expect(screen.getByTestId("user")).toHaveTextContent("alicia");
  });

  it("restores the user on load when the stored token is accepted by /me", async () => {
    setStoredToken("stored-jwt");
    vi.mocked(accountService.getAccount).mockResolvedValue(testAccount());

    renderProvider();

    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("alice"));
    expect(screen.getByTestId("token")).toHaveTextContent("stored-jwt");
  });

  it("purges the stored token on load when /me rejects it", async () => {
    setStoredToken("expired-jwt");
    vi.mocked(accountService.getAccount).mockRejectedValue(new Error("Unauthorized"));

    renderProvider();

    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(getStoredToken()).toBeNull();
  });
});
