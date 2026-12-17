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

  it("uses the ProblemDetails detail when present", () => {
    const error = httpError(401, { detail: "Invalid username or password." });

    expect(toError(error, "fallback").message).toBe("Invalid username or password.");
  });

  it("reports an unreachable server when there is no response", () => {
    const error = new AxiosError("Network Error", "ERR_NETWORK");

    expect(toError(error, "fallback").message).toBe("Could not reach the server. Is the API running?");
  });

  it("falls back for errors that did not come from Axios", () => {
    expect(toError(new Error("boom"), "fallback").message).toBe("fallback");
  });
});
