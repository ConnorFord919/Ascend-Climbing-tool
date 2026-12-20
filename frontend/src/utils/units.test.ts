import { describe, expect, it } from "vitest";
import { cmToFeetInches, feetInchesToCm } from "./units";

describe("units", () => {
  it("converts lengths, carrying 12 inches into the next foot", () => {
    expect(cmToFeetInches(170)).toEqual({ feet: 5, inches: 7 });
    expect(cmToFeetInches(182.8)).toEqual({ feet: 6, inches: 0 });
    expect(feetInchesToCm(5, 7)).toBe(170.2);
  });

  it("shows back exactly what was entered in imperial", () => {
    for (let inches = 24; inches <= 118; inches++) {
      const entered = { feet: Math.floor(inches / 12), inches: inches % 12 };
      expect(cmToFeetInches(feetInchesToCm(entered.feet, entered.inches))).toEqual(entered);
    }
  });
});
