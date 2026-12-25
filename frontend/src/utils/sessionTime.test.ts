import { describe, expect, it } from "vitest";
import { endTime, formatDuration, formatTimeRange, moveNode, parseDuration } from "./sessionTime";

describe("sessionTime", () => {
  it.each([
    ["12:00", 150, "14:30", false],
    ["22:30", 89, "23:59", false],
    ["22:30", 90, "00:00", true],
    ["23:00", 120, "01:00", true],
    ["09:05", 1440, "09:05", true],
  ])("ends %s plus %i minutes at %s (next day: %s)", (start, minutes, time, isNextDay) => {
    expect(endTime(start, minutes)).toEqual({ time, isNextDay });
  });

  // The session is 12:00 to 15:00, or 22:00 to 01:00 the next day.
  it.each([
    ["start", 662, "12:00", "11:00", 240], // snaps to 5 minutes
    ["end", 963, "12:00", "12:00", 245],
    ["start", 1200, "12:00", "14:55", 5], // stops at the other node
    ["end", 0, "12:00", "12:00", 5],
    ["end", 1439, "12:00", "12:00", 719], // stops at the end of the day
    ["start", 1380, "22:00", "23:00", 120],
    ["end", 120, "22:00", "22:00", 240],
    ["start", 0, "22:00", "01:00", 1440],
    ["end", 1439, "22:00", "22:00", 1440],
  ] as const)("moves the %s to minute %i of a session from %s", (node, minute, from, start, durationMinutes) => {
    expect(moveNode(node, minute, from, 180)).toEqual({ start, durationMinutes });
  });

  it.each([
    ["2", "30", 150],
    ["2", "", 120],
    ["", "90", 90],
    ["0", "1", 1],
    ["24", "0", 1440],
    ["", " ", null],
    ["", "0", null],
    ["0", "0", null],
    ["24", "1", "invalid"],
    ["1.5", "", "invalid"],
    ["-1", "", "invalid"],
    ["two", "", "invalid"],
  ])("reads %j hours and %j minutes as %s", (hours, minutes, expected) => {
    expect(parseDuration(hours, minutes)).toBe(expected);
  });

  it("formats lengths without empty parts", () => {
    expect([150, 120, 45].map(formatDuration)).toEqual(["2h 30m", "2h", "45m"]);
  });

  it.each([
    ["12:00", 150, "12:00PM - 2:30PM"],
    ["00:15", 60, "12:15AM - 1:15AM"],
    ["22:00", 180, "10:00PM - 1:00AM (next day)"],
    ["09:00", 1440, "9:00AM - 9:00AM (next day)"],
  ])("formats %s for %i minutes as %s", (start, minutes, expected) => {
    expect(formatTimeRange(start, minutes)).toBe(expected);
  });
});
