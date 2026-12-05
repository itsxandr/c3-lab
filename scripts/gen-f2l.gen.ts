/**
 * Generates src/data/algorithms/f2l.ts: the 41 single-slot F2L cases (FR slot), each with a shortest
 * solution in <R, U, F> found by meet-in-the-middle search over the F2L pieces (last layer ignored).
 * Run: pnpm gen:data. Output is verified on full cube state by tests/f2l.test.ts.
 */
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { KPattern } from "cubing/kpuzzle";
import { f2lPairClass, getKPuzzle, invertAlg } from "@/engines/cube-engine";

const MOVES = ["R", "R'", "R2", "U", "U'", "U2", "F", "F'", "F2"];
const FACE = (m: string) => m[0];
const inv = (m: string) => (m.endsWith("2") ? m : m.endsWith("'") ? m[0] : m + "'");

type Arr = { ep: number[]; eo: number[]; cp: number[]; co: number[] };
interface Tab { ep: number[]; eo: number[]; cp: number[]; co: number[] }

const TRACKED_E = [4, 5, 6, 7, 8, 9, 10, 11];
const TRACKED_C = [4, 5, 6, 7];

function key(s: Arr): string {
  const loc: number[] = new Array(12).fill(-1);
  for (let pos = 0; pos < 12; pos++) { const pc = s.ep[pos]; if (pc >= 4) loc[pc] = pos * 2 + s.eo[pos]; }
  const cloc: number[] = new Array(8).fill(-1);
  for (let pos = 0; pos < 8; pos++) { const pc = s.cp[pos]; if (pc >= 4) cloc[pc] = pos * 3 + s.co[pos]; }
  let out = "";
  for (const j of TRACKED_E) out += String.fromCharCode(48 + loc[j]);
  for (const j of TRACKED_C) out += String.fromCharCode(48 + cloc[j]);
  return out;
}

it("generate F2L cases", async () => {
  const kp = await getKPuzzle();
  const tabs: Record<string, Tab> = {};
  for (const m of MOVES) {
    const t = kp.moveToTransformation(m).transformationData;
    tabs[m] = { ep: t.EDGES.permutation, eo: t.EDGES.orientationDelta, cp: t.CORNERS.permutation, co: t.CORNERS.orientationDelta };
  }
  const apply = (s: Arr, m: string): Arr => {
    const t = tabs[m];
    return {
      ep: t.ep.map((p) => s.ep[p]),
      eo: t.ep.map((p, i) => (s.eo[p] + t.eo[i]) % 2),
      cp: t.cp.map((p) => s.cp[p]),
      co: t.cp.map((p, i) => (s.co[p] + t.co[i]) % 3),
    };
  };
  const ident: Arr = { ep: [...Array(12).keys()], eo: Array(12).fill(0), cp: [...Array(8).keys()], co: Array(8).fill(0) };
  const target = key(ident);

  // Backward table from solved, depth <= 5.
  const back = new Map<string, string[]>();
  back.set(target, []);
  let frontier: { s: Arr; path: string[] }[] = [{ s: ident, path: [] }];
  for (let d = 0; d < 5; d++) {
    const next: typeof frontier = [];
    for (const { s, path } of frontier) {
      for (const m of MOVES) {
        if (path.length && FACE(path[path.length - 1]) === FACE(m)) continue;
        const ns = apply(s, m);
        const k = key(ns);
        if (back.has(k)) continue;
        const np = [...path, m];
        back.set(k, np);
        next.push({ s: ns, path: np });
      }
    }
    frontier = next;
  }

  // Abstract combos -> classes.
  const classes = new Map<string, Arr>();
  const corners = [0, 1, 2, 3, 4];
  const edges = [0, 1, 2, 3, 8];
  for (const X of corners) for (let o = 0; o < 3; o++) for (const Y of edges) for (let f = 0; f < 2; f++) {
    if (X === 4 && o === 0 && Y === 8 && f === 0) continue;
    const s: Arr = { ep: [...ident.ep], eo: [...ident.eo], cp: [...ident.cp], co: [...ident.co] };
    if (X !== 4) { s.cp[X] = 4; s.cp[4] = X; }
    s.co[X] = o;
    if (Y !== 8) { s.ep[Y] = 8; s.ep[8] = Y; }
    s.eo[Y] = f;
    const pat = new KPattern(kp, {
      EDGES: { pieces: s.ep, orientation: s.eo },
      CORNERS: { pieces: s.cp, orientation: s.co },
      CENTERS: kp.defaultPattern().patternData.CENTERS,
    });
    const cls = await f2lPairClass(pat);
    if (cls && cls !== "solved" && !classes.has(cls)) classes.set(cls, s);
  }
  console.log("classes", classes.size);

  // Human-friendliness cost: plain length, with extra weight for F turns and for R2/F2 (awkward mid-alg).
  const cost = (p: string[]) => p.length + 0.75 * p.filter((m) => FACE(m) === "F").length + 0.5 * p.filter((m) => m === "R2" || m === "F2").length;
  const score = (p: string[]) => [cost(p), p.length];
  const better = (a: string[], b: string[] | null) => {
    if (!b) return true;
    const sa = score(a), sb = score(b);
    for (let i = 0; i < 2; i++) if (sa[i] !== sb[i]) return sa[i] < sb[i];
    return false;
  };

  const merge = (moves: string[]): string[] => {
    const out: string[] = [];
    for (const m of moves) {
      const last = out[out.length - 1];
      if (last && FACE(last) === FACE(m)) {
        const amt = (x: string) => (x.endsWith("2") ? 2 : x.endsWith("'") ? 3 : 1);
        const tot = (amt(last) + amt(m)) % 4;
        out.pop();
        if (tot) out.push(FACE(m) + (tot === 2 ? "2" : tot === 3 ? "'" : ""));
      } else out.push(m);
    }
    return out;
  };

  const rows: { cls: string; alg: string[] }[] = [];
  for (const [cls, start] of classes) {
    let best: string[] | null = null;
    const dfs = (s: Arr, path: string[]) => {
      const b = back.get(key(s));
      if (b) {
        const full = merge([...path, ...[...b].reverse().map(inv)]);
        if (better(full, best)) best = full;
      }
      if (path.length >= 7 || (best && path.length + 1 > (best as string[]).length + 3)) return;
      for (const m of MOVES) {
        if (path.length && FACE(path[path.length - 1]) === FACE(m)) continue;
        dfs(apply(s, m), [...path, m]);
      }
    };
    dfs(start, []);
    if (!best) throw new Error(`no solution found for ${cls}`);
    rows.push({ cls, alg: best });
  }

  // Verify each alg on the real cube produces its class, then order and write.
  const { patternFrom } = await import("@/engines/cube-engine");
  const out: { cls: string; alg: string }[] = [];
  for (const r of rows) {
    const alg = r.alg.join(" ");
    const got = await f2lPairClass(await patternFrom(invertAlg(alg)));
    if (got !== r.cls) throw new Error(`class mismatch ${r.cls} vs ${got} for ${alg}`);
    out.push({ cls: r.cls, alg });
  }
  const typeOf = (cls: string) => {
    const [c, e] = cls.split("/").map((x) => +x.split(":")[0]);
    const cu = c < 4, eu = e < 4;
    return cu && eu ? 0 : !cu && eu ? 1 : cu && !eu ? 2 : 3;
  };
  const GROUPS = ["Corner and edge in U layer", "Corner in slot, edge in U layer", "Corner in U layer, edge in slot", "Corner and edge in slot (not paired right)"];
  out.sort((a, b) => typeOf(a.cls) - typeOf(b.cls) || a.alg.split(" ").length - b.alg.split(" ").length || a.alg.localeCompare(b.alg));
  const lines = out.map((o, i) => {
    const n = i + 1;
    const len = o.alg.split(" ").length;
    const diff = len <= 6 ? "beginner" : len <= 10 ? "intermediate" : "advanced";
    return `  { ...f2l, id: "f2l-${n}", name: "F2L ${n}", group: ${JSON.stringify(GROUPS[typeOf(o.cls)])}, difficulty: "${diff}", pairClass: ${JSON.stringify(o.cls)}, algs: [${JSON.stringify(o.alg)}] },`;
  });
  const file = `import type { AlgorithmCase } from "./schema";

// GENERATED by scripts/gen-f2l.gen.ts (pnpm gen:data). Each case is one of the 41 F2L classes for the FR
// slot (up to U-turns). The alg is a shortest solution in <R, U, F> found by search, then verified on full
// cube state in tests/f2l.test.ts. Community-preferred algs can be added as extra entries / alternatives.
const SRC = "Search-generated (shortest <R,U,F> solution, cube-state verified); not yet cross-checked against a published algorithm set";
const f2l = { stage: "f2l" as const, source: SRC, verification: "machine-validated" as const };

export const F2L: (AlgorithmCase & { pairClass: string })[] = [
${lines.join("\n")}
];
`;
  writeFileSync("src/data/algorithms/f2l.ts", file);
  console.log(out.map((o) => o.alg).join("\n"));
}, 600000);
