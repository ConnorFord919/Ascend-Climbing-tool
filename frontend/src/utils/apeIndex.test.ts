import { describe, expect, it } from "vitest";
import { formatApeIndex } from "./apeIndex";

describe("formatApeIndex", () => {
  it("shows the signed difference in cm, without floating point noise", () => {
    expect(formatApeIndex(170, 175, "metric")).toBe("+5 cm");
    expect(formatApeIndex(170.1, 170.4, "metric")).toBe("+0.3 cm");
    expect(formatApeIndex(180, 177.5, "metric")).toBe("-2.5 cm");
    expect(formatApeIndex(170, 170, "metric")).toBe("0 cm");
  });

  it("uses the whole inches shown for height and wingspan in imperial", () => {
    expect(formatApeIndex(170, 175, "imperial")).toBe("+2 in"); // 5 ft 7 in and 5 ft 9 in
    expect(formatApeIndex(175, 170, "imperial")).toBe("-2 in");
  });
});
