import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { waitForSaves } from "../../hooks/useAutosave";
import { pickPhotos } from "../../test/photo";
import AddPhotoButton from "./AddPhotoButton";

vi.mock("../../utils/compressPhoto", () => ({ compressPhoto: async (file: File) => file }));

it("uploads every photo, and retries a failed one with the same upload id", async () => {
  const onUpload = vi
    .fn<(photo: Blob, uploadId: string) => Promise<string>>()
    .mockResolvedValue("stored")
    .mockRejectedValueOnce(new Error("Offline."));
  render(<AddPhotoButton className="" uploadsKey="retry" upload={onUpload} onAdded={() => {}} />);

  pickPhotos(screen.getByLabelText("Choose photos"), "a.jpg", "b.jpg");
  expect(screen.getByRole("status")).toHaveTextContent("Uploading photo 1 of 2…");
  expect(await screen.findByRole("alert")).toHaveTextContent("a.jpg wasn't added: Offline.");
  await waitFor(() => expect(screen.getByRole("button", { name: "+ Photo" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));

  await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(3));
  const [first, second, retry] = onUpload.mock.calls;
  expect(retry).toEqual(first);
  expect(second[1]).not.toBe(first[1]);
  expect(first[1]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("uploads only as many photos as there is room for, and says so", async () => {
  const upload = vi.fn<(photo: Blob, uploadId: string) => Promise<string>>().mockResolvedValue("stored");
  const onAdded = vi.fn();
  render(<AddPhotoButton className="" uploadsKey="room" upload={upload} onAdded={onAdded} room={1} />);

  pickPhotos(screen.getByLabelText("Choose photos"), "a.jpg", "b.jpg");

  expect(screen.getByRole("alert")).toHaveTextContent("Not all the photos you chose fit");
  await waitFor(() => expect(screen.getByRole("button", { name: "+ Photo" })).toBeEnabled());
  expect(onAdded).toHaveBeenCalledOnce();
  expect(upload).toHaveBeenCalledOnce();
});

it("carries on after leaving the page, and shows the outcome on coming back", async () => {
  let finishFirst = (_stored: string) => {};
  const upload = vi
    .fn<(photo: Blob, uploadId: string) => Promise<string>>()
    .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
    .mockRejectedValueOnce(new Error("Offline."));
  const button = (onAdded: (stored: string) => void) => (
    <AddPhotoButton className="" uploadsKey="leave" upload={upload} onAdded={onAdded} />
  );
  const oldPage = vi.fn();
  const { unmount } = render(button(oldPage));
  pickPhotos(screen.getByLabelText("Choose photos"), "a.jpg", "b.jpg");
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));

  unmount();
  let hasWaited = false;
  void waitForSaves().then(() => (hasWaited = true));
  await Promise.resolve();
  expect(hasWaited).toBe(false); // pages load their data only once the photo is in
  finishFirst("a");
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(hasWaited).toBe(true));

  const newPage = vi.fn();
  render(button(newPage));
  expect(await screen.findByRole("alert")).toHaveTextContent("b.jpg wasn't added: Offline.");
  expect(newPage.mock.calls).toEqual([["a"]]);
  expect(oldPage).not.toHaveBeenCalled();
});
