import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Conditions } from "../../types/session";
import SessionConditions from "./SessionConditions";

const NONE: Conditions = { temperature: null, humidity: null, friction: null };

const onChange = vi.fn();

function Editor({ initial }: { initial: Conditions }) {
  const [conditions, setConditions] = useState(initial);
  return (
    <SessionConditions
      conditions={conditions}
      onChange={(changed) => {
        onChange(changed);
        setConditions(changed);
      }}
    />
  );
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const tag = (category: string, name: string) =>
  within(screen.getByRole("group", { name: category })).getByRole("button", { name });
const listed = (list: string) =>
  within(screen.getByRole("list", { name: list }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("SessionConditions", () => {
  beforeEach(() => void vi.clearAllMocks());

  it("adds the chosen tags, with only one from each category", () => {
    render(<Editor initial={NONE} />);
    click("+ Add conditions");
    expect(screen.getByRole("button", { name: "Add conditions" })).toBeDisabled();

    fireEvent.click(tag("Temperature", "Cold"));
    fireEvent.click(tag("Temperature", "Moderate")); // replaces Cold
    fireEvent.click(tag("Humidity", "Moderate"));
    fireEvent.click(tag("Friction", "Good"));
    expect(tag("Temperature", "Cold")).toHaveAttribute("aria-pressed", "false");
    expect(tag("Temperature", "Moderate")).toHaveAttribute("aria-pressed", "true");
    expect(listed("Added tags")).toEqual(["Moderate temperature", "Moderate humidity", "Good friction"]);
    expect(onChange).not.toHaveBeenCalled();

    click("Add conditions");

    expect(onChange.mock.calls).toEqual([[{ temperature: "moderate", humidity: "moderate", friction: "good" }]]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listed("Session conditions")).toEqual(["Moderate temperature", "Moderate humidity", "Good friction"]);
  });

  it("changes nothing when cancelled", () => {
    render(<Editor initial={{ ...NONE, temperature: "hot" }} />);

    click("Edit conditions");
    fireEvent.click(tag("Temperature", "Cold"));
    click("Cancel");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    expect(listed("Session conditions")).toEqual(["Hot"]);
  });

  it("can remove every tag", () => {
    render(<Editor initial={{ ...NONE, humidity: "dry" }} />);

    click("Edit conditions");
    fireEvent.click(tag("Humidity", "Dry"));
    click("Update conditions");

    expect(onChange).toHaveBeenLastCalledWith(NONE);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add conditions" })).toBeInTheDocument();
  });
});
