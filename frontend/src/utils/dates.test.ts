import { describe, expect, it } from "vitest";
import { formatDate, formatShortDate, todayLocal } from "./dates";

describe("dates", () => {
  it("uses the local calendar date at both ends of the day", () => {
    expect(todayLocal(new Date(2026, 0, 5, 0, 1))).toBe("2026-01-05");
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("formats a date without shifting the day", () => {
    expect(formatDate("2026-01-05")).toMatch(/\b5\b/);
    expect(formatDate("2026-01-05")).toMatch(/2026/);
  });

  it("leaves the year out of a short date only when it is this year", () => {
    const now = new Date(2026, 11, 30);
    expect(formatShortDate("2026-12-26", now)).toMatch(/\b26\b/);
    expect(formatShortDate("2026-12-26", now)).not.toMatch(/2026/);
    expect(formatShortDate("2025-12-26", now)).toMatch(/2025/);
  });
});
