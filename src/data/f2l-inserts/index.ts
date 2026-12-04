/**
 * F2L basic insertions (pair already formed or about to be), front-right slot.
 * Kept separate from cross inserts. Verified by tests/f2l-inserts.test.ts:
 *  - the setup (inverse) only disturbs the front-right pair (cross + other slots stay solved)
 *  - the insertion solves the first two layers again.
 */
export interface F2LInsert {
  id: string;
  name: string;
  alg: string;
  idea: string;
}

export const F2L_BASIC_INSERTS: F2LInsert[] = [
  { id: "f2l-basic-1", name: "Pair on the right, edge at back", alg: "R U R'", idea: "Corner and edge already paired on the top layer to the right of the slot: lift the slot (R), bring the pair over it (U), put it back down (R')." },
  { id: "f2l-basic-2", name: "Pair in front, edge on the left", alg: "F' U' F", idea: "Mirror of the first insert using the front face: open the slot from the front, slide the pair in, close it." },
  { id: "f2l-basic-3", name: "Split pair, corner above slot (right)", alg: "U R U' R'", idea: "Edge and corner are split. Move the corner away with U so that R lets the edge drop next to it, then U' R' inserts both together." },
  { id: "f2l-basic-4", name: "Split pair, corner above slot (front)", alg: "U' F' U F", idea: "Same idea from the front side: U' moves the corner away, F' U F pairs and inserts." },
];
