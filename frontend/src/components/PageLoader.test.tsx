import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LOADER_DELAY_MS } from "../config";
import PageLoader from "./PageLoader";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("stays empty for a fast load, then shows and announces what is loading", () => {
  render(
    <PageLoader label="Loading your sessions…">
      <p>skeleton</p>
    </PageLoader>,
  );

  act(() => void vi.advanceTimersByTime(LOADER_DELAY_MS - 1));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();

  act(() => void vi.advanceTimersByTime(1));
  expect(screen.getByRole("status")).toHaveTextContent("Loading your sessions…");
  expect(screen.getByText("skeleton")).toBeInTheDocument();
});
