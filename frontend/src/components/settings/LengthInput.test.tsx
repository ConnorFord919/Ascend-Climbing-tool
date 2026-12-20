import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import LengthInput from "./LengthInput";

const LIMITS = { min: 50, max: 300 };

function Imperial({ initial }: { initial: number | null }) {
  const [value, setValue] = useState(initial);
  return <LengthInput label="Wingspan" limits={LIMITS} unitSystem="imperial" value={value} onChange={setValue} />;
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("LengthInput in feet and inches", () => {
  it.each([LIMITS.min, LIMITS.max])("accepts a stored %i cm, and the same length retyped", (cm) => {
    render(<Imperial initial={cm} />);
    const inches = screen.getByLabelText<HTMLInputElement>("Wingspan (in)");
    const shown = inches.value;
    expect(screen.getByLabelText("Wingspan (ft)")).toBeValid();

    type("Wingspan (in)", "");
    type("Wingspan (in)", shown);

    expect(screen.getByLabelText("Wingspan (ft)")).toBeValid();
  });

  it("rejects a total outside the limits, and recovers when corrected", () => {
    render(<Imperial initial={null} />);

    type("Wingspan (ft)", "9");
    type("Wingspan (in)", "11");
    expect(screen.getByLabelText("Wingspan (ft)")).toBeInvalid();

    type("Wingspan (ft)", "5");
    expect(screen.getByLabelText("Wingspan (ft)")).toBeValid();
  });
});
