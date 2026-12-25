import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SessionTimes from "./SessionTimes";

const onChange = vi.fn();

function Times({ initial }: { initial: { durationMinutes: number | null; startTime: string | null } }) {
  const [times, setTimes] = useState(initial);
  return (
    <SessionTimes
      {...times}
      onChange={(changed) => {
        onChange(changed);
        setTimes(changed);
      }}
    />
  );
}

function renderTimes(durationMinutes: number | null = null, startTime: string | null = null) {
  render(<Times initial={{ durationMinutes, startTime }} />);
}

const field = (label: string) => screen.getByLabelText(label);
// Types in a text box, or drags a node to a minute of the day.
const change = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });
const button = (name: string) => screen.getByRole("button", { name });
const toggle = () => screen.getByRole("switch", { name: "Set specific times" });

describe("SessionTimes", () => {
  beforeEach(() => void vi.clearAllMocks());

  it("shows nothing filled in for a session without times", () => {
    renderTimes();

    expect(field("Hours")).toHaveValue("");
    expect(field("Minutes")).toHaveValue("");
    expect(toggle()).not.toBeChecked();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.queryByRole("paragraph")).not.toBeInTheDocument(); // no summary or error
  });

  it("saves a length on its own", () => {
    renderTimes();

    change("Hours", "3");

    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 180, startTime: null });
    expect(screen.getByText("3h")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });

  it("keeps the start and moves the end when a length is typed, even past midnight", () => {
    renderTimes(180, "12:00");
    expect(screen.getByText("3h · 12:00PM - 3:00PM")).toBeInTheDocument();

    change("Hours", "13");

    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 780, startTime: "12:00" });
    expect(field("End time")).toHaveValue("60");
    expect(screen.getByText("13h · 12:00PM - 1:00AM (next day)")).toBeInTheDocument();
  });

  it("changes the length when either node is dragged, leaving the other in place", () => {
    renderTimes(180, "12:00");

    change("Start time", "660");
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 240, startTime: "11:00" });
    expect(field("End time")).toHaveValue("900");

    change("End time", "750");
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 90, startTime: "11:00" });
    expect(field("Hours")).toHaveValue("1");
    expect(field("Minutes")).toHaveValue("30");
  });

  it("moves a node with the keyboard", () => {
    renderTimes(180, "12:00");

    fireEvent.keyDown(field("End time"), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 185, startTime: "12:00" });

    fireEvent.keyDown(field("Start time"), { key: "PageDown" });
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 245, startTime: "11:00" });
  });

  it("changes the length with the buttons, within its limits", () => {
    renderTimes(60, "12:00");
    expect(button("-1 hour")).toBeDisabled();

    fireEvent.click(button("-30 minutes"));
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 30, startTime: "12:00" });
    expect(button("-30 minutes")).toBeDisabled();

    change("Hours", "23");
    expect(button("+1 hour")).toBeDisabled(); // 23 h 30 min
    fireEvent.click(button("+30 minutes"));
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 1440, startTime: "12:00" });
    expect(button("+30 minutes")).toBeDisabled();
  });

  it("drops the times but keeps the length when switched off, and restores the start", () => {
    renderTimes(90, "18:15");

    fireEvent.click(toggle());
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 90, startTime: null });
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();

    fireEvent.click(toggle());
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 90, startTime: "18:15" });
  });

  it("clears everything when switched off while the length is blank", () => {
    renderTimes(120, "18:15");

    change("Hours", "");
    fireEvent.blur(field("Hours"), { relatedTarget: toggle() });
    expect(toggle()).toBeChecked(); // or the click would switch it back on
    fireEvent.click(toggle());

    expect(onChange.mock.calls).toEqual([[{ durationMinutes: null, startTime: null }]]);
    expect(toggle()).not.toBeChecked();
  });

  it("starts from two hours at midday when switched on with no length", () => {
    renderTimes();

    fireEvent.click(toggle());

    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: 120, startTime: "12:00" });
    expect(field("Hours")).toHaveValue("2");
  });

  it.each(["25", "x", "1.5"])("doesn't save a length of %s hours", (hours) => {
    renderTimes();

    change("Hours", hours);
    fireEvent.blur(field("Hours"));

    expect(screen.getByRole("alert")).toHaveTextContent("Length must be");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("clears the times when the length is left blank, but not while it's being retyped", () => {
    renderTimes(120, "12:00");

    change("Hours", ""); // the minutes still say 0
    fireEvent.blur(field("Hours"), { relatedTarget: field("Minutes") });
    expect(onChange).not.toHaveBeenCalled();
    expect(toggle()).toBeChecked();

    fireEvent.blur(field("Minutes"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith({ durationMinutes: null, startTime: null });
    expect(field("Minutes")).toHaveValue("");
    expect(toggle()).not.toBeChecked();
  });
});
