import { fireEvent } from "@testing-library/react";
import type { Photo } from "../types/photo";

// A stored photo for tests; override what matters.
export function testPhoto(overrides: Partial<Photo> = {}): Photo {
  const id = overrides.id ?? 1;
  return {
    id,
    url: `/api/media-files/${id}.webp?signature=x`,
    thumbnailUrl: `/api/media-files/${id}-thumb.webp?signature=x`,
    width: 400,
    height: 300,
    ...overrides,
  };
}

// Chooses files with the given names in a file input.
export function pickPhotos(input: HTMLElement, ...names: string[]) {
  const files = names.map((name) => new File(["x"], name, { type: "image/jpeg" }));
  fireEvent.change(input, { target: { files } });
}
