import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { httpError } from "../test/httpError";
import { toError } from "./apiError";

describe("toError", () => {
  it("joins validation messages and drops duplicates", () => {
    const error = httpError(400, {
      errors: { Username: ["Too short.", "Required."], Password: ["Required."] },
    });

    expect(toError(error, "fallback").message).toBe("Too short. Required.");
  });

  it("uses the ProblemDetails detail when present, and keeps the status", () => {
    const error = toError(httpError(401, { detail: "Incorrect password." }), "fallback");

    expect(error.message).toBe("Incorrect password.");
    expect(error.status).toBe(401);
  });

  it("reports an unreachable server, with no status, when there is no response", () => {
    const error = toError(new AxiosError("Network Error", "ERR_NETWORK"), "fallback");

    expect(error.message).toBe("Could not reach the server. Is the API running?");
    expect(error.status).toBeUndefined();
  });

  it("falls back for errors that did not come from Axios", () => {
    expect(toError(new Error("boom"), "fallback").message).toBe("fallback");
  });
});
