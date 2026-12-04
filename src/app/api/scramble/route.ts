/**
 * Scramble endpoint (runs in Node, where cubing.js's worker-based search loads natively).
 *  GET /api/scramble?n=10           → random-state 3x3 scrambles
 *  GET /api/scramble?case=pll-t&n=3 → face-turn scrambles that set up a training case (labelled case-setup)
 * The client keeps a prefetched queue in localStorage so the timer still works offline.
 */
import { randomScrambleForEvent } from "cubing/scramble";
import { caseScramble } from "@/engines/scramble-engine/case-scramble";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const n = Math.min(50, Math.max(1, Number(params.get("n") ?? 1) || 1));
  const caseId = params.get("case");
  try {
    if (caseId) {
      const scrambles = [];
      for (let i = 0; i < n; i++) scrambles.push(await caseScramble(caseId));
      return Response.json({ event: "333", source: "case-setup", scrambles });
    }
    const scrambles: string[] = [];
    for (let i = 0; i < n; i++) scrambles.push((await randomScrambleForEvent("333")).toString());
    return Response.json({ event: "333", source: "cubing.js", scrambles });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 400 });
  }
}
