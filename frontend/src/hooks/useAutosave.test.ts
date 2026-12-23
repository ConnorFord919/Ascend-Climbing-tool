import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTOSAVE_DELAY_MS } from "../config";
import { getDraft, setDraft } from "../services/draftStorage";
import { useAutosave, waitForSaves } from "./useAutosave";

const note = (text: string) => ({ text });
const wait = (ms = AUTOSAVE_DELAY_MS) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("useAutosave", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("saves only the latest value once typing stops", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave({ key: "note", saved: note(""), save }));

    act(() => result.current.schedule(note("a")));
    act(() => result.current.schedule(note("ab")));
    expect(save).not.toHaveBeenCalled();
    await wait();

    expect(save.mock.calls).toEqual([[note("ab")]]);
    expect(result.current.status).toBe("saved");
  });

  it("never overlaps saves", async () => {
    let finishFirst = () => {};
    const save = vi
      .fn()
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finishFirst = resolve)))
      .mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave({ key: "note", saved: note(""), save }));

    act(() => result.current.schedule(note("first")));
    await wait();
    act(() => result.current.schedule(note("second")));
    await wait();
    expect(save).toHaveBeenCalledTimes(1);

    finishFirst();
    await wait(0);
    expect(save.mock.calls).toEqual([[note("first")], [note("second")]]);
  });

  it("keeps a value that failed to save, for a retry", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("Offline.")).mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave({ key: "note", saved: note(""), save }));

    act(() => result.current.schedule(note("a")));
    await wait();
    expect(result.current).toMatchObject({ status: "error", error: "Offline." });

    await act(() => result.current.flush());
    expect(save.mock.calls).toEqual([[note("a")], [note("a")]]);
    expect(result.current.status).toBe("saved");
  });

  it("saves straight away when the editor goes away", () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result, unmount } = renderHook(() => useAutosave({ key: "note", saved: note(""), save }));

    act(() => result.current.schedule(note("a")));
    unmount();

    expect(save).toHaveBeenCalledWith(note("a"));
  });

  it("keeps a draft until the save succeeds, even after the editor goes away", async () => {
    const save = vi.fn().mockRejectedValue(new Error("Signed out."));
    const { result, unmount } = renderHook(() => useAutosave({ key: "note", saved: note(""), save }));

    act(() => result.current.schedule(note("a")));
    unmount();
    await waitForSaves();
    expect(getDraft("note")).toEqual({ base: note(""), value: note("a") });

    // Opened again, now that saving works.
    save.mockResolvedValue(undefined);
    renderHook(() => useAutosave({ key: "note", saved: note(""), save }));
    await wait();
    expect(save).toHaveBeenLastCalledWith(note("a"));
    expect(getDraft("note")).toBeNull();
  });

  it("does nothing on mount without a draft of its own", async () => {
    setDraft("another", { base: note(""), value: note("x") });
    const save = vi.fn();
    renderHook(() => useAutosave({ key: "note", saved: note(""), save }));

    await wait();
    expect(save).not.toHaveBeenCalled();
  });

  it("restores a draft only if the record hasn't changed since", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const start = (serverText: string, merge?: () => { text: string }) => {
      setDraft("note", { base: note("old"), value: note("draft") });
      return renderHook(() => useAutosave({ key: "note", saved: note(serverText), save, merge })).result.current.initial;
    };

    expect(start("old")).toEqual(note("draft"));
    expect(start("draft")).toEqual(note("draft")); // the save did arrive after all
    expect(start("newer")).toEqual(note("newer"));
    expect(getDraft("note")).toBeNull();
    expect(start("newer", () => note("both"))).toEqual(note("both"));

    await wait();
    expect(save.mock.calls).toEqual([[note("draft")], [note("both")]]);
  });

  it("lets others wait for a save that outlives its editor", async () => {
    let finish = () => {};
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { result, unmount } = renderHook(() => useAutosave({ key: "note", saved: note(""), save }));
    act(() => result.current.schedule(note("a")));
    unmount();

    const done = vi.fn();
    const waiting = waitForSaves().then(done);
    await wait(0);
    expect(done).not.toHaveBeenCalled();
    finish();
    await waiting;
    expect(done).toHaveBeenCalled();
  });
});
