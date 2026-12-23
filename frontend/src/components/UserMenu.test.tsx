import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserMenu from "./UserMenu";

const onLogout = vi.fn();
const button = () => screen.getByRole("button", { name: "alice" });
const isOpen = () => screen.queryByRole("link", { name: "Account" }) !== null;

describe("UserMenu", () => {
  beforeEach(() => {
    onLogout.mockClear();
    render(
      <MemoryRouter>
        <UserMenu username="alice" onLogout={onLogout} />
        <p>outside</p>
      </MemoryRouter>,
    );
  });

  it("opens from the username and links to each settings section", () => {
    expect(isOpen()).toBe(false);

    fireEvent.click(button());

    expect(button()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Account", "/settings/account"],
      ["Profile", "/settings/profile"],
      ["Preferences", "/settings/preferences"],
      ["My locations", "/settings/locations"],
    ]);
  });

  it("closes after choosing a section", () => {
    fireEvent.click(button());
    fireEvent.click(screen.getByRole("link", { name: "Profile" }));
    expect(isOpen()).toBe(false);
  });

  it("closes on an outside click, and on Escape with focus back on the button", () => {
    fireEvent.click(button());
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(isOpen()).toBe(false);

    fireEvent.click(button());
    fireEvent.keyDown(screen.getByRole("link", { name: "Account" }), { key: "Escape" });
    expect(isOpen()).toBe(false);
    expect(button()).toHaveFocus();
  });

  it("logs out", () => {
    fireEvent.click(button());
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledOnce();
  });
});
