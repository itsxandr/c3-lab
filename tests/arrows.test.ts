import { describe, expect, it } from "vitest";
import { permutationArrows } from "@/engines/cube-engine/arrows";
import { invertAlg } from "@/engines/cube-engine";
import { PLL, TWO_LOOK_PLL } from "@/data/algorithms";

const arrows = async (name: string) => {
  const c = PLL.find((x) => x.name.startsWith(name))!;
  return permutationArrows(c.setup ?? invertAlg(c.algs[0]));
};
const count = (a: Awaited<ReturnType<typeof arrows>>, kind: string, both: boolean) => a.filter((x) => x.kind === kind && x.both === both).length;

describe("PLL swap arrows", () => {
  it("T perm swaps two corners and two edges", async () => {
    const a = await arrows("T");
    expect(count(a, "corner", true)).toBe(1);
    expect(count(a, "edge", true)).toBe(1);
    expect(a.length).toBe(2);
  });
  it("T perm geometry matches the textbook picture (right-hand corners, left/right edges)", async () => {
    const a = await arrows("T");
    const corner = a.find((x) => x.kind === "corner")!;
    expect([corner.from.x, corner.to.x]).toEqual([192, 192]);
    const edge = a.find((x) => x.kind === "edge")!;
    expect([edge.from.y, edge.to.y]).toEqual([128, 128]);
  });
  it("H perm swaps two pairs of edges", async () => {
    const a = await arrows("H");
    expect(count(a, "edge", true)).toBe(2);
    expect(a.filter((x) => x.kind === "corner").length).toBe(0);
  });
  it("U perms cycle three edges", async () => {
    for (const n of ["Ua", "Ub"]) {
      const a = await arrows(n);
      expect(count(a, "edge", false)).toBe(3);
      expect(a.filter((x) => x.kind === "corner").length).toBe(0);
    }
  });
  it("A perms cycle three corners", async () => {
    const a = await arrows("Aa");
    expect(count(a, "corner", false)).toBe(3);
  });
  it("every PLL and 2-look PLL case gets at least one arrow", async () => {
    for (const c of [...PLL, ...TWO_LOOK_PLL]) {
      const a = await permutationArrows(c.setup ?? invertAlg(c.algs[0]));
      expect(a.length, c.name).toBeGreaterThan(0);
    }
  });
});
