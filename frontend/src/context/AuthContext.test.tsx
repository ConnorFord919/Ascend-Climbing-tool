import type { AxiosAdapter } from "axios";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as accountService from "../services/accountService";
import { apiClient } from "../services/apiClient";
import { ApiError } from "../services/apiError";
import * as authService from "../services/authService";
import { testAccount } from "../test/account";
import { httpError } from "../test/httpError";
import { AuthProvider, useAuth } from "./AuthContext";

vi.mock("../services/accountService");
vi.mock("../services/authService");

const alice = { id: 1, username: "alice" };
const signedOut = new ApiError("Unauthorized", 401);

// Minimal consumer that exposes the context's state and actions to the test.
function Probe() {
  const auth = useAuth();
  return (
    <>
      <p data-testid="user">{auth.user?.username ?? "none"}</p>
      <p data-testid="loading">{String(auth.isLoading)}</p>
      <p data-testid="loadError">{auth.loadError ?? "none"}</p>
      <p data-testid="expired">{String(auth.isSessionExpired)}</p>
      <button onClick={auth.retryLoad}>retry</button>
      <button
        onClick={() => void auth.register({ username: "alice", email: "alice@example.com", password: "password123" })}
      >
        register
      </button>
      <button onClick={() => void auth.login({ login: "alice", password: "password123" })}>login</button>
      <button onClick={() => auth.logout().catch(() => {})}>logout</button>
      <button onClick={() => auth.logoutEverywhere().catch(() => {})}>logoutEverywhere</button>
      <button onClick={() => auth.updateUser({ id: 1, username: "alicia" })}>rename</button>
    </>
  );
}

const expectShown = (id: string, text: string) => expect(screen.getByTestId(id)).toHaveTextContent(text);
const click = (name: string) => act(async () => fireEvent.click(screen.getByText(name)));

function renderProvider() {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

async function renderLoaded() {
  renderProvider();
  await waitFor(() => expectShown("loading", "false"));
}

// Some other API call is answered with 401.
async function receive401() {
  const adapter: AxiosAdapter = async (config) => {
    const error = httpError(401, null);
    error.config = config;
    throw error;
  };
  await act(async () => {
    await apiClient.get("/climbs", { adapter }).catch(() => {});
  });
}

describe("AuthContext", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(accountService.getAccount).mockRejectedValue(signedOut);
    vi.mocked(authService.login).mockResolvedValue(alice);
    vi.mocked(authService.register).mockResolvedValue(alice);
  });

  it("restores the user on load when /me knows them", async () => {
    vi.mocked(accountService.getAccount).mockResolvedValue(testAccount());

    await renderLoaded();

    expectShown("user", "alice");
  });

  it("is simply signed out on load when /me answers 401", async () => {
    await renderLoaded();

    expectShown("user", "none");
    expectShown("loadError", "none");
    expectShown("expired", "false");
  });

  it("reports any other failure on load, and can retry", async () => {
    vi.mocked(accountService.getAccount).mockRejectedValue(new ApiError("Could not reach the server."));
    await renderLoaded();
    expectShown("loadError", "Could not reach the server.");

    let answer!: (account: ReturnType<typeof testAccount>) => void;
    vi.mocked(accountService.getAccount).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await click("retry");
    expectShown("loading", "true");
    expectShown("loadError", "Could not reach the server."); // until there is an answer

    await act(async () => answer(testAccount()));
    expectShown("user", "alice");
    expectShown("loading", "false");
    expectShown("loadError", "none");
  });

  it.each(["login", "register"])("%s signs the user in", async (action) => {
    await renderLoaded();

    await click(action);

    expectShown("user", "alice");
  });

  it("ignores the check made on load if it finishes after a login", async () => {
    let answer!: (error: Error) => void;
    vi.mocked(accountService.getAccount).mockReturnValue(new Promise((_, reject) => (answer = reject)));
    renderProvider();
    await click("login");

    await act(async () => answer(signedOut));

    expectShown("user", "alice");
  });

  it("stops loading at once when the user logs in during a retry", async () => {
    vi.mocked(accountService.getAccount).mockRejectedValue(new ApiError("Could not reach the server."));
    await renderLoaded();
    let answer!: (error: Error) => void;
    vi.mocked(accountService.getAccount).mockReturnValue(new Promise((_, reject) => (answer = reject)));
    await click("retry");
    expectShown("loading", "true");

    await click("login");
    expectShown("loading", "false");
    expectShown("user", "alice");

    await act(async () => answer(signedOut));
    expectShown("loading", "false");
    expectShown("user", "alice");
  });

  it("signs out as expired when a call gets a 401 and /me confirms it", async () => {
    await renderLoaded();
    await click("login");

    await receive401();
    expectShown("user", "none");
    expectShown("expired", "true");

    await click("login");
    expectShown("expired", "false");
  });

  it("stays signed in when a call gets a 401 but /me doesn't", async () => {
    await renderLoaded();
    await click("login");

    vi.mocked(accountService.getAccount).mockRejectedValue(new ApiError("Server error", 500));
    await receive401();
    expectShown("user", "alice");
    expectShown("loadError", "none");

    vi.mocked(accountService.getAccount).mockResolvedValue(testAccount());
    await receive401();
    expectShown("user", "alice");
  });

  it.each([
    ["logout", () => vi.mocked(authService.logout)],
    ["logoutEverywhere", () => vi.mocked(accountService.logoutEverywhere)],
  ])("%s signs out only once the server has done it", async (action, request) => {
    await renderLoaded();
    await click("login");

    request().mockRejectedValueOnce(new ApiError("Could not reach the server."));
    await click(action);
    expectShown("user", "alice");

    await click(action);
    expectShown("user", "none");
    expectShown("expired", "false");
  });

  it("updateUser changes the signed-in user, but never signs anyone in", async () => {
    await renderLoaded();

    await click("rename");
    expectShown("user", "none");

    await click("login");
    await click("rename");
    expectShown("user", "alicia");
  });
});
