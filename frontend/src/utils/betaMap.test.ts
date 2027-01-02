import { describe, expect, it } from "vitest";
import { testNode } from "../test/betaMap";
import { clampView, fitPhoto, insertNode, linesOn, toPhoto, toScreen, zoomAt } from "./betaMap";

const container = { width: 400, height: 400 };

describe("betaMap", () => {
  it("joins only neighbours on the same photo, and inserts between the two it joined", () => {
    // d isn't joined to b, because c, on the other photo, comes between them.
    const nodes = [testNode("a"), testNode("b"), testNode("c", { photoId: 2 }), testNode("d"), testNode("e")];

    const lines = linesOn(nodes, 1);

    expect(lines.map(({ from, to }) => from.id + to.id)).toEqual(["ab", "de"]);
    expect(linesOn(nodes, 2)).toEqual([]);
    const inserted = insertNode(nodes, testNode("new"), lines[1].insertAt);
    expect(inserted.map(({ id }) => id)).toEqual(["a", "b", "c", "d", "new", "e"]);
  });

  it("fits the whole photo, centred, and never lets it leave the container when zoomed", () => {
    const fitted = fitPhoto({ width: 2000, height: 1000 }, container);
    expect(fitted).toEqual({ width: 400, height: 200 });
    expect(clampView({ x: 50, y: -30, zoom: 1 }, fitted, container)).toEqual({ x: 0, y: 100, zoom: 1 });

    // Four times the size: 1600 by 800.
    expect(clampView({ x: 50, y: 50, zoom: 4 }, fitted, container)).toEqual({ x: 0, y: 0, zoom: 4 });
    expect(clampView({ x: -9999, y: -9999, zoom: 4 }, fitted, container)).toEqual({ x: -1200, y: -400, zoom: 4 });
  });

  it("keeps the place under the finger while zooming, and converts to the screen and back", () => {
    const fitted = { width: 400, height: 200 };
    const before = { x: 0, y: 100, zoom: 1 };
    const finger = { x: 100, y: 150 };
    const place = toPhoto(finger, before, fitted);
    expect(place).toEqual({ x: 0.25, y: 0.25 });

    const after = zoomAt(before, finger, 3);

    expect(after.zoom).toBe(3);
    const onScreen = toScreen(place, after, fitted);
    expect(onScreen.x).toBeCloseTo(100);
    expect(onScreen.y).toBeCloseTo(150);
  });
});
