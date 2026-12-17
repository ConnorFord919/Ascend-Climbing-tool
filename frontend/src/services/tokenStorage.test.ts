import { describe, expect, it } from "vitest";
import { clearStoredToken, getStoredToken, setStoredToken } from "./tokenStorage";

describe("tokenStorage", () => {
  it("returns null when no token is stored", () => {
    expect(getStoredToken()).toBeNull();
  });

  it("stores, reads back and clears the token", () => {
    setStoredToken("abc.def.ghi");
    expect(getStoredToken()).toBe("abc.def.ghi");

    clearStoredToken();
    expect(getStoredToken()).toBeNull();
  });
});
