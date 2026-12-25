import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Button from "./Button";

it("can't be pressed again while loading, and says what it is doing", () => {
  const onClick = vi.fn();
  const button = (isLoading: boolean) => (
    <Button onClick={onClick} isLoading={isLoading} loadingLabel="Saving…">
      Save
    </Button>
  );
  const { rerender } = render(button(false));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onClick).toHaveBeenCalledOnce();

  rerender(button(true));

  const loading = screen.getByRole("button", { name: "Saving…" });
  expect(loading).toBeDisabled();
  expect(loading).toHaveAttribute("aria-busy", "true");
  expect(screen.getByText("Save")).toBeInTheDocument(); // still holds the button's width
  fireEvent.click(loading);
  expect(onClick).toHaveBeenCalledOnce();
});

it("only submits a form when told to", () => {
  const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Button>Open</Button>
      <Button type="submit">Save</Button>
    </form>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onSubmit).toHaveBeenCalledOnce();
});
