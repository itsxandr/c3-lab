import { describe, expect, it } from "vitest";
import { getKPuzzle, patternFrom, invertAlg, isF2LSolved } from "@/engines/cube-engine";
import { maskForBottom, withBottom } from "@/engines/cube-engine/orientation";
import { puzzles } from "cubing/puzzles";

const ignoredSet = (mask: { orbits: Record<string, { pieces: ({ facelets: unknown[] } | null)[] }> }, orbit: string) =>
  mask.orbits[orbit].pieces.map((p, i) => (p && p.facelets.every((f) => f === "ignored") ? i : -1)).filter((i) => i >= 0);

describe("bottom colour", () => {
  it("x2 leaves every piece orientation at 0 (the mask mapping relies on it)", async () => {
    const p = (await getKPuzzle()).defaultPattern().applyAlg("x2");
    expect(p.patternData.EDGES.orientation.every((o) => o === 0)).toBe(true);
    expect(p.patternData.CORNERS.orientation.every((o) => o === 0)).toBe(true);
  });

  it("yellow bottom is the cubing default: no rotation, mask unchanged", async () => {
    expect(withBottom("R U", "yellow")).toBe("R U");
    const std = await puzzles["3x3x3"].stickeringMask!("F2L");
    expect(ignoredSet(await maskForBottom("F2L", "yellow"), "EDGES")).toEqual(ignoredSet(std, "EDGES"));
  });

  it("white bottom turns the cube over and the F2L mask follows the pieces that are now in the lower layers", async () => {
    expect(withBottom("R U", "white")).toBe("x2 R U");
    const std = await puzzles["3x3x3"].stickeringMask!("F2L");
    expect(ignoredSet(std, "EDGES")).toEqual([0, 1, 2, 3]); // U-layer pieces hidden
    const white = await maskForBottom("F2L", "white");
    // after x2 the hidden (last-layer) pieces are the ones that started in the D layer
    expect(ignoredSet(white, "EDGES")).toEqual([4, 5, 6, 7]);
    expect(ignoredSet(white, "CORNERS")).toEqual([4, 5, 6, 7]);
  });

  it("rotating the view never changes the case: algorithms behave identically on the turned cube", async () => {
    const setup = invertAlg("R U R' U'");
    const a = (await patternFrom(setup)).applyAlg("R U R' U'");
    const b = (await patternFrom(withBottom(setup, "white"))).applyAlg("R U R' U'");
    expect(await isF2LSolved(a)).toBe(true);
    // same structure (solved relative to its own centers) after normalising orientation
    expect(await isF2LSolved(b)).toBe(true);
  });
});

import { lookAtHint, viewerFaces } from "@/engines/cube-engine/orientation";
describe("viewing position", () => {
  it("matches what the 3D cube shows for each bottom colour", async () => {
    expect(viewerFaces("yellow")).toMatchObject({ U: "white", D: "yellow", F: "green", R: "red" });
    expect(viewerFaces("white")).toMatchObject({ U: "yellow", D: "white", F: "blue", R: "red" });
    // derive from the cube model itself: after x2, the face now in front was the back one
    const k = await getKPuzzle();
    const centers = k.defaultPattern().applyAlg("x2").patternData.CENTERS.pieces;
    // centers order U L F R B D; position F(2) now holds the piece that was at B(4); U(0) holds old D(5)
    expect(centers[2]).toBe(4);
    expect(centers[0]).toBe(5);
  });
  it("says where to look per stage", () => {
    expect(lookAtHint("f2l")).toMatch(/front-right/i);
    expect(lookAtHint("pll")).toMatch(/top layer/i);
  });
});
