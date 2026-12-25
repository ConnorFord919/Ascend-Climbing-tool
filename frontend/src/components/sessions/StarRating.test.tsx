import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import StarRating from "./StarRating";

const onChange = vi.fn();

function Rating({ initial }: { initial: number | null }) {
  const [value, setValue] = useState(initial);
  return (
    <StarRating
      label="Rating"
      value={value}
      onChange={(rating) => {
        onChange(rating);
        setValue(rating);
      }}
    />
  );
}

const star = (name: string) => screen.getByRole("radio", { name });
const litStars = () => document.querySelectorAll('svg[data-lit="true"]').length;

describe("StarRating", () => {
  it("lights up to the star under the mouse, then up to the one clicked", () => {
    render(<Rating initial={null} />);
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(litStars()).toBe(0);

    fireEvent.mouseEnter(star("4 stars").closest("label")!);
    expect(litStars()).toBe(4);
    fireEvent.mouseLeave(screen.getByRole("radiogroup"));
    expect(litStars()).toBe(0);
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(star("3 stars"));
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(litStars()).toBe(3);
  });

  it("changes a saved rating, and clears it when the chosen star is clicked again", () => {
    render(<Rating initial={5} />);
    expect(litStars()).toBe(5);

    fireEvent.click(star("2 stars"));
    expect(onChange).toHaveBeenLastCalledWith(2);

    fireEvent.click(star("2 stars"));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(litStars()).toBe(0);

    fireEvent.click(star("2 stars"));
    expect(onChange).toHaveBeenLastCalledWith(2);
    expect(litStars()).toBe(2);
  });

  it.each(["Delete", "Backspace"])("clears the rating with the %s key", (key) => {
    render(<Rating initial={3} />);

    fireEvent.keyDown(star("3 stars"), { key });

    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(litStars()).toBe(0);
  });
});
