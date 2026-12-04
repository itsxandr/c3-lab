/**
 * Generates src/data/cross-inserts/catalogue.json: for the DF cross edge in every wrong
 * position/orientation (with the other 3 cross edges solved), all optimal inserts that keep the
 * solved edges solved. Run: pnpm gen:data
 * The output is verified by tests/cross-inserts.test.ts.
 */
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { CROSS_EDGES, initCross, solveEdges } from "@/engines/cross-engine";
import { invertAlg } from "@/engines/cube-engine";

const NAMES = ["UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL"];
const LAYER = (pos: number) => (pos < 4 ? "top" : pos < 8 ? "bottom" : "middle");

it("generate cross insert catalogue", async () => {
await initCross();
const out = [];
for (let pos = 0; pos < 12; pos++) {
  for (let ori = 0; ori < 2; ori++) {
    if (pos === 4 && ori === 0) continue; // solved
    if (pos >= 5 && pos <= 7) continue; // occupied by the other (solved) cross edges
    const st = [pos * 2 + ori, 5 * 2, 6 * 2, 7 * 2];
    const sols = solveEdges(st, CROSS_EDGES, CROSS_EDGES, { limit: 8 }).map((s) => s.join(" "));
    const layer = LAYER(pos);
    const where = NAMES[pos];
    out.push({
      id: `cross-df-${where.toLowerCase()}-${ori ? "flipped" : "oriented"}`,
      target: "DF",
      position: where,
      orientation: ori ? "flipped" : "oriented",
      layer,
      moves: sols[0].split(" ").length,
      solutions: sols,
      setup: invertAlg(sols[0]),
    });
  }
}
out.sort((a, b) => a.moves - b.moves || a.layer.localeCompare(b.layer));
writeFileSync("src/data/cross-inserts/catalogue.json", JSON.stringify(out, null, 2) + "\n");
console.log(`wrote ${out.length} cases`, out.map((o) => `${o.position}/${o.orientation}:${o.moves}`).join(" "));
});
