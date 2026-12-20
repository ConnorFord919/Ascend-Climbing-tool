import { describe, expect, it } from "vitest";
import { boulderGradeOptions, sportGradeOptions } from "./grades";

describe("grade options", () => {
  it("labels canonical grades in the preferred system", () => {
    expect(sportGradeOptions("french", null)).toContainEqual({ value: "5.11d", label: "7a" });
    expect(sportGradeOptions("ewbank", null)).toContainEqual({ value: "5.11d", label: "24" });
    expect(boulderGradeOptions("vScale", null)).toContainEqual({ value: "7A", label: "V6" });
  });

  it("lists a label once, standing for the easier grade unless the harder one is stored", () => {
    const v3 = (stored: string | null) => boulderGradeOptions("vScale", stored).filter((o) => o.label === "V3");

    expect(v3(null)).toEqual([{ value: "6A", label: "V3" }]);
    expect(v3("6A+")).toEqual([{ value: "6A+", label: "V3" }]);
  });
});
