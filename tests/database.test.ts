import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CubeLabDB, ensureDefaultSession, newId, solvesToCSV } from "@/lib/database";
import { newCard, review, Rating } from "@/engines/retention-engine";

describe("local database", () => {
  it("persists solves and review cards", async () => {
    const d = new CubeLabDB("test-" + newId());
    const s = await ensureDefaultSession(d);
    await d.solves.add({ id: newId(), sessionId: s.id, timeMs: 42310, penalty: "none", scramble: "R U R'", scrambleSource: "cubing.js", inputDevice: "keyboard", createdAt: 1, updatedAt: 1 });
    expect(await d.solves.where("sessionId").equals(s.id).count()).toBe(1);
    const { card } = review(newCard(), Rating.Good);
    await d.reviewCards.add({ id: "pll-t:recall", caseId: "pll-t", skill: "recall", card, updatedAt: 1 });
    expect((await d.reviewCards.get("pll-t:recall"))?.card.reps).toBe(1);
    expect(solvesToCSV(await d.solves.toArray())).toContain("42310");
  });
});
