/**
 * What the user trains, decided by the method they solve with (onboarding answer) and the sets they
 * opted into. Pure: the Training page, the coach and onboarding all read from here, so one answer
 * ("I use the beginner's method") is respected everywhere.
 */
import { ALL_SETS } from "@/data/algorithms";
import type { F2lLevel } from "@/engines/coach-engine/profile";

export type Track = "beginner" | "cfop" | "unknown";

export function trackFor(profile: { f2l: F2lLevel } | null | undefined): Track {
  if (!profile) return "unknown";
  return profile.f2l === "layer-by-layer" ? "beginner" : "cfop";
}

/** Sets that belong to the method, in the order they are learned. */
export const CORE_SETS: Record<Track, string[]> = {
  // beginner's method: corners + middle edges, then the 2-look last layer
  beginner: ["lbl", "2lk-oll", "2lk-pll"],
  cfop: ["2lk-oll", "2lk-pll", "f2l", "pll", "oll"],
  // no onboarding yet: nothing is known about the method, so nothing is hidden
  unknown: ["2lk-oll", "2lk-pll", "pll", "oll", "f2l", "lbl"],
};

/** Every set in curriculum order for the track: core first, then the rest. */
export function setOrder(track: Track): string[] {
  const core = CORE_SETS[track];
  const rest = ["2lk-oll", "2lk-pll", "pll", "oll", "f2l", "lbl"].filter((s) => !core.includes(s));
  return [...core, ...rest];
}

/** Sets outside the method that the user can add on purpose. */
export function optionalSetIds(track: Track): string[] {
  return setOrder(track).filter((s) => !CORE_SETS[track].includes(s));
}

/** Sets that are trained: the method's own sets plus any the user opted into, in curriculum order. */
export function activeSetIds(profile: { f2l: F2lLevel; optIn?: string[] } | null | undefined): string[] {
  const track = trackFor(profile);
  const extra = new Set(profile?.optIn ?? []);
  return setOrder(track).filter((s) => CORE_SETS[track].includes(s) || extra.has(s));
}

export function setsById(ids: string[]) {
  return ids.flatMap((id) => ALL_SETS.filter((s) => s.id === id));
}

export function activeCaseIds(profile: Parameters<typeof activeSetIds>[0]): Set<string> {
  return new Set(setsById(activeSetIds(profile)).flatMap((s) => s.cases.map((c) => c.id)));
}

/**
 * Cases that may be quizzed: in an active set, being learned, and studied first. A case counts as
 * studied when it was marked studied in study mode or already has review history (onboarding proof
 * or earlier reviews).
 */
export function quizzableCaseIds(opts: {
  userAlgs: { caseId: string; status: string; studiedAt?: number }[];
  cardCaseIds: Iterable<string>;
  active: Set<string>;
}): string[] {
  const reviewed = new Set(opts.cardCaseIds);
  return opts.userAlgs
    .filter((u) => u.status !== "unlearned" && opts.active.has(u.caseId) && (u.studiedAt != null || reviewed.has(u.caseId)))
    .map((u) => u.caseId);
}

/** Short description of each set, shown where sets are offered. */
export const SET_BLURB: Record<string, string> = {
  lbl: "Your method's first two layers: put in the four bottom corners, then the four middle-layer edges.",
  "2lk-oll": "Make the top face one colour in two steps: first the edges (top cross), then the corners.",
  "2lk-pll": "Put the top layer in place in two steps: corners first, then edges.",
  pll: "All 21 PLLs: the top layer in one step. Comes after 2-look PLL.",
  oll: "All 57 OLLs: the top face in one step. Comes after 2-look OLL.",
  f2l: "CFOP F2L: pair a corner with its edge and insert them together (41 cases). For when you move on from the beginner's method.",
};
