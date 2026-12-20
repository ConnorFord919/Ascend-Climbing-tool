import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import Toggle from "./Toggle";

function Harness() {
  const [checked, setChecked] = useState(false);
  return <Toggle label="Public profile" checked={checked} onChange={setChecked} />;
}

describe("Toggle", () => {
  it("is a labelled switch that turns on and off, by itself or through its label", () => {
    render(<Harness />);
    const toggle = screen.getByRole("switch", { name: "Public profile" });
    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);
    expect(toggle).toBeChecked();

    fireEvent.click(screen.getByText("Public profile"));
    expect(toggle).not.toBeChecked();
  });
});
